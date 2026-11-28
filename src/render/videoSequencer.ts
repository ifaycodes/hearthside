/**
 * Video sequencer: plays Gate_Opening, Gate_Reversed and Hands videos one at a
 * time, full frame and muted, and provides the fades that join them to the
 * stage and the endings.
 *
 * A video is skipped (the promise resolves with `skipped`) when it errors,
 * cannot autoplay, never loads its metadata within ASSET_TIMEOUT_MS, or runs
 * past its duration plus VIDEO_GRACE_MS. The sequencer never throws and never
 * changes game state. All fades are opacity ramps: no flash, no colour jump.
 *
 * The fade helpers use timers for completion, not `transitionend`, so they
 * finish even when the tab is hidden. Tests can pass a `createVideo` factory
 * and a `timers` object.
 */

import { ASSET_MANIFEST, ASSET_TIMEOUT_MS, type AssetFallback, type AssetManifest } from './assetManifest';

export type SequencedVideo = 'Gate_Opening_Video' | 'Gate_Reversed_Video' | 'Hands_Video';

/** Grace added to a video's duration before it is skipped (Requirement 10.3). */
export const VIDEO_GRACE_MS = 1500;
/** Crossfade from a video to the stage. */
export const CROSSFADE_MS = 500;
/** Fade through black, in and out together. */
export const FADE_THROUGH_BLACK_MS = 600;
/** White layer fade-in for the Exit_Ending, linear. */
export const WHITE_FADE_IN_MS = 2000;
/** White layer fade-out after the swap to the Basement_Image. */
export const WHITE_FADE_OUT_MS = 800;

export type SkipReason = 'error' | 'autoplay' | 'load-timeout' | 'overrun';

export type PlayResult =
  | { status: 'ended' }
  | {
      status: 'skipped';
      reason: SkipReason;
      /** The manifest's next step for this video, when it names one. */
      then?: Extract<AssetFallback, { type: 'skip' }>['then'];
    };

export interface Timers {
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

export interface VideoSequencerOptions {
  /** Element the layers are appended to. Defaults to `document.body`. */
  host?: HTMLElement;
  manifest?: AssetManifest;
  /** Site base URL. Defaults to Vite's BASE_URL or '/'. */
  baseUrl?: string;
  timers?: Timers;
  /** Builds the video element. Tests inject a stand-in. */
  createVideo?: () => HTMLVideoElement;
  warn?: (message: string) => void;
}

export interface VideoSequencer {
  /** Play one video full frame. Only one plays at a time; a new call stops the old one as skipped. */
  play(name: SequencedVideo): Promise<PlayResult>;
  /** Stop and hide the current video at once. */
  stop(): void;
  /** Fade the video layer out over 500 ms so the stage shows through. */
  crossfadeToStage(): Promise<void>;
  /**
   * Fade to black over the first half of 600 ms, run `swap` while the frame is
   * black, then fade back over the second half. Hides the video layer in the swap.
   */
  fadeThroughBlack(swap?: () => void): Promise<void>;
  /** White layer 0 to 1 over 2000 ms, linear. Resolves when fully white. */
  whiteFadeIn(): Promise<void>;
  /** White layer 1 to 0 over 800 ms, linear. */
  whiteFadeOut(): Promise<void>;
  /** Remove every layer. */
  destroy(): void;
}

const LAYER_BASE =
  'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;';

function fileUrl(baseUrl: string, file: string): string {
  return `${baseUrl}${file}`;
}

export function createVideoSequencer(options: VideoSequencerOptions = {}): VideoSequencer {
  const manifest = options.manifest ?? ASSET_MANIFEST;
  const timers: Timers = options.timers ?? {
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  };
  const warn = options.warn ?? ((m: string) => console.warn(m));
  const baseUrl = options.baseUrl ?? import.meta.env?.BASE_URL ?? '/';
  const host = options.host ?? document.body;

  // Layers, back to front: video, black, white.
  const videoLayer = document.createElement('div');
  videoLayer.setAttribute('aria-hidden', 'true');
  videoLayer.dataset.layer = 'video';
  videoLayer.style.cssText = `${LAYER_BASE}z-index:20;background:#090f12;`;

  const blackLayer = document.createElement('div');
  blackLayer.setAttribute('aria-hidden', 'true');
  blackLayer.dataset.layer = 'fade-black';
  blackLayer.style.cssText = `${LAYER_BASE}z-index:21;background:#000;`;

  const whiteLayer = document.createElement('div');
  whiteLayer.setAttribute('aria-hidden', 'true');
  whiteLayer.dataset.layer = 'fade-white';
  whiteLayer.style.cssText = `${LAYER_BASE}z-index:22;background:#fff;`;

  host.append(videoLayer, blackLayer, whiteLayer);

  const ramp = (el: HTMLElement, to: number, ms: number, easing: string): Promise<void> =>
    new Promise<void>((resolve) => {
      el.style.transition = `opacity ${ms}ms ${easing}`;
      // Force the starting value to be committed before the target is set.
      void el.offsetWidth;
      el.style.opacity = String(to);
      timers.setTimeout(resolve, ms);
    });

  let current: { video: HTMLVideoElement; finish: (r: PlayResult) => void } | null = null;

  const clearVideo = (): void => {
    videoLayer.replaceChildren();
    videoLayer.style.transition = 'none';
    videoLayer.style.opacity = '0';
  };

  const makeVideo = (): HTMLVideoElement => {
    if (options.createVideo) return options.createVideo();
    return document.createElement('video');
  };

  const stop = (): void => {
    if (current) current.finish({ status: 'skipped', reason: 'error' });
    else clearVideo();
  };

  const play = (name: SequencedVideo): Promise<PlayResult> => {
    // A new call replaces the one in progress.
    if (current) current.finish({ status: 'skipped', reason: 'error' });

    const entry = manifest[name];
    const fb = entry.fallback;
    const then = fb.type === 'skip' ? fb.then : undefined;

    return new Promise<PlayResult>((resolve) => {
      let video: HTMLVideoElement;
      try {
        video = makeVideo();
      } catch {
        resolve({ status: 'skipped', reason: 'error', then });
        return;
      }

      let settled = false;
      let timer: unknown;
      const entryRef = { video, finish: (_r: PlayResult) => {} };

      const finish = (result: PlayResult): void => {
        if (settled) return;
        settled = true;
        if (timer !== undefined) timers.clearTimeout(timer);
        video.onended = null;
        video.onerror = null;
        video.onloadedmetadata = null;
        try {
          video.pause();
        } catch {
          /* ignore */
        }
        if (current === entryRef) current = null;
        if (result.status === 'skipped') {
          if (result.reason !== 'error' || !stoppedQuietly) {
            warn(`[video] ${name} (${entry.file}) skipped: ${result.reason}.`);
          }
          // A skipped video leaves no frame behind.
          clearVideo();
          resolve({ ...result, then });
        } else {
          // Keep the last frame on screen: the caller crossfades or fades through black.
          resolve(result);
        }
      };
      let stoppedQuietly = false;
      entryRef.finish = (r) => {
        stoppedQuietly = true;
        finish(r);
      };
      current = entryRef;

      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.controls = false;
      video.loop = false;
      video.preload = 'auto';
      video.setAttribute('muted', '');
      video.setAttribute('playsinline', '');
      video.setAttribute('aria-hidden', 'true');
      video.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';

      video.onerror = () => finish({ status: 'skipped', reason: 'error' });
      video.onended = () => finish({ status: 'ended' });

      // Wait for metadata (at most ASSET_TIMEOUT_MS), then allow duration + grace.
      timer = timers.setTimeout(
        () => finish({ status: 'skipped', reason: 'load-timeout' }),
        ASSET_TIMEOUT_MS,
      );
      video.onloadedmetadata = () => {
        if (settled) return;
        timers.clearTimeout(timer);
        const d = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
        timer = timers.setTimeout(
          () => finish({ status: 'skipped', reason: 'overrun' }),
          d * 1000 + VIDEO_GRACE_MS,
        );
      };

      videoLayer.replaceChildren(video);
      videoLayer.style.transition = 'none';
      videoLayer.style.opacity = '1';
      video.src = fileUrl(baseUrl, entry.file);

      try {
        const p = video.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => finish({ status: 'skipped', reason: 'autoplay' }));
        }
      } catch {
        finish({ status: 'skipped', reason: 'autoplay' });
      }
    });
  };

  return {
    play,
    stop,
    async crossfadeToStage() {
      await ramp(videoLayer, 0, CROSSFADE_MS, 'ease-in-out');
      clearVideo();
    },
    async fadeThroughBlack(swap) {
      const half = FADE_THROUGH_BLACK_MS / 2;
      await ramp(blackLayer, 1, half, 'linear');
      clearVideo();
      try {
        swap?.();
      } catch (err) {
        warn(`[video] fade swap failed: ${String(err)}`);
      }
      await ramp(blackLayer, 0, half, 'linear');
    },
    whiteFadeIn: () => ramp(whiteLayer, 1, WHITE_FADE_IN_MS, 'linear'),
    whiteFadeOut: () => ramp(whiteLayer, 0, WHITE_FADE_OUT_MS, 'linear'),
    destroy() {
      stop();
      videoLayer.remove();
      blackLayer.remove();
      whiteLayer.remove();
    },
  };
}

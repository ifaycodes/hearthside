/**
 * Asset manifest: the one list of stage files and their fallbacks.
 *
 * File names match `public/` exactly (the host is case-sensitive). A missing
 * or undecodable file logs one console warning and uses its fallback. No step
 * waits on an asset for more than ASSET_TIMEOUT_MS.
 */

export type AssetKind = 'image' | 'video';

/** What the Renderer draws or does when a file cannot be used. Data only. */
export type AssetFallback =
  /** Skip the video and carry on to the next step of its sequence. */
  | { type: 'skip'; then: 'crossfade-to-stage' | 'fade-through-black-to-ending' | 'fade-through-black-to-basement' }
  /** CSS-drawn stand-in. `css` is a CSS `background` value; `scene` names a richer stage layout. */
  | { type: 'css'; css: string; border?: string; scene?: 'forest-path' | 'lamp-glow' | 'gate-silhouette' }
  /** Inline SVG markup. */
  | { type: 'svg'; markup: string }
  /** Nothing to draw (the optional Keeper frame: the Keeper_Box keeps its own border). */
  | { type: 'none' };

export interface AssetEntry {
  /** File under `public/`, served from the site root. */
  file: string;
  kind: AssetKind;
  /** Optional files may be absent from `public/`; the fallback is the normal case. */
  optional?: boolean;
  fallback: AssetFallback;
}

export type AssetName =
  | 'Backdrop_Image'
  | 'Gate_Opening_Video'
  | 'Gate_Reversed_Video'
  | 'Hands_Video'
  | 'Basement_Image'
  | 'Closed_Gate_Image'
  | 'Scroll_Texture'
  | 'Token'
  | 'Fog'
  | 'Keeper_Frame';

export type AssetManifest = Record<AssetName, AssetEntry>;

/** No step waits on an asset longer than this (Requirement 14). */
export const ASSET_TIMEOUT_MS = 3000;

const TOKEN_FALLBACK_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 160" aria-hidden="true">' +
  '<path d="M50 4C30 4 22 24 22 44c0 10 4 16 8 20-14 12-24 40-24 92h88c0-52-10-80-24-92 4-4 8-10 8-20C78 24 70 4 50 4Z" fill="#765132"/>' +
  '<ellipse cx="50" cy="46" rx="14" ry="16" fill="#090f12"/></svg>';

export const ASSET_MANIFEST: AssetManifest = {
  Backdrop_Image: {
    file: 'backdrop_img.webp',
    kind: 'image',
    fallback: {
      type: 'css',
      scene: 'forest-path',
      // sky #3c535e to #162123, dark side bands #090f12; the stage adds the gate block,
      // 13 stone shapes (#a5a391) and a #99bfb1 radial portal glow.
      css: 'linear-gradient(180deg, #3c535e 0%, #162123 100%)',
    },
  },
  Gate_Opening_Video: {
    file: 'gate_opening.mp4',
    kind: 'video',
    fallback: { type: 'skip', then: 'crossfade-to-stage' },
  },
  Gate_Reversed_Video: {
    file: 'Gate_closing_swinging.mp4',
    kind: 'video',
    fallback: { type: 'skip', then: 'fade-through-black-to-ending' },
  },
  Hands_Video: {
    file: 'hands_reaching_forpath.mp4',
    kind: 'video',
    fallback: { type: 'skip', then: 'fade-through-black-to-basement' },
  },
  Basement_Image: {
    file: 'basement.webp',
    kind: 'image',
    fallback: {
      type: 'css',
      scene: 'lamp-glow',
      css: 'radial-gradient(circle at 50% 40%, rgba(218, 194, 144, 0.25) 0%, rgba(218, 194, 144, 0) 40%), linear-gradient(180deg, #162123 0%, #090f12 100%)',
    },
  },
  Closed_Gate_Image: {
    file: 'closed_gate_frontview.webp',
    kind: 'image',
    fallback: {
      type: 'css',
      scene: 'gate-silhouette',
      css: 'linear-gradient(180deg, #273739 0%, #162123 60%, #090f12 100%)',
    },
  },
  Scroll_Texture: {
    file: 'open_scroll.webp',
    kind: 'image',
    fallback: { type: 'css', css: '#dac290', border: '2px solid #394443' },
  },
  Token: {
    file: 'hooded_player.webp',
    kind: 'image',
    fallback: { type: 'svg', markup: TOKEN_FALLBACK_SVG },
  },
  Fog: {
    file: 'fog_overlay.webp',
    kind: 'image',
    fallback: { type: 'css', css: 'radial-gradient(ellipse at center, #485a5a 0%, rgba(72, 90, 90, 0) 100%)' },
  },
  Keeper_Frame: {
    file: 'keeper_frame.webp', // placeholder-fallback: optional, not yet supplied
    kind: 'image',
    optional: true,
    fallback: { type: 'none' },
  },
};

// ---------------------------------------------------------------------------
// Loading helpers

/** Resolves when the file is usable, rejects when it is missing or undecodable. */
export type AssetLoader = (entry: AssetEntry) => Promise<void>;

export interface AssetResult {
  name: AssetName;
  entry: AssetEntry;
  /** True when the file loaded in time. */
  ok: boolean;
  /** True when the Renderer must use `entry.fallback`. Always `!ok`. */
  usedFallback: boolean;
  /** Why the fallback was used. */
  reason?: 'error' | 'timeout';
}

export interface AssetLoaderOptions {
  manifest?: AssetManifest;
  loader?: AssetLoader;
  /** Called once per asset that falls back. Defaults to `console.warn`. */
  warn?: (message: string) => void;
  timeoutMs?: number;
}

export interface AssetStore {
  /** Load one asset. Repeat calls return the same result and never warn twice. */
  load(name: AssetName): Promise<AssetResult>;
  /** Load every asset in parallel. Settles within the timeout. */
  loadAll(): Promise<Record<AssetName, AssetResult>>;
  /** Result of a finished load, or undefined while pending or not requested. */
  get(name: AssetName): AssetResult | undefined;
}

/** Browser loader: decodes an image or loads the first frames of a video. */
export const defaultAssetLoader: AssetLoader = (entry) =>
  new Promise<void>((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('no DOM'));
      return;
    }
    const url = `${import.meta.env?.BASE_URL ?? '/'}${entry.file}`;
    if (entry.kind === 'image') {
      const img = new Image();
      img.onload = () => resolve();
      img.onerror = () => reject(new Error(`cannot load ${entry.file}`));
      img.src = url;
      return;
    }
    const video = document.createElement('video');
    video.muted = true;
    video.preload = 'auto';
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error(`cannot load ${entry.file}`));
    video.src = url;
  });

/**
 * Load one entry with its fallback. Never rejects and always settles within
 * `timeoutMs`. Warns at most once for the entry.
 */
export async function loadWithFallback(
  name: AssetName,
  entry: AssetEntry,
  loader: AssetLoader = defaultAssetLoader,
  warn: (message: string) => void = (m) => console.warn(m),
  timeoutMs: number = ASSET_TIMEOUT_MS,
): Promise<AssetResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const outcome = await Promise.race([
    Promise.resolve()
      .then(() => loader(entry))
      .then(
        () => 'ok' as const,
        () => 'error' as const,
      ),
    new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), timeoutMs);
    }),
  ]);
  if (timer !== undefined) clearTimeout(timer);

  if (outcome === 'ok') return { name, entry, ok: true, usedFallback: false };
  warn(
    `[assets] ${name} (${entry.file}) ${outcome === 'timeout' ? 'timed out' : 'could not be loaded'}; using fallback.`,
  );
  return { name, entry, ok: false, usedFallback: true, reason: outcome };
}

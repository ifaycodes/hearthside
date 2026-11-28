/**
 * Session settings shared by scenes (in memory only, Req 1.5, 13.7).
 */
export interface Settings {
  /** Assist_Mode turns the Answer_Timer off (Req 2.1). */
  assistMode: boolean;
  soundOptedIn: boolean;
}

export type SettingsListener = (settings: Readonly<Settings>) => void;

export interface SettingsStore {
  get(): Readonly<Settings>;
  setAssistMode(on: boolean): void;
  setSoundOptedIn(on: boolean): void;
  subscribe(listener: SettingsListener): () => void;
}

export function createSettings(): SettingsStore {
  const settings: Settings = {
    assistMode: false,
    soundOptedIn: false,
  };
  const listeners = new Set<SettingsListener>();

  function emit(): void {
    for (const l of [...listeners]) l(settings);
  }

  return {
    get: () => settings,
    setAssistMode(on) {
      if (settings.assistMode === on) return;
      settings.assistMode = on;
      emit();
    },
    setSoundOptedIn(on) {
      if (settings.soundOptedIn === on) return;
      settings.soundOptedIn = on;
      emit();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** What the toggle needs from the Audio_Engine. */
export interface SoundControl {
  enable(): { ok: boolean };
  disable(): void;
  startAmbient() : void;
}

export function mountSoundToggle(
  store: SettingsStore,
  audio: SoundControl,
  host: HTMLElement = document.body,
): HTMLButtonElement {
  const existing = host.querySelector<HTMLButtonElement>(':scope > .sound-toggle');
  if (existing) return existing;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'secondary sound-toggle';
  btn.setAttribute('role', 'switch');

  const render = (): void => {
    const on = store.get().soundOptedIn;
    btn.setAttribute('aria-checked', String(on));
    btn.textContent = `Sound: ${on ? 'On' : 'Off'}`;
  };

  btn.addEventListener('click', () => {
    if (store.get().soundOptedIn) {
      audio.disable();
      store.setSoundOptedIn(false);
      return;
    }
    let ok = false;
    try {
      ok = audio.enable().ok;
    } catch {
      ok = false;
    }
    store.setSoundOptedIn(ok);
    if (ok) audio.startAmbient();
    else btn.textContent = 'Sound unavailable';
  });

  store.subscribe(render);
  render();
  host.append(btn);
  return btn;
}

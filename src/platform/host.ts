/**
 * Everything the game asks of the program it runs in, beyond storage:
 * fullscreen, quitting, files, achievements, presence. The game calls only
 * this; the web build answers with the browser (or with nothing), and the
 * desktop build (Electron with Steamworks) replaces `webHost`.
 */
export interface Host {
  /** Can the game close itself? Only a desktop build can: Quit is shown then. */
  readonly canQuit: boolean;
  quit(): void;
  isFullscreen(): boolean;
  setFullscreen(on: boolean): void;
  /** Hands a text file to the player: on the web, a download. */
  saveFile(name: string, text: string): void;
  /** Asks the player for a text file; resolves to its text, or null if none was chosen. */
  openFile(accept: string): Promise<string | null>;
  /** An achievement was earned (its stable id from `game/achievements.ts`). */
  unlockAchievement(id: string): void;
  /** A line about what the player is doing (Steam's rich presence). */
  setRichPresence(text: string): void;
}

/** The browser: fullscreen through the Fullscreen API, files as downloads and a file picker; no quitting, no achievements. */
export function webHost(): Host {
  return {
    canQuit: false,
    quit: () => {},
    isFullscreen: () => document.fullscreenElement !== null,
    setFullscreen: (on) => {
      // (browsers allow this only right after the player clicked or pressed a key: the setting is changed by a click)
      if (on && !document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
      else if (!on && document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
    },
    saveFile: (name, text) => {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    openFile: (accept) =>
      new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = accept;
        input.style.display = 'none';
        input.addEventListener('change', () => {
          const file = input.files?.[0];
          input.remove();
          if (!file) {
            resolve(null);
            return;
          }
          file.text().then(resolve, () => resolve(null));
        });
        input.addEventListener('cancel', () => {
          input.remove();
          resolve(null);
        });
        document.body.appendChild(input);
        input.click();
      }),
    unlockAchievement: () => {},
    setRichPresence: () => {},
  };
}

/** A host that does nothing: tests and the effects lab. */
export const NULL_HOST: Host = {
  canQuit: false,
  quit: () => {},
  isFullscreen: () => false,
  setFullscreen: () => {},
  saveFile: () => {},
  openFile: () => Promise.resolve(null),
  unlockAchievement: () => {},
  setRichPresence: () => {},
};

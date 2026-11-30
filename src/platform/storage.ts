/**
 * Where saves live. The game only ever talks to this interface, so the web
 * build can use localStorage today and an Electron build can swap in files
 * or Steam Cloud later without touching game code.
 */
export interface KeyValueStore {
  get(key: string): string | null;
  /** Returns false when the value could not be written (storage full or blocked). */
  set(key: string, value: string): boolean;
  remove(key: string): void;
}

/** Keeps everything in memory. Used in tests and when the browser blocks storage. */
export class MemoryStore implements KeyValueStore {
  private readonly data = new Map<string, string>();

  get(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  set(key: string, value: string): boolean {
    this.data.set(key, value);
    return true;
  }

  remove(key: string): void {
    this.data.delete(key);
  }
}

/** localStorage, falling back to memory when it is unavailable (private mode, blocked cookies). */
export function browserStore(): KeyValueStore {
  try {
    const ls = window.localStorage;
    const probe = '__bb_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return {
      get: (key) => ls.getItem(key),
      set: (key, value) => {
        try {
          ls.setItem(key, value);
          return true;
        } catch {
          return false;
        }
      },
      remove: (key) => ls.removeItem(key),
    };
  } catch {
    return new MemoryStore();
  }
}

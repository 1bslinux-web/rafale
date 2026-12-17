// test/setup.ts — jsdom localStorage safeguard.
// In some jsdom/vitest setups localStorage is either undefined or throws a SecurityError
// on an opaque origin. settings.test.ts tests real Storage behaviour; an equivalent
// in-memory shim is installed here only when it is MISSING or INACCESSIBLE.
function localStorageWorks(): boolean {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return false;
    const probe = '__rt_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

if (!localStorageWorks()) {
  const store = new Map<string, string>();
  const shim: Storage = {
    getItem: (k: string) => store.get(String(k)) ?? null,
    setItem: (k: string, v: string) => {
      store.set(String(k), String(v));
    },
    removeItem: (k: string) => {
      store.delete(String(k));
    },
    clear: () => store.clear(),
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() {
      return store.size;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: shim,
    writable: true,
    configurable: true,
  });
}

/* Local-first collection store.
   Own storage key — the shipped app's data is never read or written.
   Reads/writes are synchronous localStorage for the prototype; the interface is
   what an IndexedDB or Firestore adapter would implement later. */

const KEY = "covert-next:v1";

export function createStore(seed) {
  let state = read() ?? { records: seed, theme: "dark", seeded: true };
  const listeners = new Set();

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return undefined;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed?.records) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  function write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* quota — prototype keeps the in-memory copy */
    }
  }

  function emit() {
    write();
    for (const fn of listeners) fn(state);
  }

  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    add(record) {
      state = { ...state, records: [{ ...record }, ...state.records] };
      emit();
    },
    addMany(records) {
      state = { ...state, records: [...records.map((r) => ({ ...r })), ...state.records] };
      emit();
    },
    update(id, patch) {
      state = {
        ...state,
        records: state.records.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      };
      emit();
    },
    remove(id) {
      state = { ...state, records: state.records.filter((r) => r.id !== id) };
      emit();
    },
    setTheme(theme) {
      state = { ...state, theme };
      emit();
    },
    reset(records = []) {
      state = { ...state, records, seeded: records.length > 0 };
      emit();
    },
  };
}

export const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;

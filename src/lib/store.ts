/**
 * Reader state: position, revealed spoilers, recently viewed cards.
 * Lives in localStorage when it can; falls back to memory (site still works).
 * All islands on a page share this module instance.
 */
import { useEffect, useState } from 'preact/hooks';
import { DEFAULT_POS, type Pos } from './spoilers';

const KEY = 'dcc-companion:v1';
const MAX_RECENT = 12;

export interface ReaderState {
  /** false until the reader has picked a position once (drives the first-visit picker). */
  chosen: boolean;
  pos: Pos;
  revealed: string[];
  recent: string[];
}

export type StoreEvent = { kind: 'advance'; from: Pos; to: Pos } | { kind: 'reveal'; key: string } | { kind: 'hide-all' };

const fresh = (): ReaderState => ({ chosen: false, pos: { ...DEFAULT_POS }, revealed: [], recent: [] });

// ---------------------------------------------------------------- storage

let storageOk = true;
function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    storageOk = false;
    return null;
  }
}
function writeRaw(v: string) {
  try {
    window.localStorage.setItem(KEY, v);
  } catch {
    storageOk = false;
  }
}

function sanitize(x: unknown): ReaderState | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Partial<ReaderState>;
  const p = o.pos;
  if (!p || !Number.isInteger(p.book) || !Number.isInteger(p.chapter) || p.book < 1 || p.chapter < 0) return null;
  const strs = (a: unknown) => (Array.isArray(a) ? a.filter((s): s is string => typeof s === 'string') : []);
  return { chosen: !!o.chosen, pos: { book: p.book, chapter: p.chapter }, revealed: strs(o.revealed), recent: strs(o.recent).slice(0, MAX_RECENT) };
}

function load(): ReaderState {
  if (typeof window === 'undefined') return fresh();
  const raw = readRaw();
  if (!raw) return fresh();
  try {
    return sanitize(JSON.parse(raw)) ?? fresh();
  } catch {
    return fresh();
  }
}

// ---------------------------------------------------------------- store

let state: ReaderState = load();
const subs = new Set<(s: ReaderState) => void>();
const eventSubs = new Set<(e: StoreEvent) => void>();

function commit(next: ReaderState, event?: StoreEvent) {
  state = next;
  writeRaw(JSON.stringify(state));
  subs.forEach((f) => f(state));
  if (event) eventSubs.forEach((f) => f(event));
}

if (typeof window !== 'undefined') {
  // Keep tabs in sync.
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      state = load();
      subs.forEach((f) => f(state));
    }
  });
}

export const getState = () => state;
export const storageAvailable = () => {
  if (typeof window === 'undefined') return true;
  readRaw();
  return storageOk;
};

export function subscribe(f: (s: ReaderState) => void) {
  subs.add(f);
  return () => subs.delete(f);
}
export function onEvent(f: (e: StoreEvent) => void) {
  eventSubs.add(f);
  return () => eventSubs.delete(f);
}

const cmp = (a: Pos, b: Pos) => a.book - b.book || a.chapter - b.chapter;

export function setPos(pos: Pos) {
  const from = state.pos;
  // The very first pick (the welcome sheet) is not an "advance": no toast for it.
  const forward = state.chosen && cmp(pos, from) > 0;
  commit({ ...state, chosen: true, pos: { ...pos } }, forward ? { kind: 'advance', from, to: pos } : undefined);
}

export function reveal(key: string) {
  if (state.revealed.includes(key)) return;
  commit({ ...state, revealed: [...state.revealed, key] }, { kind: 'reveal', key });
}

/**
 * Record that a card was opened by typing its name. Same effect as `reveal`, but it is not
 * an event: she asked for this card by name, so there is nothing to announce or undo.
 */
export function openTyped(key: string) {
  if (!state.revealed.includes(key)) commit({ ...state, revealed: [...state.revealed, key] });
}

/** Undo one reveal (the toast's Undo button). Only ever hides things, so it cannot leak. */
export function unreveal(key: string) {
  if (!state.revealed.includes(key)) return;
  commit({ ...state, revealed: state.revealed.filter((k) => k !== key) });
}

export function hideAll() {
  commit({ ...state, revealed: [], recent: [] }, { kind: 'hide-all' });
}

export function pushRecent(id: string) {
  const recent = [id, ...state.recent.filter((r) => r !== id)].slice(0, MAX_RECENT);
  if (recent.join() !== state.recent.join()) commit({ ...state, recent });
}

// ---------------------------------------------------------------- export / import

const PREFIX = 'DCC1-';

export function exportCode(): string {
  const json = JSON.stringify({ p: [state.pos.book, state.pos.chapter], r: state.revealed });
  const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(json)));
  return PREFIX + b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function importCode(code: string): boolean {
  const c = code.trim();
  if (!c.startsWith(PREFIX)) return false;
  try {
    let b64 = c.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    const bin = atob(b64);
    const json = new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)));
    const o = JSON.parse(json) as { p: [number, number]; r: string[] };
    const next = sanitize({ chosen: true, pos: { book: o.p[0], chapter: o.p[1] }, revealed: o.r, recent: state.recent });
    if (!next) return false;
    commit(next);
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- hook

export function useReader(): ReaderState {
  const [s, set] = useState(state);
  useEffect(() => {
    set(state);
    const off = subscribe(set);
    return () => {
      off();
    };
  }, []);
  return s;
}

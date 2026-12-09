import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { db, exportJSON, importJSON } from './db';
import { setLocal } from './store';

/**
 * Automatic backup to the user's own iCloud (native side: ios/App/App/CloudBackupPlugin.swift).
 *
 * - Saved when a workout is finished and whenever the app goes to the background, if anything changed.
 * - On a fresh install (no workouts yet) with a backup in iCloud, the app offers to restore it.
 * - Safety: this phone never overwrites a backup that has MORE workouts than it has, until the
 *   user has either restored it or chosen to keep this phone's data ("linked"). Otherwise a new
 *   phone, or a reinstall that logged one set before restoring, would wipe the real history.
 */

interface CloudBackupNative {
  status(): Promise<{ signedIn: boolean }>;
  write(o: { data: string; at: number; workouts: number }): Promise<{ bytes: number; synced: boolean }>;
  read(): Promise<{ data?: string; at?: number; workouts?: number; bytes?: number }>;
  addListener(event: 'changed', cb: (e: { reason: number }) => void): Promise<PluginListenerHandle>;
}

const Native = registerPlugin<CloudBackupNative>('CloudBackup');

export const cloudSupported = () => Capacitor.getPlatform() === 'ios' && Capacitor.isPluginAvailable('CloudBackup');

export interface CloudInfo {
  at: number;
  workouts: number;
}

export interface CloudState {
  /** Last successful save from this phone. */
  savedAt?: number;
  /** Last error, shown in Settings. */
  error?: string;
  /** A backup with more workouts than this phone was found and is waiting for the user's choice. */
  offer?: CloudInfo;
}

const STATE = 'cloud.state';
const HASH = 'cloud.hash';
const LINKED = 'cloud.linked';

const readState = (): CloudState => {
  try {
    return JSON.parse(localStorage.getItem(STATE) ?? '{}');
  } catch {
    return {};
  }
};
const patchState = (p: Partial<CloudState>) => setLocal<CloudState>(STATE, { ...readState(), ...p });

/** Cheap fingerprint of the export, so an unchanged database isn't written again. */
export function fingerprint(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return `${s.length}:${(h >>> 0).toString(16)}`;
}

/**
 * Whether this phone may overwrite the iCloud copy. Pure, so it can be tested.
 * `linked`: this phone already restored from, declined, or wrote the backup.
 */
export function mayOverwrite(o: { linked: boolean; localWorkouts: number; cloudWorkouts: number | null }) {
  if (o.localWorkouts === 0) return false; // never replace a backup with an empty phone
  if (o.linked || o.cloudWorkouts == null) return true;
  return o.cloudWorkouts <= o.localWorkouts;
}

/** The export's timestamp changes every call; leave it out of the fingerprint. */
const stripTime = (json: string) => json.replace(/"exportedAt": \d+,?/, '');

let running: Promise<void> | null = null;

/** Save to iCloud if anything changed. Safe to call often. */
export function backupNow(force = false): Promise<void> {
  if (!cloudSupported()) return Promise.resolve();
  running ??= doBackup(force).finally(() => (running = null));
  return running;
}

async function doBackup(force: boolean) {
  try {
    const localWorkouts = await db.workouts.filter((w) => !!w.endedAt).count();
    const json = await exportJSON();
    const hash = fingerprint(stripTime(json));
    if (!force && hash === localStorage.getItem(HASH)) return;
    const linked = localStorage.getItem(LINKED) === '1';
    let cloudWorkouts: number | null = null;
    if (!linked) {
      const c = await Native.read();
      cloudWorkouts = c.data ? (c.workouts ?? 0) : null;
    }
    if (!mayOverwrite({ linked, localWorkouts, cloudWorkouts })) {
      if (cloudWorkouts && cloudWorkouts > localWorkouts) await offerRestore();
      return;
    }
    const at = Date.now();
    await Native.write({ data: json, at, workouts: localWorkouts });
    localStorage.setItem(HASH, hash);
    localStorage.setItem(LINKED, '1');
    patchState({ savedAt: at, error: undefined });
  } catch (e) {
    const err = e as { code?: string; message?: string };
    patchState({ error: err.code === 'TOO_LARGE' ? 'too-large' : (err.message ?? String(e)) });
  }
}

/** If iCloud holds a backup with more workouts than this phone, ask the user (via Settings / the prompt). */
export async function offerRestore() {
  if (!cloudSupported() || localStorage.getItem(LINKED) === '1') return;
  try {
    const c = await Native.read();
    if (!c.data) return;
    const local = await db.workouts.filter((w) => !!w.endedAt).count();
    if ((c.workouts ?? 0) > local) patchState({ offer: { at: c.at ?? 0, workouts: c.workouts ?? 0 } });
  } catch (e) {
    patchState({ error: (e as Error).message });
  }
}

/** Replace this phone's data with the iCloud backup. */
export async function restoreFromCloud() {
  const c = await Native.read();
  if (!c.data) throw new Error('No iCloud backup found');
  await importJSON(c.data);
  localStorage.setItem(LINKED, '1');
  localStorage.setItem(HASH, fingerprint(stripTime(c.data)));
  patchState({ offer: undefined, error: undefined, savedAt: c.at });
}

/** Keep this phone's data; from now on it may overwrite the older iCloud copy. */
export function declineRestore() {
  localStorage.setItem(LINKED, '1');
  patchState({ offer: undefined });
  void backupNow(true);
}

export async function cloudSignedIn() {
  if (!cloudSupported()) return false;
  try {
    return (await Native.status()).signedIn;
  } catch {
    return false;
  }
}

/** Wire up: check for a backup to restore at launch and when iCloud delivers one, save when backgrounded. */
export function startCloudBackup() {
  if (!cloudSupported()) return;
  void offerRestore();
  void Native.addListener('changed', () => void offerRestore());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void backupNow();
  });
}

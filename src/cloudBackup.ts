import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { db, importJSON } from './db';
import { setLocal } from './store';

// Keep prior backups readable. No app-initiated iCloud writes.
interface CloudBackupNative {
  status(): Promise<{ signedIn: boolean }>;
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
const LINKED = 'cloud.linked';

const readState = (): CloudState => {
  try {
    return JSON.parse(localStorage.getItem(STATE) ?? '{}');
  } catch {
    return {};
  }
};
const patchState = (p: Partial<CloudState>) => setLocal<CloudState>(STATE, { ...readState(), ...p });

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
  patchState({ offer: undefined, error: undefined, savedAt: c.at });
}

/** Keep this phone without modifying the backup. */
export function declineRestore() {
  localStorage.setItem(LINKED, '1');
  patchState({ offer: undefined });

}

export async function cloudSignedIn() {
  if (!cloudSupported()) return false;
  try {
    return (await Native.status()).signedIn;
  } catch {
    return false;
  }
}

/** Check for older backups when the app starts. */
export function startCloudBackup() {
  if (!cloudSupported()) return;
  void offerRestore();
  void Native.addListener('changed', () => void offerRestore());

}

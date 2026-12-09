// Runs inside the browser for scripts/test-cloud.mjs.
import { db } from '../../src/db';
import { backupNow, declineRestore, fingerprint, mayOverwrite, offerRestore, restoreFromCloud, type CloudState } from '../../src/cloudBackup';
import { restEnd, syncRestAlert } from '../../src/restAlert';
import { notif } from './local-notifications';

const g = globalThis as unknown as { __fakes: Record<string, unknown> };

/** Fake iCloud key-value store: one backup slot, like the Swift plugin. */
const cloud = {
  slot: null as null | { data: string; at: number; workouts: number },
  writes: 0,
  limit: Infinity,
  async status() {
    return { signedIn: true };
  },
  async write(o: { data: string; at: number; workouts: number }) {
    if (o.data.length > cloud.limit) throw Object.assign(new Error('too big'), { code: 'TOO_LARGE' });
    cloud.writes++;
    cloud.slot = { ...o };
    return { bytes: o.data.length, synced: true };
  },
  async read() {
    return cloud.slot ? { ...cloud.slot } : {};
  },
  async addListener() {
    return { remove: async () => {} };
  },
};
g.__fakes.CloudBackup = cloud;

const results: { name: string; ok: boolean; detail?: string }[] = [];
const check = (name: string, ok: boolean, detail = '') => results.push({ name, ok, detail });
const state = (): CloudState => JSON.parse(localStorage.getItem('cloud.state') ?? '{}');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A finished workout with one set, so it counts. */
async function addWorkout(name: string, ts: number) {
  const id = await db.workouts.add({ name, startedAt: ts, endedAt: ts + 3600_000, exerciseIds: [1] } as never);
  await db.sets.add({ workoutId: id, exerciseId: 1, weight: 100, reps: 5, ts } as never);
}
/** Like a new phone or a reinstall: empty database and no settings. */
async function freshPhone() {
  await Promise.all([db.workouts.clear(), db.sets.clear()]);
  localStorage.clear();
}

(window as unknown as { runTests: () => Promise<unknown> }).runTests = async () => {
  try {
    // ---------- pure rules ----------
    check('empty phone never overwrites a backup', !mayOverwrite({ linked: true, localWorkouts: 0, cloudWorkouts: null }));
    check('first backup with nothing in iCloud is allowed', mayOverwrite({ linked: false, localWorkouts: 2, cloudWorkouts: null }));
    check('unlinked phone with fewer workouts may not overwrite', !mayOverwrite({ linked: false, localWorkouts: 1, cloudWorkouts: 30 }));
    check('linked phone may overwrite', mayOverwrite({ linked: true, localWorkouts: 1, cloudWorkouts: 30 }));
    check('fingerprint changes with content', fingerprint('{"a":1}') !== fingerprint('{"a":2}'));
    check('rest end: alert scheduled in the future', restEnd({ lastTs: 1000, total: 180, hiddenFor: 0, enabled: true, now: 2000 }) === 181000);
    check('rest end: none when hidden', restEnd({ lastTs: 1000, total: 180, hiddenFor: 1000, enabled: true, now: 2000 }) === null);
    check('rest end: none when turned off', restEnd({ lastTs: 1000, total: 180, hiddenFor: 0, enabled: false, now: 2000 }) === null);
    check('rest end: none once rest is over', restEnd({ lastTs: 1000, total: 180, hiddenFor: 0, enabled: true, now: 182000 }) === null);
    check('rest end: none with no set logged', restEnd({ lastTs: 0, total: 180, hiddenFor: 0, enabled: true, now: 2000 }) === null);

    // ---------- backup flow ----------
    await db.open();
    await freshPhone();
    await backupNow();
    check('empty phone does not write a backup', cloud.writes === 0 && cloud.slot === null);

    await addWorkout('A', Date.now() - 86400_000 * 3);
    await addWorkout('B', Date.now() - 86400_000 * 2);
    await backupNow();
    check('first backup is written', cloud.writes === 1 && cloud.slot?.workouts === 2, JSON.stringify({ w: cloud.writes, n: cloud.slot?.workouts }));
    check('saved time is shown in Settings', !!state().savedAt);

    await backupNow();
    check('unchanged data is not written again', cloud.writes === 1, `writes=${cloud.writes}`);

    await addWorkout('C', Date.now() - 86400_000);
    await backupNow();
    check('new workout is backed up', cloud.writes === 2 && cloud.slot?.workouts === 3);
    const saved = cloud.slot!.data;

    // Reinstall / new phone: empty, then the user logs one workout before seeing the offer.
    await freshPhone();
    await offerRestore();
    check('reinstall: restore is offered', state().offer?.workouts === 3, JSON.stringify(state()));
    await addWorkout('New phone', Date.now());
    await backupNow();
    check('reinstall: 1 workout does NOT overwrite the 3-workout backup', cloud.writes === 2 && cloud.slot!.data === saved, `writes=${cloud.writes}`);

    await restoreFromCloud();
    const names = (await db.workouts.toArray()).map((w) => w.name).sort().join(',');
    check('restore brings back all workouts', names === 'A,B,C', names);
    check('offer is cleared after restore', !state().offer);
    await backupNow();
    check('right after restore nothing is re-uploaded', cloud.writes === 2, `writes=${cloud.writes}`);

    // Second scenario: the user chooses to keep the phone's data.
    await freshPhone();
    await addWorkout('Only here', Date.now());
    await offerRestore();
    check('second phone: offer shown', state().offer?.workouts === 3);
    declineRestore();
    await sleep(50);
    await backupNow();
    check('keeping this phone\'s data replaces the backup', cloud.slot?.workouts === 1 && cloud.writes === 3, JSON.stringify({ w: cloud.writes, n: cloud.slot?.workouts }));

    // Too big for iCloud.
    cloud.limit = 10;
    await addWorkout('D', Date.now());
    await backupNow();
    check('too-big backup reports an error instead of failing silently', state().error === 'too-large', JSON.stringify(state()));
    cloud.limit = Infinity;
    await backupNow();
    check('error clears on the next good backup', !state().error && cloud.slot?.workouts === 2);

    // ---------- rest alert ----------
    const end1 = Date.now() + 180_000;
    syncRestAlert(end1);
    await sleep(50);
    check('first alert asks for permission once', notif.asked === 1);
    check('alert scheduled for the end of rest', notif.pending.get(7001)?.at === end1, notif.log.join(' | '));
    check('alert is silent while the app is open', notif.pending.get(7001)?.foreground === false);
    const end2 = end1 + 30_000;
    syncRestAlert(end2);
    await sleep(50);
    check('+30 moves the alert', notif.pending.get(7001)?.at === end2 && notif.pending.size === 1);
    syncRestAlert(null);
    await sleep(50);
    check('finishing / hiding cancels the alert', notif.pending.size === 0);
    syncRestAlert(end2);
    syncRestAlert(null);
    syncRestAlert(end2 + 1000);
    await sleep(50);
    check('rapid changes end in the last one', notif.pending.get(7001)?.at === end2 + 1000 && notif.pending.size === 1, notif.log.slice(-4).join(' | '));
    check('permission is not asked again', notif.asked === 1);
    syncRestAlert(null);
    await sleep(20);
    notif.perm = 'denied';
    syncRestAlert(Date.now() + 60_000);
    await sleep(50);
    check('denied permission: nothing scheduled, no crash', notif.pending.size === 0);
  } catch (e) {
    check('test run crashed', false, (e as Error).stack ?? String(e));
  }
  return results;
};

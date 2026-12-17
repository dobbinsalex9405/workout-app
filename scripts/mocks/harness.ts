// Runs inside the browser for scripts/test-cloud.mjs.
import { chooseUsage, featureUsed, sendUsageIfDue } from '../../src/usage';
import { db, exportJSON } from '../../src/db';
import { startCloudBackup, declineRestore, offerRestore, restoreFromCloud, type CloudState } from '../../src/cloudBackup';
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
    check('rest end: alert scheduled in the future', restEnd({ lastTs: 1000, total: 180, hiddenFor: 0, enabled: true, now: 2000 }) === 181000);
    check('rest end: none when hidden', restEnd({ lastTs: 1000, total: 180, hiddenFor: 1000, enabled: true, now: 2000 }) === null);
    check('rest end: none when turned off', restEnd({ lastTs: 1000, total: 180, hiddenFor: 0, enabled: false, now: 2000 }) === null);
    check('rest end: none once rest is over', restEnd({ lastTs: 1000, total: 180, hiddenFor: 0, enabled: true, now: 182000 }) === null);
    check('rest end: none with no set logged', restEnd({ lastTs: 0, total: 180, hiddenFor: 0, enabled: true, now: 2000 }) === null);

    // ---------- backup flow ----------
    await db.open();
    await freshPhone();

    await addWorkout('A', Date.now() - 86400_000 * 3);
    await addWorkout('B', Date.now() - 86400_000 * 2);
    const saved = await exportJSON();
    cloud.slot={workouts:2,at:Date.now(),data:saved};
    await freshPhone();
    startCloudBackup();
    await offerRestore();
    check('prior backup available',state().offer?.workouts===2);
    await restoreFromCloud();
    check('old workouts restored',await db.workouts.count()===2);
    check('restore clears offer',!state().offer);
    await freshPhone();
    await offerRestore();
    declineRestore();
    await addWorkout('Local',Date.now());
    document.dispatchEvent(new Event('visibilitychange'));
    await sleep(80);
    check('decline preserves cloud copy',cloud.slot.data===saved && !state().offer);
    check('no iCloud uploads',cloud.writes===0);
    const realFetch=window.fetch;
    const reports:any[]=[];
    const key='usage.v1.summary';
    const due=()=>{const r=JSON.parse(localStorage.getItem(key)!);r.due=0;localStorage.setItem(key,JSON.stringify(r));};
    let abort:AbortSignal|undefined;
    let attempt=0;
    window.fetch=async (_,o)=>{
      reports.push(JSON.parse(o?.body as string));
      attempt++;
      if(attempt===1)throw Error('offline');
      if(attempt===3)abort=o?.signal??undefined;
      return new Response('{"ok":true}',{status:200});
    };
    featureUsed('paint');await sendUsageIfDue();
    check('no collection before consent',!localStorage.getItem(key)&&reports.length===0);
    chooseUsage(false);featureUsed('body');await sendUsageIfDue();
    check('decline prevents collection',!localStorage.getItem(key)&&reports.length===0);
    chooseUsage(true);featureUsed('body');featureUsed('paint');featureUsed('paint');featureUsed('secret notes');
    await sendUsageIfDue();
    check('usage batched',reports.length===0);
    due();await sendUsageIfDue();
    check('counts allowlist',reports[0].text==='Feature counts v1 {"body":1,"paint":2}');
    check('report contains only necessary fields',Object.keys(reports[0]).sort().join(',')==='build,category,id,platform,text');
    featureUsed('history');due();await sendUsageIfDue();
    check('offline retry uses same random key',reports[0].id===reports[1].id);
    check('new activity retained during retry',JSON.parse(localStorage.getItem(key)!).counts.history===1);
    await sendUsageIfDue();check('day limit',reports.length===2);
    due();const flushing=sendUsageIfDue();chooseUsage(false);await flushing;
    check('rotating report key',reports[1].id!==reports[2].id);
    check('withdrawal cancels active request',abort?.aborted===true);
    featureUsed('paint');await sendUsageIfDue();
    check('withdrawal erases queue and stops collection',!localStorage.getItem(key)&&reports.length===3);
    check('feedback outbox isolated',!localStorage.getItem('feedback.outbox'));
    window.fetch=realFetch;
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

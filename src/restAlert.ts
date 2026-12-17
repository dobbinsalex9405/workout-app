import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { db } from './db';
import { useLocal } from './store';
import { t } from './i18n';
import {listenLive,refreshLive} from './liveRest';
import type { Unit } from './types';
let activityQueue=Promise.resolve()

/**
 * Rest-timer alert for a locked or backgrounded phone.
 *
 * The in-app timer (components/RestTimer.tsx) can only buzz while the app is on screen: iOS
 * pauses the app when the phone locks. So the moment a set is logged we hand the end time to
 * the OS as a scheduled notification, which fires even if the app is paused or closed. It's
 * moved or removed whenever the end time changes (±30, hidden timer, new set, workout finished).
 * While the app is open the notification is silenced (capacitor.config.json presentationOptions
 * is empty) because the in-app timer already buzzes.
 */

const ID = 7001;
/** End time currently handed to the OS (0 = none, -1 = unknown: the app just started). */
let scheduled = -1;
/** Calls run one at a time, so a quick cancel never overtakes a schedule. */
let queue: Promise<void> = Promise.resolve();

export const restAlertSupported = () => Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LocalNotifications');

/** When rest ends for the active workout, or null if no alert should be pending. Pure, so it can be tested. */
export function restEnd(o: { lastTs: number; total: number; hiddenFor: number; enabled: boolean; now: number }): number | null {
  if (!o.enabled || !o.lastTs || o.hiddenFor === o.lastTs) return null;
  const end = o.lastTs + o.total * 1000;
  return end > o.now + 1000 ? end : null;
}

export function syncRestAlert(endAt: number | null) {
  if (!restAlertSupported()) return;
  queue = queue.then(() => apply(endAt)).catch((e) => console.warn('rest alert', e));
}

async function apply(endAt: number | null) {
  if ((endAt ?? 0) === scheduled) return;
  if (scheduled !== 0) {
    await LocalNotifications.cancel({ notifications: [{ id: ID }] });
    scheduled = 0;
  }
  if (!endAt || endAt <= Date.now() + 1000) return;
  let perm = await LocalNotifications.checkPermissions();
  if (perm.display === 'prompt' || perm.display === 'prompt-with-rationale') perm = await LocalNotifications.requestPermissions();
  if (perm.display !== 'granted') return;
  if (endAt <= Date.now()+1000) return;
  await LocalNotifications.schedule({
    notifications: [
      {
        id: ID,
        title: t('Rest done'),
        body: t('Time for your next set.'),
        schedule: { at: new Date(endAt), allowWhileIdle: true },
        foreground: false,
      },
    ],
  });
  scheduled = endAt;
}

/** Current notification permission, for Settings. */
export async function restAlertPermission(): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
  if (!restAlertSupported()) return 'unsupported';
  const p = await LocalNotifications.checkPermissions();
  return p.display === 'granted' ? 'granted' : p.display === 'denied' ? 'denied' : 'prompt';
}

/** Mounted once in App, so the alert follows the workout whichever tab is open. */
export function RestAlertSync() {
  const [total] = useLocal('rest.seconds', 180);
  const [hiddenFor] = useLocal('rest.hiddenFor', 0);
  const [enabled] = useLocal('rest.alert', true);
  const [live] = useLocal('experiment.liveRest',false)
  const [unit] = useLocal<Unit>('unit','lb')
  useEffect(()=>live ? listenLive() : undefined,[live])
  // Last logged set of the running workout (0 when no workout is running).
  const lastTs =
    useLiveQuery(async () => {
      const active = await db.workouts.filter((w) => !w.endedAt).first();
      if (!active) return 0;
      return (await db.sets.where('workoutId').equals(active.id!).toArray()).reduce((m, s) => Math.max(m, s.ts), 0);
    }, []) ?? -1;
  useEffect(() => {
    if (lastTs < 0) return; // still loading: leave whatever is scheduled alone
    syncRestAlert(restEnd({ lastTs, total, hiddenFor, enabled, now: Date.now() }));
  }, [lastTs, total, hiddenFor, enabled]);
  useEffect(()=>{
    if(lastTs<0)return
    if (!live && !localStorage.getItem('live.wasActive')) return
    if (live) localStorage.setItem('live.wasActive','1')
    const sync=()=>{activityQueue=activityQueue.then(async()=>{
      await refreshLive(enabled&&live,total,hiddenFor,unit)
      if (!live) localStorage.removeItem('live.wasActive')
    }).catch(e=>console.warn('Live activity',e))}
    const resume=()=>{if(!document.hidden){sync();syncRestAlert(restEnd({lastTs,total,hiddenFor,enabled,now:Date.now()}))}}
    sync()
    document.addEventListener('visibilitychange',resume)
    window.addEventListener('pair-change',sync)
    return ()=>{document.removeEventListener('visibilitychange',resume);window.removeEventListener('pair-change',sync)}
  },[lastTs,total,hiddenFor,enabled,unit,live])
  return null;
}

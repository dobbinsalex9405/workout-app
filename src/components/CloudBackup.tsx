import { useEffect, useState } from 'react';
import { useLocal } from '../store';
import { cloudSignedIn, cloudSupported, declineRestore, restoreFromCloud, type CloudState } from '../cloudBackup';
import { restAlertPermission, restAlertSupported } from '../restAlert';
import { PLATFORM } from '../update';
import { Icon } from './Icon';
import { t } from '../i18n';

const when = (ts: number) => new Date(ts).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** "Found a backup with more workouts" card, shown on the Workout tab after a reinstall or on a new phone. */
export function CloudRestoreOffer() {
  const [state] = useLocal<CloudState>('cloud.state', {});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!cloudSupported() || !state.offer) return null;
  const restore = async () => {
    setBusy(true);
    try {
      await restoreFromCloud();
    } catch (e) {
      setErr((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <section className="card cloud-offer">
      <Icon name="download" size={18} />
      <div className="grow">
        <p className="sm">
          <b>{t('iCloud backup found')}</b> · {t('{n} workouts, saved {date}', { n: state.offer.workouts, date: when(state.offer.at) })}
        </p>
        <small className="muted">{t('Restoring replaces what is on this phone now.')}</small>
        <div className="row-gap">
          <button className="btn primary" disabled={busy} onClick={restore}>
            {busy ? t('Restoring…') : t('Restore')}
          </button>
          <button className="btn secondary" disabled={busy} onClick={() => declineRestore()}>
            {t("Keep this phone's data")}
          </button>
        </div>
        {err && <div className="msg">{err}</div>}
      </div>
    </section>
  );
}

/** iCloud backup status and buttons, inside Settings → Your data. */
export function CloudBackupStatus() {
  const [state] = useLocal<CloudState>('cloud.state', {});
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    void cloudSignedIn().then(setSignedIn);
  }, []);
  if (!cloudSupported()) return null;

  const restore = async () => {
    if (!confirm(t('This replaces ALL current data with the iCloud backup. Continue?'))) return;
    setBusy(true);
    try {
      await restoreFromCloud();
      setMsg(t('Backup restored.'));
    } catch (e) {
      setMsg(t('Restore failed: {err}', { err: (e as Error).message }));
    }
    setBusy(false);
  };

  return (
    <div className="cloud-status">
      <div className="row-between">
        <span>
          <Icon name="cloud" size={15} /> {t('iCloud backup')}
        </span>
        <small className="muted">{state.savedAt ? t('Saved {date}', { date: when(state.savedAt) }) : t('Not saved yet')}</small>
      </div>
      <small className="muted">{t('Automatic iCloud saves are paused. Use Export backup to keep a current copy. Older backups are still available to restore.')}</small>
      <button className="btn secondary big" disabled={busy || signedIn === false} onClick={restore}>
        {t('Restore from iCloud')}
      </button>
      {msg && <div className="msg">{msg}</div>}
    </div>
  );
}

/** Settings card: alert when rest is over, even with the phone locked. */
export function RestAlertSetting() {
  const [live,setLive]=useLocal('experiment.liveRest',false)
  const [enabled, setEnabled] = useLocal('rest.alert', true);
  const [perm, setPerm] = useState<string>('');
  useEffect(() => {
    void restAlertPermission().then(setPerm);
  }, []);
  if (!restAlertSupported()) return null;
  return (
    <>
    <section className="card">
      <span className="label">{t('Rest timer alert')}</span>
      <div className="seg">
        <button className={enabled ? 'on' : ''} onClick={() => setEnabled(true)}>
          {t('On')}
        </button>
        <button className={!enabled ? 'on' : ''} onClick={() => setEnabled(false)}>
          {t('Off')}
        </button>
      </div>
      <small className="muted">{perm === 'denied' && enabled ? t('Notifications are off for MyoForge. Turn them on in your phone settings to get the alert.') : t('A notification when rest is over, even with the phone locked or the app closed.')}</small>
    </section>
    {PLATFORM==='ios' && <section className="card">
      <span className="label">{t('Experimental features')}</span>
      <div className="row-between">
        <b>{t('Live Activities')}</b>
        <button type="button" role="switch" aria-checked={live} aria-label={t('Live Activities')}
          className={'btn '+(live?'primary':'secondary')} onClick={()=>setLive(!live)}>{t(live?'On':'Off')}</button>
      </div>
      <small className="muted">{t('Lock Screen countdown on iOS 16.2+. On iOS 17+, authenticate to adjust and log normal weighted sets. Exercise, weight and reps may be visible while locked. Requires rest alerts.')}</small>
      {!enabled && live && <b>{t('Rest timer alert')} · {t('Off')}</b>}
    </section>}
    </>
  );
}

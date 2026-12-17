import {TrainerSettings} from '../components/Trainer';
import { useEffect, useRef, useState } from 'react';
import { db, exportJSON, importJSON } from '../db';
import { setLocal, useLocal } from '../store';
import { ACCENTS, type Accent, type Mode } from '../theme';
import { REFERENCES, WARMUP_DEFAULT_PCT } from '../science';
import type { Unit } from '../types';
import { Icon } from '../components/Icon';
import { BUILD, PLATFORM, STORE, canUpdate, checkForUpdate, openUpdate } from '../update';
import { sendFeedback, type FeedbackCategory } from '../feedback';
import { lang, langsPhoneFirst, setLang, t, type Lang } from '../i18n';
import { Usage } from '../components/Usage';
import { chooseUsage } from '../usage';
import { CloudBackupStatus, RestAlertSetting } from '../components/CloudBackup';

export function SettingsScreen({ onClose }: { onClose: () => void }) {
  const [unit, setUnit] = useLocal<Unit>('unit', 'lb');
  const [warmPct, setWarmPct] = useLocal('warmupPct', WARMUP_DEFAULT_PCT);
  const [intro, setIntro] = useLocal('intro.enabled', true);
  const [mode, setMode] = useLocal<Mode>('theme.mode', 'dark');
  const [accent, setAccent] = useLocal<Accent>('theme.accent', 'blue');
  const [msg, setMsg] = useState('');
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(null));
  }, []);

  const backup = async () => {
    const text = await exportJSON();
    const name = `myoforge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const f = new File([text], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: name });
        setMsg(t('Backup shared.'));
        return;
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMsg(t('Backup downloaded.'));
  };

  const restore = async (f?: File) => {
    if (!f) return;
    if (!confirm(t('This replaces ALL current data with the backup. Continue?'))) return;
    try {
      await importJSON(await f.text());
      setMsg(t('Backup restored.'));
    } catch (e) {
      setMsg(t('Restore failed: {err}', { err: (e as Error).message }));
    }
  };

  const wipe = async () => {
    if (!confirm(t('Erase all local logs, including cardio, body weight, plans, exercises and settings? Exported files and previous iCloud copies stay intact. This cannot be undone.'))) return;
    await db.transaction('rw', db.tables, async () => {
      await Promise.all(db.tables.map(table => table.clear()));
    });
    chooseUsage(false);
    localStorage.clear();
    location.reload();
  };

  return (
    <div className="overlay">
      <header className="topbar">
        <button className="btn ghost" onClick={onClose}>
          <Icon name="back" size={18} /> {t('Back')}
        </button>
        <h1>{t('Settings')}</h1>
        <span className="topbar-spacer" />
      </header>
      <div className="overlay-scroll">
        <div className="screen">
          <section className="card">
            <span className="label">{t('Language')}</span>
            <select className="lang-select" value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t('Language')}>
              {langsPhoneFirst().map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </section>

          <section className="card">
            <span className="label">{t('Units')}</span>
            <div className="seg">
              {(['lb', 'kg'] as Unit[]).map((u) => (
                <button key={u} className={unit === u ? 'on' : ''} onClick={() => setUnit(u)}>
                  {u}
                </button>
              ))}
            </div>
            <small className="muted">{t('Stored in kg, so switching never loses precision.')}</small>
          </section>

          <section className="card">
            <span className="label">{t('Appearance')}</span>
            <div className="seg">
              {(['dark', 'light', 'system'] as Mode[]).map((m) => (
                <button key={m} className={mode === m ? 'on' : ''} onClick={() => setMode(m)}>
                  {m === 'dark' ? t('Dark') : m === 'light' ? t('Light') : t('System')}
                </button>
              ))}
            </div>
            <div className="swatches" role="radiogroup" aria-label={t('Accent color')}>
              {ACCENTS.map((a) => (
                <button key={a.id} role="radio" aria-checked={accent === a.id} aria-label={t(a.name)} title={t(a.name)} className={`swatch ${accent === a.id ? 'on' : ''}`} style={{ ['--sw' as string]: a.color }} onClick={() => setAccent(a.id)} />
              ))}
            </div>
            <small className="muted">{t('{name} accent. The body map\'s heat colors, PR gold and warnings stay the same so they always mean the same thing.', { name: t(ACCENTS.find((a) => a.id === accent)?.name ?? '') })}</small>
          </section>

          <section className="card">
            <div className="row-between">
              <span className="label">{t('Warm-up set')}</span>
              <b className="mono">{Math.round(warmPct * 100)}% × 5</b>
            </div>
            <input type="range" min={0.5} max={0.8} step={0.05} value={warmPct} onChange={(e) => setWarmPct(Number(e.target.value))} aria-label={t('Warm-up percentage')} />
            <small className="muted">{t('One lighter set before your first working set, rounded to loadable plates. 60–80% is the evidence-backed range; one very light set did worst in testing.')}</small>
          </section>

          <TrainerSettings />
          <Usage />
          <RestAlertSetting />

          <section className="card">
            <span className="label">{t('Help')}</span>
            <button className="btn secondary big" onClick={() => setLocal('ui.guide', 'guide')}>
              <Icon name="book" size={18} /> {t('Guide: how MyoForge works')}
            </button>
            <button className="btn secondary big" onClick={() => setLocal('ui.guide', 'whatsnew')}>
              <Icon name="star" size={18} /> {t("What's new")}
            </button>
          </section>

          <section className="card">
            <span className="label">{t('Launch animation')}</span>
            <div className="seg">
              <button className={intro ? 'on' : ''} onClick={() => setIntro(true)}>
                {t('On')}
              </button>
              <button className={!intro ? 'on' : ''} onClick={() => setIntro(false)}>
                {t('Off')}
              </button>
            </div>
            <small className="muted">{t('Tap the animation to skip it.')}</small>
          </section>

          <section className="card">
            <span className="label">{t('Your data')}</span>
            <p className="muted sm">{t('Your data lives only on this phone. Use Settings → Export backup now and then.')}</p>
            <CloudBackupStatus />
            <button className="btn secondary big" onClick={backup}>
              {t('Export backup')}
            </button>
            <button className="btn secondary big" onClick={() => file.current?.click()}>
              {t('Restore from backup')}
            </button>
            <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => restore(e.target.files?.[0])} />
            <small className="muted">{t('Protected from storage cleanup: {v}', { v: persisted == null ? t('unknown') : persisted ? t('yes') : t('not guaranteed') })}</small>
            {msg && <div className="msg">{msg}</div>}
          </section>

          <Feedback />

          <AppVersion />

          <section className="card">
            <span className="label">
              <Icon name="book" size={14} /> {t('The science')}
            </span>
            <p className="muted sm">{t('What the body map, stall flags and suggestions are built on. Rules live in src/science.ts.')}</p>
            <div className="refs">
              {REFERENCES.map((r, i) => (
                <a key={i} className="ref" href={r.url} target="_blank" rel="noreferrer">
                  <div className="row-between">
                    <span className="ref-topic">{r.topic}</span>
                    <span className={`conf c-${r.confidence.toLowerCase()}`}>{t(r.confidence)}</span>
                  </div>
                  <p>{r.claim}</p>
                  <small>{r.cite}</small>
                </a>
              ))}
            </div>
          </section>

          <section className="card">
            <span className="label">{t('Danger zone')}</span>
            <button className="btn link danger" onClick={wipe}>
              {t('Erase data on this device')}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

function AppVersion() {
  const [status, setStatus] = useState('');
  const [newer, setNewer] = useState(0);
  const check = async () => {
    setStatus(t('Checking…'));
    const r = await checkForUpdate(true);
    if (r === 'error') setStatus(t("Couldn't reach GitHub. Check your connection."));
    else if (r) {
      setNewer(r.build);
      setStatus(r.notes ? t('Build {n} is available: {notes}', { n: r.build, notes: r.notes }) : t('Build {n} is available.', { n: r.build }));
    } else setStatus(t("You're on the latest build."));
  };
  return (
    <section className="card">
      <div className="row-between">
        <span className="label">{t('App version')}</span>
        <b className="mono">{BUILD ? t('build {n}', { n: BUILD }) : t('web')}</b>
      </div>
      {canUpdate() ? (
        <>
          <small className="muted">{t('Checks for new builds automatically every few hours. Updating keeps your data.')}</small>
          <button className="btn secondary big" onClick={check}>
            {t('Check for updates')}
          </button>
          {newer > 0 && (
            <button className="btn primary big" onClick={openUpdate}>
              {PLATFORM === 'ios' ? t('Open AltStore') : t('Download update')}
            </button>
          )}
          {status && <div className="msg">{status}</div>}
        </>
      ) : STORE ? null : (
        <small className="muted">{t('The web version updates itself when you reload.')}</small>
      )}
    </section>
  );
}

function Feedback() {
  const [cat, setCat] = useLocal<FeedbackCategory>('feedback.cat', 'idea');
  const [text, setText] = useLocal('feedback.draft', '');
  const [contact, setContact] = useLocal('feedback.contact', '');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    const delivered = await sendFeedback(cat, text, contact);
    setBusy(false);
    setText('');
    // If the server can't be reached it's kept and resent quietly later; the user just sees it went.
    void delivered;
    setStatus(t('Thanks! Feedback sent.'));
  };

  return (
    <section className="card">
      <span className="label">{t('Feedback')}</span>
      <p className="muted sm">{t('Found a bug or have an idea? It goes straight to the developer. Only what you type here is sent (plus the app version), never your workouts.')}</p>
      <div className="seg">
        {(
          [
            ['bug', t('Bug')],
            ['idea', t('Idea')],
            ['other', t('Other')],
          ] as [FeedbackCategory, string][]
        ).map(([k, l]) => (
          <button key={k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>
            {l}
          </button>
        ))}
      </div>
      <textarea
        className="feedback-text"
        rows={5}
        maxLength={4000}
        value={text}
        placeholder={cat === 'bug' ? t('What happened, and what did you expect?') : cat === 'idea' ? t('What would make the app better for you?') : t('Anything on your mind')}
        onChange={(e) => {
          setText(e.target.value);
          setStatus('');
        }}
      />
      <input value={contact} maxLength={200} placeholder={t('Name or how to reach you (optional)')} onChange={(e) => setContact(e.target.value)} />
      <button className="btn primary big" disabled={!text.trim() || busy} onClick={send}>
        {busy ? t('Sending…') : t('Send feedback')}
      </button>
      {status && <div className="msg">{status}</div>}
    </section>
  );
}

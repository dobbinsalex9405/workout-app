import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, logBodyWeight } from '../db';
import { DAY, fmtDate, fmtW, fromDisplay, toDisplay } from '../calc';
import type { Unit } from '../types';
import { Chart } from './Chart';
import { Icon } from './Icon';
import { t } from '../i18n';

/** Weigh-in input + Save. Shared by the prompt in a workout and the Progress card. */
function WeighIn({ unit, placeholder, label = 'Save' }: { unit: Unit; placeholder?: string; label?: string }) {
  const [v, setV] = useState('');
  const n = Number(v);
  const ok = v.trim() !== '' && n > 20 && n < 1000;
  const save = async () => {
    if (!ok) return;
    await logBodyWeight(fromDisplay(n, unit));
    setV('');
  };
  return (
    <div className="bw-in">
      <label className="field">
        <input inputMode="decimal" enterKeyHint="done" placeholder={placeholder ?? '0'} value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} aria-label={t('Body weight')} />
        <small>{unit}</small>
      </label>
      <button className="btn primary" disabled={!ok} onClick={save}>
        {t(label)}
      </button>
    </div>
  );
}

/** Shown on a body-weight exercise until you've logged a body weight. */
export function BodyWeightPrompt({ unit }: { unit: Unit }) {
  return (
    <div className="bw-prompt">
      <small>
        <b>{t('What do you weigh?')}</b> {t('Body-weight sets count your body weight plus anything you add. Update it anytime in Progress.')}
      </small>
      <WeighIn unit={unit} />
    </div>
  );
}

/** Body weight tracker: latest weigh-in, 30-day change, a graph, and a log. */
export function BodyWeightCard({ unit }: { unit: Unit }) {
  const all = useLiveQuery(() => db.bodyweights.orderBy('ts').toArray(), []) ?? [];
  const [open, setOpen] = useState(false);
  const last = all[all.length - 1];
  const monthAgo = last ? [...all].reverse().find((b) => b.ts <= last.ts - 30 * DAY) : undefined;
  const delta = last && monthAgo ? toDisplay(last.kg - monthAgo.kg, unit) : null;
  const daysSince = last ? Math.floor((Date.now() - last.ts) / DAY) : 0;

  return (
    <section className="card bw-card">
      <div className="bw-head">
        <div className="grow">
          <small className="muted">{t('Body weight')}</small>
          <b>
            {last ? fmtW(last.kg, unit) : '—'} <i>{unit}</i>
          </b>
          {last && (
            <small className="muted">
              {daysSince === 0 ? t('Today') : daysSince === 1 ? t('{n} day ago', { n: 1 }) : t('{n} days ago', { n: daysSince })}
              {delta != null && ` · ${t('{n} {unit} in 30 days', { n: `${delta > 0 ? '+' : ''}${Math.round(delta * 10) / 10}`, unit })}`}
            </small>
          )}
        </div>
        <WeighIn unit={unit} placeholder={last ? fmtW(last.kg, unit) : '0'} label={last ? 'Update' : 'Save'} />
      </div>
      {!last && <p className="fine">{t('Log your weight now and then. Pull-ups, dips, push-ups and other body-weight exercises use it to count your load.')}</p>}
      {all.length >= 2 && <Chart title={t('Body weight')} unitLabel={unit} points={all.map((b) => ({ x: b.ts, y: Math.round(toDisplay(b.kg, unit) * 10) / 10 }))} format={(y) => String(y)} />}
      {all.length > 0 && (
        <button className="btn link" onClick={() => setOpen(!open)}>
          {open ? t('Hide weigh-ins ({n})', { n: all.length }) : t('Show weigh-ins ({n})', { n: all.length })}
        </button>
      )}
      {open && (
        <div className="bw-list">
          {[...all].reverse().map((b) => (
            <div key={b.id} className="bw-row">
              <span className="grow">{fmtDate(b.ts)}</span>
              <b>
                {fmtW(b.kg, unit)} {unit}
              </b>
              <button className="icon-btn sm" aria-label={t('Delete weigh-in')} onClick={() => confirm(t('Delete this weigh-in?')) && db.bodyweights.delete(b.id!)}>
                <Icon name="close" size={15} />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

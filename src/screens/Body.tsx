import { useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useLocal } from '../store';
import { t } from '../i18n';
import { DAY, fmtAgo, fmtHours, muscleStats, type MuscleStat } from '../calc';
import { FREQUENCY_TARGET, MUSCLES, MUSCLE_IDS, VOLUME_TARGET, volumeBand } from '../science';
import type { Muscle } from '../types';
import { BodyMap, heat, type MapMode } from '../components/BodyMap';

const RANGES = [7, 28, 90] as const;

export function BodyScreen() {
  const [mode, setMode] = useLocal<MapMode>('body.mode', 'fatigue');
  const [range, setRange] = useLocal<number>('body.range', 7);
  const [sel, setSel] = useLocal<Muscle | null>('body.sel', null);

  const data = useLiveQuery(async () => {
    const since = Date.now() - Math.max(range, 14) * DAY;
    const [sets, exs] = await Promise.all([db.sets.where('ts').above(since).toArray(), db.exercises.toArray()]);
    const exMap = new Map(exs.map((e) => [e.id!, e]));
    return { stats: muscleStats(sets, exMap, Date.now(), range), exMap };
  }, [range]);

  if (!data) return <div className="screen" />;
  const { stats, exMap } = data;

  // Volume colour: 0 → 20+ sets/week maps onto the full ramp.
  const value = (s: MuscleStat) => (mode === 'fatigue' ? s.fatigue : Math.min(1, s.perWeek / VOLUME_TARGET.max));
  const values = Object.fromEntries(MUSCLE_IDS.map((m) => [m, value(stats[m])])) as Record<Muscle, number>;
  const sorted = [...MUSCLE_IDS].sort((a, b) => value(stats[b]) - value(stats[a]));
  const s = sel ? stats[sel] : null;

  return (
    <div className="screen">
      <div className="seg">
        <button className={mode === 'fatigue' ? 'on' : ''} onClick={() => setMode('fatigue')}>
          {t('Fatigue')}
        </button>
        <button className={mode === 'volume' ? 'on' : ''} onClick={() => setMode('volume')}>
          {t('Volume')}
        </button>
      </div>

      {mode === 'volume' && (
        <div className="chips center">
          {RANGES.map((r) => (
            <button key={r} className={`chip ${range === r ? 'on' : ''}`} onClick={() => setRange(r)}>
              {t('{n} days', { n: r })}
            </button>
          ))}
        </div>
      )}

      <section className="card map-card">
        <BodyMap values={values} selected={sel} onSelect={(m) => setSel(sel === m ? null : m)} />
        <div className="ramp">
          <div className="ramp-bar" style={{ background: `linear-gradient(90deg, ${[0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => heat(x)).join(',')})` }} />
          {mode === 'fatigue' ? (
            <div className="ramp-labels">
              <span>{t('Fresh')}</span>
              <span>{t('Worked')}</span>
              <span>{t('Fatigued')}</span>
            </div>
          ) : (
            <div className="ramp-labels">
              <span>0</span>
              <span>5</span>
              <span>10</span>
              <span>15</span>
              <span>{t('20+ sets/wk')}</span>
            </div>
          )}
        </div>
      </section>

      {s && sel && <MuscleDetail key={sel} m={sel} s={s} mode={mode} range={range} exName={(id) => t(exMap.get(id)?.name ?? '?')} onClose={() => setSel(null)} />}

      <div className="section-head">
        <span className="label">{mode === 'fatigue' ? t('Recovery status') : range === 7 ? t('Sets per week · last 7 days') : t('Sets per week · avg over {n} days', { n: range })}</span>
      </div>
      <section className="card list">
        {sorted.map((m) => {
          const st = stats[m];
          const v = value(st);
          return (
            <button key={m} className={`muscle-row ${sel === m ? 'on' : ''}`} onClick={() => setSel(sel === m ? null : m)}>
              <span className="mr-name">{t(MUSCLES[m].name)}</span>
              <span className="mr-bar">
                <i style={{ width: `${Math.max(v > 0 ? 3 : 0, v * 100)}%`, background: heat(Math.max(0.25, v)) }} />
              </span>
              <span className="mr-val">{mode === 'fatigue' ? (st.fatigue < 0.01 ? '—' : `${Math.round(st.fatigue * 100)}%`) : st.perWeek.toFixed(1)}</span>
            </button>
          );
        })}
      </section>
      <p className="fine">
        {mode === 'fatigue'
          ? t('Fatigue rises with each hard set and fades over ~2–3 days (longer after sets to failure). It is a guide built from recovery research, not a measurement.')
          : t('Synergist sets count as half. 10–20 hard sets per muscle per week is the best-supported range for growth.')}
      </p>
    </div>
  );
}

function MuscleDetail({ m, s, mode, range, exName, onClose }: { m: Muscle; s: MuscleStat; mode: MapMode; range: number; exName: (id: number) => string; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);
  const band = volumeBand(s.perWeek);
  const tips: string[] = [];
  if (s.readyInHours > 0) tips.push(t('Still recovering. Hard work for {muscle} should feel normal again in about {time}.', { muscle: t(MUSCLES[m].name).toLowerCase(), time: fmtHours(s.readyInHours) }));
  else if (s.lastTs) tips.push(t('Recovered. Good to train hard again.'));
  if (s.perWeek < VOLUME_TARGET.min && s.lastTs) tips.push(t('Below ~{n} sets/week. Adding a few sets here is the clearest lever for growth.', { n: VOLUME_TARGET.min }));
  if (s.perWeek > VOLUME_TARGET.max) tips.push(t('Above {n} sets/week. Extra sets rarely add much here; watch recovery.', { n: VOLUME_TARGET.max }));
  if (s.lastTs && s.sessions7 < FREQUENCY_TARGET && s.perWeek >= 6) tips.push(t('Trained {n}× this week. Splitting the same sets over {m} sessions makes each one easier to recover from.', { n: s.sessions7, m: FREQUENCY_TARGET }));
  if (!s.lastTs) tips.push(t('No sets logged for this muscle in the last {n} days.', { n: Math.max(range, 14) }));

  return (
    <section ref={ref} className="card muscle-detail">
      <div className="row-between">
        <h3>{t(MUSCLES[m].name)}</h3>
        <button className="btn ghost sm" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
      <div className="tiles three">
        <div className={`tile ${mode === 'fatigue' ? 'hl' : ''}`}>
          <small>{t('Fatigue')}</small>
          <b>{Math.round(s.fatigue * 100)}%</b>
        </div>
        <div className="tile">
          <small>{t('Recovered in')}</small>
          <b>{s.readyInHours > 0 ? fmtHours(s.readyInHours) : '✓'}</b>
        </div>
        <div className={`tile ${mode === 'volume' ? 'hl' : ''}`}>
          <small>{t('Sets / wk')}</small>
          <b>{s.perWeek.toFixed(1)}</b>
        </div>
      </div>
      <div className="kv">
        <span>{t('Volume band')}</span>
        <b className={`band b${band.tone}`}>{t(band.label)}</b>
      </div>
      <div className="kv">
        <span>{t('Last trained')}</span>
        <b>{fmtAgo(s.lastTs)}</b>
      </div>
      <div className="kv">
        <span>{t('Sessions, last 7 days')}</span>
        <b>{s.sessions7}</b>
      </div>
      {s.top.length > 0 && (
        <div className="kv col">
          <span>{t('Main exercises (last {n} days)', { n: range })}</span>
          <div className="mini-chips">
            {s.top.map((x) => (
              <span key={x.exerciseId}>
                {exName(x.exerciseId)} · {x.sets % 1 ? x.sets.toFixed(1) : x.sets}
              </span>
            ))}
          </div>
        </div>
      )}
      <ul className="tips">
        {tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </section>
  );
}

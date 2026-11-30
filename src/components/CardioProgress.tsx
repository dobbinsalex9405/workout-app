import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, latestBodyWeight } from '../db';
import { useLocal } from '../store';
import { addDays, fmtDate, fmtN, startOfWeek } from '../calc';
import { KINDS, bestsOf, distUnit, elevUnit, fmtDist, fmtDuration, fmtEffort, fmtHoursMin, kcalOf, kindInfo, paceLabel, paceOf, speedOf, toDist, toElev } from '../cardio';
import type { Activity, ActivityKind, Unit } from '../types';
import { Chart } from './Chart';
import { Icon } from './Icon';
import { t } from '../i18n';
import { ActivitySheet } from './ActivitySheet';

type Filter = ActivityKind | 'all';
type Graph = 'week' | 'total' | 'pace' | 'hr';

/** Cardio page (running icon, top left): opens over the app like Settings. */
export function CardioScreen({ onClose }: { onClose: () => void }) {
  return (
    <div className="overlay">
      <header className="topbar">
        <button className="btn ghost" onClick={onClose}>
          <Icon name="back" size={18} /> {t('Back')}
        </button>
        <h1>{t('Cardio')}</h1>
        <span className="topbar-spacer" />
      </header>
      <div className="overlay-scroll">
        <div className="screen">
          <CardioProgress />
        </div>
      </div>
    </div>
  );
}

/** Distance totals, distance over time, pace trend, bests and the log. */
function CardioProgress() {
  const [unit] = useLocal<Unit>('unit', 'lb');
  const [filter, setFilter] = useLocal<Filter>('cardio.filter', 'all');
  const [editId, setEditId] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [graph, setGraph] = useLocal<Graph>('cardio.graph', 'week');
  const [showAll, setShowAll] = useState(false);
  const all = useLiveQuery(() => db.activities.orderBy('ts').toArray(), []);
  const bodyKg = useLiveQuery(latestBodyWeight, []);
  if (!all) return null;

  const used = KINDS.filter((k) => all.some((a) => a.kind === k.id));
  const f: Filter = filter !== 'all' && !used.some((k) => k.id === filter) ? 'all' : filter;
  const list = f === 'all' ? all : all.filter((a) => a.kind === f);
  const du = distUnit(f, unit);
  const d = (m: number) => toDist(m, f, unit);
  const fmtD = (m: number) => (du === 'mi' || du === 'km' ? (d(m) >= 100 ? fmtN(d(m)) : (Math.round(d(m) * 10) / 10).toString()) : fmtN(d(m)));

  const now = Date.now();
  const week = startOfWeek(now);
  const dt = new Date(now);
  const month = new Date(dt.getFullYear(), dt.getMonth(), 1).getTime();
  const year = new Date(dt.getFullYear(), 0, 1).getTime();
  const distSince = (t: number) => list.filter((a) => a.ts >= t).reduce((s, a) => s + (a.distanceM ?? 0), 0);
  const total = distSince(0);
  const time = list.reduce((s, a) => s + a.durationS, 0);
  const kcals = list.map((a) => kcalOf(a, bodyKg));
  const kcal = kcals.reduce((s, c) => s + (c?.kcal ?? 0), 0);
  const kcalEst = kcals.some((c) => c?.estimated);

  // Distance per week (last 16) and the running total over all time.
  const weekly = Array.from({ length: 16 }, (_, i) => {
    const start = addDays(week, -(15 - i) * 7);
    const end = addDays(start, 7);
    return { x: start, y: Math.round(d(list.filter((a) => a.ts >= start && a.ts < end).reduce((s, a) => s + (a.distanceM ?? 0), 0)) * 10) / 10 };
  });
  let run = 0;
  const cumulative = list.filter((a) => a.distanceM).map((a) => ({ x: a.ts, y: Math.round(d((run += a.distanceM!)) * 10) / 10 }));

  const k = f === 'all' ? undefined : kindInfo(f);
  const effortPts =
    k && k.measure !== 'none'
      ? list
          .filter((a) => a.distanceM && a.durationS)
          .map((a) => ({ x: a.ts, y: k.measure === 'speed' ? Math.round(speedOf(a, unit)! * 10) / 10 : Math.round(paceOf(a, unit)!) }))
      : [];
  const hrPts = list.filter((a) => a.hr).map((a) => ({ x: a.ts, y: a.hr! }));
  const bests = k ? bestsOf(list, k.id) : undefined;
  const graphs: { id: Graph; label: string }[] = [
    { id: 'week', label: t('Weekly') },
    { id: 'total', label: t('Total') },
    ...(k && k.measure !== 'none' && effortPts.length > 1 ? [{ id: 'pace' as Graph, label: k.measure === 'speed' ? t('Speed') : t('Pace') }] : []),
    ...(hrPts.length > 1 ? [{ id: 'hr' as Graph, label: t('Heart rate') }] : []),
  ];
  const g: Graph = graphs.some((x) => x.id === graph) ? graph : 'week';

  return (
    <>
      <button className="btn primary big" onClick={() => setAdding(true)}>
        <Icon name="plus" size={20} /> {t('Log cardio')}
      </button>

      {all.length === 0 ? (
        <div className="empty card">{t('Runs, rides, swims, hikes: log them here and see your distance by week, your all-time total, pace trends and bests.')}</div>
      ) : (
        <>
          {used.length > 1 && (
            <div className="chips center">
              <button className={`chip ${f === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>
                {t('All')}
              </button>
              {used.map((x) => (
                <button key={x.id} className={`chip ${f === x.id ? 'on' : ''}`} onClick={() => setFilter(x.id)}>
                  {x.name}
                </button>
              ))}
            </div>
          )}

          <div className="tiles">
            <div className="tile">
              <small>{t('This week')}</small>
              <b>
                {fmtD(distSince(week))} <i>{du}</i>
              </b>
            </div>
            <div className="tile">
              <small>{t('This month')}</small>
              <b>
                {fmtD(distSince(month))} <i>{du}</i>
              </b>
            </div>
            <div className="tile">
              <small>{t('This year')}</small>
              <b>
                {fmtD(distSince(year))} <i>{du}</i>
              </b>
            </div>
            <div className="tile">
              <small>{t('All time')}</small>
              <b>
                {fmtD(total)} <i>{du}</i>
              </b>
            </div>
          </div>
          <p className="act-sum">
            {list.length === 1 ? t('{n} session', { n: 1 }) : t('{n} sessions', { n: list.length })} · {fmtHoursMin(time)}
            {kcal ? ` · ${kcalEst ? '≈' : ''}${fmtN(kcal)} kcal` : ''}
          </p>

          <div className="chips center">
            {graphs.map((g) => (
              <button key={g.id} className={`chip ${graph === g.id ? 'on' : ''}`} onClick={() => setGraph(g.id)}>
                {g.label}
              </button>
            ))}
          </div>
          {g === 'week' && <Chart title={t('Distance per week')} kind="bar" unitLabel={du} points={weekly} format={(y) => String(y)} />}
          {g === 'total' && <Chart title={t('Total distance')} unitLabel={du} color="var(--cyan)" points={cumulative} format={(y) => fmtN(y)} />}
          {g === 'pace' && k && (
            <Chart
              title={k.measure === 'speed' ? t('Average speed') : t('Average pace (lower is faster)')}
              unitLabel={paceLabel(k.id, unit)}
              points={effortPts}
              format={(y) => (k.measure === 'speed' ? String(y) : fmtDuration(y))}
            />
          )}
          {g === 'hr' && <Chart title={t('Average heart rate')} unitLabel="bpm" color="var(--cyan)" points={hrPts} format={(y) => String(y)} />}

          {k && bests && (bests.longest || bests.fastest) && (
            <>
              <div className="section-head">
                <span className="label">{t('Bests')}</span>
              </div>
              <div className="tiles two">
                <Best label={t('Longest')} a={bests.longest} value={(a) => fmtDist(a.distanceM!, a.kind, unit)} onOpen={setEditId} />
                <Best label={k.measure === 'speed' ? t('Fastest') : t('Fastest pace')} a={bests.fastest} value={(a) => fmtEffort(a, unit)} onOpen={setEditId} />
                <Best label={t('Longest time')} a={bests.longestTime} value={(a) => fmtDuration(a.durationS)} onOpen={setEditId} />
                {k.elev && <Best label={t('Most climbing')} a={bests.mostElev} value={(a) => `${fmtN(toElev(a.elevM!, unit))} ${elevUnit(unit)}`} onOpen={setEditId} />}
              </div>
            </>
          )}

          <div className="section-head">
            <span className="label">{t('Recent')}</span>
          </div>
          {[...list].reverse().slice(0, showAll ? 200 : 5).map((a) => (
            <ActivityRow key={a.id} a={a} unit={unit} onOpen={() => setEditId(a.id!)} />
          ))}
          {list.length > 5 && (
            <button className="btn link" onClick={() => setShowAll(!showAll)}>
              {showAll ? t('Show less') : t('Show all {n}', { n: list.length })}
            </button>
          )}
        </>
      )}

      {adding && <ActivitySheet onClose={() => setAdding(false)} />}
      {editId != null && <ActivitySheet id={editId} onClose={() => setEditId(null)} />}
    </>
  );
}

function Best({ label, a, value, onOpen }: { label: string; a?: Activity; value: (a: Activity) => string; onOpen: (id: number) => void }) {
  if (!a) return null;
  return (
    <button className="tile best-tile" onClick={() => onOpen(a.id!)}>
      <small>
        <Icon name="trophy" size={12} /> {label}
      </small>
      <b>{value(a)}</b>
      <small className="muted">{fmtDate(a.ts)}</small>
    </button>
  );
}

/** One activity in a list (Progress → Cardio, History). Tap to edit. */
export function ActivityRow({ a, unit, onOpen }: { a: Activity; unit: Unit; onOpen: () => void }) {
  const k = kindInfo(a.kind);
  const parts = [fmtDate(a.ts), fmtDuration(a.durationS), fmtEffort(a, unit), a.hr ? `${a.hr} bpm` : ''].filter(Boolean);
  return (
    <button className="card list-row act-row-card" onClick={onOpen}>
      <span className="act-ico">
        <Icon name="run" size={18} />
      </span>
      <div className="grow">
        <b className="ellipsis">
          {k.name}
          {a.distanceM ? ` · ${fmtDist(a.distanceM, a.kind, unit)}` : ''}
        </b>
        <small className="muted ellipsis">{parts.join(' · ')}</small>
      </div>
      <Icon name="chevron" size={16} className="dim" />
    </button>
  );
}

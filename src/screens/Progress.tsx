import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useLocal } from '../store';
import { t } from '../i18n';
import { DAY, bestOf, fmtDateLong, fmtLoad, fmtLoadU, fmtN, fmtW, prTimeline, stallInfo, toDisplay, toSessions, workoutStarts } from '../calc';
import { E1RM_MAX_RELIABLE_REPS, STALL_MIN_DAYS, STALL_SESSIONS } from '../science';
import type { Session, SetEntry, Unit } from '../types';
import { Chart, Sparkline } from '../components/Chart';
import { StallSheet } from '../components/StallSheet';
import { Icon } from '../components/Icon';
import { ExerciseSheet } from '../components/ExerciseSheet';
import { BodyWeightCard } from '../components/BodyWeight';
import { FATIGUE, capacity, fatigueProfile, priorLoss, repsAt } from '../fatigue';

type Range = '1M' | '3M' | '6M' | '1Y' | 'All';
const RANGES: Range[] = ['1M', '3M', '6M', '1Y', 'All'];
const RANGE_DAYS: Record<Range, number> = { '1M': 30, '3M': 91, '6M': 182, '1Y': 365, All: Infinity };

export function ProgressScreen() {
  const [selected, setSelected] = useLocal<number | null>('progress.ex', null);
  if (selected != null) return <Detail exId={selected} onBack={() => setSelected(null)} />;
  return (
    <div className="screen">
      <Overview onPick={setSelected} />
    </div>
  );
}

function Overview({ onPick }: { onPick: (id: number) => void }) {
  const [unit] = useLocal<Unit>('unit', 'lb');
  const [q, setQ] = useLocal('progress.q', '');
  const rows =
    useLiveQuery(async () => {
      const [exs, sets] = await Promise.all([db.exercises.toArray(), db.sets.toArray()]);
      const starts = await workoutStarts();
      const by = new Map<number, SetEntry[]>();
      for (const s of sets) {
        const arr = by.get(s.exerciseId);
        if (arr) arr.push(s);
        else by.set(s.exerciseId, [s]);
      }
      return exs
        .filter((e) => by.has(e.id!))
        .map((e) => {
          const list = by.get(e.id!)!;
          const sessions = toSessions(list, starts);
          const last = sessions[sessions.length - 1];
          const cutoff = (last?.date ?? 0) - 30 * DAY;
          const before = sessions.filter((s) => s.date <= cutoff);
          const base = before.length ? Math.max(...before.map((s) => s.e1rm)) : sessions[0]?.e1rm;
          const delta = last && base ? ((last.e1rm - base) / base) * 100 : 0;
          return { ex: e, sessions, last, delta, best: bestOf(list), stall: stallInfo(sessions) };
        })
        .filter((r) => r.last)
        .sort((a, b) => b.last.date - a.last.date);
    }, []) ?? [];

  const filtered = rows.filter((r) => r.ex.name.toLowerCase().includes(q.trim().toLowerCase()) || t(r.ex.name).toLowerCase().includes(q.trim().toLowerCase()));
  const stalled = rows.filter((r) => r.stall.stalled).length;

  return (
    <>
      <BodyWeightCard unit={unit} />
      {rows.length > 0 && (
        <div className="tiles two">
          <div className="tile">
            <small>{t('Exercises tracked')}</small>
            <b>{rows.length}</b>
          </div>
          <div className={`tile ${stalled ? 'warn' : ''}`}>
            <small title={t('{n}+ sessions and {w}+ weeks without a new best', { n: STALL_SESSIONS, w: STALL_MIN_DAYS / 7 })}>
              {t('Stalled lifts')}
            </small>
            <b>{stalled}</b>
          </div>
        </div>
      )}
      <div className="search-box">
        <Icon name="search" size={18} />
        <input placeholder={t('Search exercises…')} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {rows.length === 0 && <div className="empty card">{t('Log a workout and every exercise gets its own strength and volume graphs here.')}</div>}
      {filtered.map((r) => (
        <button key={r.ex.id} className="card list-row" onClick={() => onPick(r.ex.id!)}>
          <div className="grow">
            <b className="ellipsis">{t(r.ex.name)}</b>
            <small className="muted ellipsis">
              e1RM {fmtW(r.last.e1rm, unit)} {unit} · {r.sessions.length === 1 ? t('{n} session', { n: 1 }) : t('{n} sessions', { n: r.sessions.length })}
            </small>
          </div>
          {r.stall.stalled ? <span className="badge warn">{t('Stalled')}</span> : <Sparkline values={r.sessions.slice(-12).map((s) => s.e1rm)} />}
          <span className={`delta ${r.delta > 0.05 ? 'up' : r.delta < -0.05 ? 'down' : ''}`}>
            {r.delta > 0 ? '+' : ''}
            {r.delta.toFixed(1)}%
          </span>
        </button>
      ))}
    </>
  );
}

function Detail({ exId, onBack }: { exId: number; onBack: () => void }) {
  const [unit] = useLocal<Unit>('unit', 'lb');
  const [range, setRange] = useLocal<Range>('progress.range', '3M');
  const [stallOpen, setStallOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const ex = useLiveQuery(() => db.exercises.get(exId), [exId]);
  const sets = useLiveQuery(() => db.sets.where('exerciseId').equals(exId).toArray(), [exId]) ?? [];
  const starts = useLiveQuery(workoutStarts, []);

  const all = toSessions(sets, starts);
  const cutoff = RANGE_DAYS[range] === Infinity ? 0 : Date.now() - RANGE_DAYS[range] * DAY;
  const s: Session[] = all.filter((x) => x.date >= cutoff);
  const best = bestOf(sets);
  const totalVolume = all.reduce((a, x) => a + x.volume, 0);
  const prs = prTimeline(sets);
  const stall = stallInfo(all);
  const highReps = s.some((x) => x.topReps > E1RM_MAX_RELIABLE_REPS);
  const w = (kg: number) => Math.round(toDisplay(kg, unit) * 10) / 10;

  return (
    <div className="screen">
      <div className="sub-head">
        <button className="btn ghost" onClick={onBack}>
          <Icon name="back" size={18} /> {t('All')}
        </button>
        <h2 className="ellipsis grow">{ex ? t(ex.name) : ''}</h2>
        <button className="icon-btn" aria-label={t('Edit exercise')} onClick={() => setEditing(true)}>
          <Icon name="edit" size={18} />
        </button>
      </div>
      {editing && <ExerciseSheet id={exId} onClose={() => setEditing(false)} />}

      {stall.stalled && (
        <button className="card stall-banner" onClick={() => setStallOpen(true)}>
          <Icon name="alert" size={20} />
          <div className="grow">
            <b>{t('Stalled for {n} sessions', { n: stall.since })}</b>
            <small>{t('Tap for what to try next')}</small>
          </div>
          <Icon name="chevron" size={16} />
        </button>
      )}

      <div className="tiles">
        <div className="tile">
          <small>{t('Best e1RM')}</small>
          <b>
            {fmtW(best.e1rm, unit)} <i>{unit}</i>
          </b>
        </div>
        <div className="tile">
          <small>{t('Heaviest')}</small>
          <b>
            {ex?.load === 'bodyweight' ? fmtLoad({ weight: best.added, bw: 0 }, unit) : fmtW(best.weight, unit)} <i>{unit}</i>
          </b>
        </div>
        <div className="tile">
          <small>{t('Sessions')}</small>
          <b>{all.length}</b>
        </div>
        <div className="tile">
          <small>{t('Total volume')}</small>
          <b>
            {fmtN(toDisplay(totalVolume, unit))} <i>{unit}</i>
          </b>
        </div>
      </div>

      <div className="chips center">
        {RANGES.map((r) => (
          <button key={r} className={`chip ${range === r ? 'on' : ''}`} onClick={() => setRange(r)}>
            {t(r)}
          </button>
        ))}
      </div>

      <div className="section-head">
        <span className="label">{t('Strength')}</span>
      </div>
      <Chart title={t('Estimated 1RM')} unitLabel={unit} points={s.map((x) => ({ x: x.date, y: w(x.e1rm) }))} format={(y) => String(y)} />
      {highReps && <p className="fine">{t('Some sets here are over {n} reps, where 1RM estimates get less accurate.', { n: E1RM_MAX_RELIABLE_REPS })}</p>}
      <Chart title={t('Top set weight')} unitLabel={unit} color="var(--cyan)" points={s.map((x) => ({ x: x.date, y: w(x.topWeight) }))} format={(y) => String(y)} />

      <div className="section-head">
        <span className="label">{t('Volume')}</span>
      </div>
      <Chart title={t('Session volume')} unitLabel={unit} kind="bar" points={s.map((x) => ({ x: x.date, y: w(x.volume) }))} format={(y) => fmtN(y)} />
      <Chart title={t('Total reps')} kind="bar" color="var(--cyan)" points={s.map((x) => ({ x: x.date, y: x.reps }))} format={(y) => String(y)} />

      <FatigueCard sets={sets} unit={unit} topKg={best.weight} />

      <div className="section-head">
        <span className="label">{t('Personal records')}</span>
      </div>
      <section className="card list">
        {prs.length === 0 && <div className="empty">{t('No records broken yet. Keep pushing.')}</div>}
        {prs.slice(0, 15).map((p, i) => (
          <div key={i} className="pr-row">
            <span className="pr-kind">
              <Icon name="trophy" size={14} /> {t(p.kind)}
            </span>
            <b>
              {fmtLoadU(p, unit)} × {p.reps}
            </b>
            <small className="muted">{fmtDateLong(p.ts)}</small>
          </div>
        ))}
      </section>

      {stallOpen && <StallSheet exId={exId} onClose={() => setStallOpen(false)} />}
    </div>
  );
}

/** How much one hard set takes out of you on this exercise, learned from your sets. */
function FatigueCard({ sets, unit, topKg }: { sets: SetEntry[]; unit: Unit; topKg: number }) {
  const p = fatigueProfile(sets);
  const lossAt = (rest: number) => p.scale * priorLoss(rest);
  // In reps, at a typical working weight (~your 8-rep weight).
  const w = topKg > 0 ? topKg : 100;
  const cap = capacity(w, 8);
  const repsLost = (rest: number) => 8 - repsAt(cap * (1 - lossAt(rest)), w);
  return (
    <>
      <div className="section-head">
        <span className="label">{t('Fatigue between sets')}</span>
      </div>
      <section className="card fatigue-card">
        {p.status === 'learning' ? (
          <p className="muted sm">
            {t('Still learning. It needs {n} back-to-back sets with normal rest across {s} sessions (has {e} from {c}). Log sets as you do them so rest times are real. Adding RIR (tap the chip on a set) makes it much more accurate.', {
              n: FATIGUE.minExamples,
              s: FATIGUE.minSessions,
              e: p.examples,
              c: p.sessions,
            })}
          </p>
        ) : (
          <>
            <div className="fatigue-rows">
              {[60, 120, 180].map((r) => (
                <div key={r} className="fatigue-row">
                  <span className="muted">{t('{n} min rest', { n: r / 60 })}</span>
                  <b>−{(lossAt(r) * 100).toFixed(1)}%</b>
                  <small className="muted">{t('≈ {n} reps per set', { n: repsLost(r).toFixed(1) })}</small>
                </div>
              ))}
            </div>
            <p className="muted sm">
              {p.scale > 1.15
                ? t('You tire {n}% faster than the research average on this lift.', { n: Math.round((p.scale - 1) * 100) })
                : p.scale < 0.87
                  ? t('You tire {n}% slower than the research average on this lift.', { n: Math.round((1 - p.scale) * 100) })
                  : t('You tire about the same as the research average on this lift.')}{' '}
              {t('Based on {n} set pairs from {s} sessions.', { n: p.examples, s: p.sessions })}
            </p>
            {p.status === 'ready' ? (
              <p className="muted sm">
                {Math.round(p.p80 ?? 1) > 1
                  ? t('Checked against your own history: 80% of predictions landed within ±{n} reps.', { n: Math.max(1, Math.round(p.p80 ?? 1)) })
                  : t('Checked against your own history: 80% of predictions landed within ±{n} rep.', { n: Math.max(1, Math.round(p.p80 ?? 1)) })}
              </p>
            ) : (
              <p className="muted sm">{t('Your sets vary too much to predict reliably yet ({n} reps off in 80% of checks), so workout predictions stay hidden.', { n: p.p80?.toFixed(1) ?? '' })}</p>
            )}
            {p.targetStyle && <p className="muted sm">{t('You usually stop at the same rep target, so this reflects how you train, not how tired going all-out would make you. Logging RIR fixes that.')}</p>}
          </>
        )}
      </section>
    </>
  );
}

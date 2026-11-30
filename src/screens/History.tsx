import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, deleteWorkout } from '../db';
import { useLocal } from '../store';
import { t } from '../i18n';
import { addDays, fmtDateLong, fmtLoad, fmtN, fmtW, isStrengthSet, isWorking, startOfDay, startOfWeek, toDisplay } from '../calc';
import type { Activity, Unit, Workout } from '../types';
import { Chart } from '../components/Chart';
import { Heatmap } from '../components/Heatmap';
import { Icon } from '../components/Icon';
import { ExerciseSheet } from '../components/ExerciseSheet';
import { ActivitySheet } from '../components/ActivitySheet';
import { ActivityRow } from '../components/CardioProgress';

export function HistoryScreen() {
  const [unit] = useLocal<Unit>('unit', 'lb');
  const [open, setOpen] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [actId, setActId] = useState<number | null>(null);
  const data = useLiveQuery(async () => {
    const [workouts, sets, exs, activities] = await Promise.all([
      db.workouts.orderBy('startedAt').reverse().filter((w) => !!w.endedAt).toArray(),
      db.sets.toArray(),
      db.exercises.toArray(),
      db.activities.orderBy('ts').reverse().toArray(),
    ]);
    return { workouts, sets, activities, names: new Map(exs.map((e) => [e.id!, e.name])) };
  }, []);

  if (!data) return <div className="screen" />;
  const { workouts, sets, activities, names } = data;
  // Workouts and cardio in one timeline, newest first.
  type Item = { ts: number; w?: Workout; a?: Activity };
  const items: Item[] = [...workouts.map((w) => ({ ts: w.startedAt, w })), ...activities.map((a) => ({ ts: a.ts, a }))].sort((x, y) => y.ts - x.ts);

  const volBy = new Map<number, number>();
  for (const s of sets) if (isWorking(s)) volBy.set(s.workoutId, (volBy.get(s.workoutId) ?? 0) + s.weight * s.reps);

  const days = new Map<number, { volume: number; workouts: number }>();
  for (const w of workouts) {
    const d = startOfDay(w.startedAt);
    const cur = days.get(d) ?? { volume: 0, workouts: 0 };
    cur.volume += toDisplay(volBy.get(w.id!) ?? 0, unit);
    cur.workouts += 1;
    days.set(d, cur);
  }
  for (const a of activities) {
    const d = startOfDay(a.ts);
    const cur = days.get(d) ?? { volume: 0, workouts: 0 };
    cur.workouts += 1;
    days.set(d, cur);
  }

  const thisWeek = startOfWeek(Date.now());
  const weekly = Array.from({ length: 12 }, (_, i) => {
    const start = addDays(thisWeek, -(11 - i) * 7);
    const end = addDays(start, 7);
    const ws = workouts.filter((w) => w.startedAt >= start && w.startedAt < end);
    const cardio = activities.filter((a) => a.ts >= start && a.ts < end).length;
    return { x: start, y: Math.round(toDisplay(ws.reduce((a, w) => a + (volBy.get(w.id!) ?? 0), 0), unit)), n: ws.length + cardio };
  });
  const now = weekly[weekly.length - 1];

  // Streak: consecutive weeks (ending this or last week) with at least one workout.
  let streak = 0;
  for (let i = weekly.length - 1; i >= 0; i--) {
    if (weekly[i].n > 0) streak++;
    else if (i === weekly.length - 1) continue;
    else break;
  }

  return (
    <div className="screen">
      <div className="tiles three">
        <div className="tile">
          <small>{t('This week')}</small>
          <b>{now.n}</b>
        </div>
        <div className="tile">
          <small>{t('Volume')}</small>
          <b>
            {fmtN(now.y)} <i>{unit}</i>
          </b>
        </div>
        <div className="tile">
          <small>{t('Week streak')}</small>
          <b>{streak}</b>
        </div>
      </div>

      <section className="card">
        <Heatmap days={days} unit={unit} />
      </section>

      <Chart title={t('Weekly volume')} kind="bar" unitLabel={unit} points={weekly.map((w) => ({ x: w.x, y: w.y }))} format={(y) => fmtN(y)} />

      <div className="section-head">
        <span className="label">{t('Sessions')}</span>
      </div>
      {items.length === 0 && <div className="empty card">{t('Finished workouts and cardio show up here.')}</div>}
      {items.map((it) => {
        if (it.a) {
          const a = it.a;
          return <ActivityRow key={`a${a.id}`} a={a} unit={unit} onOpen={() => setActId(a.id!)} />;
        }
        const w = it.w!;
        const ws = sets.filter((s) => s.workoutId === w.id).sort((a, b) => a.ts - b.ts);
        const prCount = ws.filter((s) => s.prs?.length).length;
        const mins = Math.max(1, Math.round(((w.endedAt ?? w.startedAt) - w.startedAt) / 60000));
        const isOpen = open === w.id;
        return (
          <section key={w.id} className={`card hist ${isOpen ? 'open' : ''}`}>
            <button className="plain" onClick={() => setOpen(isOpen ? null : w.id!)}>
              <div className="row-between">
                <b className="ellipsis">{t(w.name)}</b>
                <span className="row-gap">
                  {prCount > 0 && (
                    <span className="pr-chip">
                      <Icon name="trophy" size={12} /> {prCount}
                    </span>
                  )}
                  <Icon name="down" size={16} className="chev dim" />
                </span>
              </div>
              <small className="muted">
                {fmtDateLong(w.startedAt)} · {t('{n} min', { n: mins })} · {t('{n} sets', { n: ws.filter(isStrengthSet).length })} · {fmtN(toDisplay(volBy.get(w.id!) ?? 0, unit))} {unit}
              </small>
            </button>
            {isOpen && (
              <div className="hist-detail">
                {w.exerciseIds.map((id) => {
                  const xs = ws.filter((s) => s.exerciseId === id);
                  if (!xs.length) return null;
                  return (
                    <div key={id} className="hx">
                      <button className="hx-name" onClick={() => setEditId(id)}>
                        <b>{t(names.get(id) ?? '')}</b>
                        <Icon name="edit" size={13} className="dim" />
                      </button>
                      <div className="hx-sets">
                        {xs.map((s) => (
                          <span key={s.id} className={`hx-set ${s.type} ${s.prs?.length ? 'pr' : ''} ${s.parent != null ? 'follow' : ''}`}>
                            {s.type === 'warmup' ? `${t('W')} ` : ''}
                            {s.parent != null ? (s.type === 'drop' ? `↘ ${fmtLoad(s, unit)}×${s.reps}` : `+${s.reps}`) : `${fmtLoad(s, unit)}×${s.reps}`}
                            {s.parent == null && (s.type === 'drop' || s.type === 'myo') ? <small> {s.type === 'drop' ? t('drop') : t('myo')}</small> : null}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <button
                  className="btn link danger"
                  onClick={() => {
                    if (confirm(t('Delete this workout permanently?'))) deleteWorkout(w.id!);
                  }}
                >
                  {t('Delete workout')}
                </button>
              </div>
            )}
          </section>
        );
      })}
      {editId != null && <ExerciseSheet id={editId} onClose={() => setEditId(null)} />}
      {actId != null && <ActivitySheet id={actId} onClose={() => setActId(null)} />}
    </div>
  );
}

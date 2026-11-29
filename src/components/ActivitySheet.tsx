import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, latestBodyWeight } from '../db';
import { showPR, useLocal } from '../store';
import { KINDS, cardioPRs, distUnit, elevUnit, fmtDist, fmtEffort, fromDist, fromElev, kcalOf, kindInfo, toDist, toElev } from '../cardio';
import type { Activity, ActivityKind, Unit } from '../types';
import { Sheet } from './Sheet';

const pad = (n: number) => String(n).padStart(2, '0');
const toLocalInput = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const num = (v: string) => (v.trim() === '' ? undefined : Number(v));
const round = (v: number, d = 2) => String(Math.round(v * 10 ** d) / 10 ** d);

/** Log a cardio session by hand, or edit / delete one (pass `id`). */
export function ActivitySheet({ id, onClose }: { id?: number; onClose: () => void }) {
  const [unit] = useLocal<Unit>('unit', 'lb');
  const [lastKind, setLastKind] = useLocal<ActivityKind>('cardio.kind', 'run');
  const existing = useLiveQuery(() => (id != null ? db.activities.get(id) : undefined), [id]);
  const bodyKg = useLiveQuery(latestBodyWeight, []);
  if (id != null && !existing) return null;
  return <Form key={existing?.id ?? 'new'} a={existing} unit={unit} bodyKg={bodyKg} defKind={lastKind} onSaved={(k) => setLastKind(k)} onClose={onClose} />;
}

function Form({ a, unit, bodyKg, defKind, onSaved, onClose }: { a?: Activity; unit: Unit; bodyKg?: number; defKind: ActivityKind; onSaved: (k: ActivityKind) => void; onClose: () => void }) {
  const [kind, setKind] = useState<ActivityKind>(a?.kind ?? defKind);
  const [when, setWhen] = useState(toLocalInput(a?.ts ?? Date.now() - 30 * 60000));
  const d0 = a?.durationS ?? 0;
  const [h, setH] = useState(a ? String(Math.floor(d0 / 3600) || '') : '');
  const [m, setM] = useState(a ? String(Math.floor((d0 % 3600) / 60) || '') : '');
  const [s, setS] = useState(a ? String(d0 % 60 || '') : '');
  const [dist, setDist] = useState(a?.distanceM ? round(toDist(a.distanceM, a.kind, unit)) : '');
  const [elev, setElev] = useState(a?.elevM ? String(Math.round(toElev(a.elevM, unit))) : '');
  const [hr, setHr] = useState(a?.hr ? String(a.hr) : '');
  const [kcal, setKcal] = useState(a?.kcal ? String(a.kcal) : '');
  const [note, setNote] = useState(a?.note ?? '');

  const k = kindInfo(kind);
  const durationS = (num(h) ?? 0) * 3600 + (num(m) ?? 0) * 60 + (num(s) ?? 0);
  const distV = num(dist);
  const draft: Activity = {
    ...(a?.id != null ? { id: a.id } : {}),
    kind,
    ts: new Date(when).getTime() || Date.now(),
    durationS: Math.round(durationS),
    distanceM: distV && distV > 0 ? fromDist(distV, kind, unit) : undefined,
    elevM: k.elev && num(elev) ? fromElev(num(elev)!, unit) : undefined,
    hr: num(hr) && num(hr)! > 0 ? Math.round(num(hr)!) : undefined,
    kcal: num(kcal) && num(kcal)! > 0 ? Math.round(num(kcal)!) : undefined,
    note: note.trim() || undefined,
  };
  const bad = [h, m, s, dist, elev, hr, kcal].some((v) => v.trim() !== '' && !(Number(v) >= 0));
  const ok = durationS > 0 && !bad;
  const effort = fmtEffort(draft, unit);
  const cal = kcalOf(draft, bodyKg);

  // Changing kind keeps the distance you typed in the units you typed it (mi ↔ yd for swims).
  const pickKind = (nk: ActivityKind) => {
    if (distV && distUnit(nk, unit) !== distUnit(kind, unit)) setDist(round(toDist(fromDist(distV, kind, unit), nk, unit)));
    setKind(nk);
  };

  const save = async () => {
    if (!ok) return;
    const prior = await db.activities.toArray();
    const prs = a ? [] : cardioPRs(prior, draft);
    if (a?.id != null) await db.activities.put(draft);
    else await db.activities.add(draft);
    onSaved(kind);
    onClose();
    if (prs.length) showPR({ exercise: k.name, kinds: prs, detail: [draft.distanceM ? fmtDist(draft.distanceM, kind, unit) : '', fmtEffort(draft, unit)].filter(Boolean).join(' · ') });
  };

  const remove = async () => {
    if (a?.id == null || !confirm('Delete this activity permanently?')) return;
    await db.activities.delete(a.id);
    onClose();
  };

  return (
    <Sheet title={a ? `Edit ${k.name.toLowerCase()}` : 'Log cardio'} onClose={onClose}>
      <div className="act-form">
        <div className="chips wrap">
          {KINDS.map((x) => (
            <button key={x.id} className={`chip ${kind === x.id ? 'on' : ''}`} onClick={() => pickKind(x.id)}>
              {x.name}
            </button>
          ))}
        </div>

        <label className="act-row">
          <span className="label">Started</span>
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </label>

        <div>
          <span className="label">Time</span>
          <div className="act-grid three">
            <label className="field">
              <input inputMode="numeric" placeholder="0" value={h} onChange={(e) => setH(e.target.value)} aria-label="Hours" />
              <small>hr</small>
            </label>
            <label className="field">
              <input inputMode="numeric" placeholder="0" value={m} onChange={(e) => setM(e.target.value)} aria-label="Minutes" />
              <small>min</small>
            </label>
            <label className="field">
              <input inputMode="numeric" placeholder="0" value={s} onChange={(e) => setS(e.target.value)} aria-label="Seconds" />
              <small>sec</small>
            </label>
          </div>
        </div>

        <div className={`act-grid ${k.elev ? 'two' : 'one'}`}>
          <label className="field">
            <input inputMode="decimal" placeholder={k.measure === 'none' ? 'optional' : '0'} value={dist} onChange={(e) => setDist(e.target.value)} aria-label="Distance" />
            <small>Distance ({distUnit(kind, unit)})</small>
          </label>
          {k.elev && (
            <label className="field">
              <input inputMode="numeric" placeholder="optional" value={elev} onChange={(e) => setElev(e.target.value)} aria-label="Elevation gain" />
              <small>Climb ({elevUnit(unit)})</small>
            </label>
          )}
        </div>

        <div className="act-grid two">
          <label className="field">
            <input inputMode="numeric" placeholder="optional" value={hr} onChange={(e) => setHr(e.target.value)} aria-label="Average heart rate" />
            <small>Avg heart rate (bpm)</small>
          </label>
          <label className="field">
            <input inputMode="numeric" placeholder={cal?.estimated ? `≈ ${cal.kcal}` : 'optional'} value={kcal} onChange={(e) => setKcal(e.target.value)} aria-label="Calories" />
            <small>Calories</small>
          </label>
        </div>

        <input placeholder="Notes (route, how it felt…)" value={note} onChange={(e) => setNote(e.target.value)} />

        {(effort || cal) && (
          <div className="act-summary">
            {effort && (
              <span>
                <small>{k.measure === 'speed' ? 'Avg speed' : 'Avg pace'}</small>
                <b>{effort}</b>
              </span>
            )}
            {cal && (
              <span>
                <small>Calories</small>
                <b>
                  {cal.estimated ? '≈ ' : ''}
                  {cal.kcal}
                </b>
              </span>
            )}
          </div>
        )}
        {!bodyKg && !kcal && <p className="fine">Log your body weight in Progress and calories are estimated for you.</p>}

        <button className="btn primary big" disabled={!ok} onClick={save}>
          {a ? 'Save changes' : 'Save activity'}
        </button>
        {a && (
          <button className="btn link danger" onClick={remove}>
            Delete activity
          </button>
        )}
      </div>
    </Sheet>
  );
}

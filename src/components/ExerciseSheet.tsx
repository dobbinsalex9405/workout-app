import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, deleteExercise, setExerciseLoad } from '../db';
import { GROUPS, GROUP_DEFAULT } from '../seed';
import type { Exercise } from '../types';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { MuscleEditor, type MuscleSplit } from './MuscleEditor';
import { PlanToggles } from './PlanToggles';
import { t , tGroup } from '../i18n';

/**
 * Create an exercise (no id) or edit one (id). Edits save as you go and apply everywhere
 * the exercise is used, because plans and workouts only hold its id.
 */
export function ExerciseSheet({ id, initialName = '', initialGroup, onClose, onCreated }: { id?: number; initialName?: string; initialGroup?: string | null; onClose: () => void; onCreated?: (id: number) => void }) {
  return id != null ? <EditExercise id={id} onClose={onClose} /> : <CreateExercise initialName={initialName} initialGroup={initialGroup ?? null} onClose={onClose} onCreated={onCreated} />;
}

function GroupChips({ value, onChange }: { value: string; onChange: (g: string) => void }) {
  return (
    <div className="chips wrap">
      {GROUPS.map((g) => (
        <button key={g} className={`chip ${value === g ? 'on' : ''}`} onClick={() => onChange(g)}>
          {tGroup(g)}
        </button>
      ))}
    </div>
  );
}

/** Resistance (you log the weight) or body weight (your body weight + optional added weight). */
function LoadChips({ bodyweight, onChange }: { bodyweight: boolean; onChange: (bw: boolean) => void }) {
  return (
    <>
      <div className="chips">
        <button className={`chip ${!bodyweight ? 'on' : ''}`} onClick={() => onChange(false)}>
          {t('Resistance')}
        </button>
        <button className={`chip ${bodyweight ? 'on' : ''}`} onClick={() => onChange(true)}>
          {t('Body weight')}
        </button>
      </div>
      <p className="fine">{bodyweight ? t('Logs your body weight, plus any weight you add (or minus assistance).') : t('You log the weight on the bar, dumbbells or machine.')}</p>
    </>
  );
}

function CreateExercise({ initialName, initialGroup, onClose, onCreated }: { initialName: string; initialGroup: string | null; onClose: () => void; onCreated?: (id: number) => void }) {
  const [name, setName] = useState(initialName);
  const [group, setGroup] = useState(initialGroup ?? '');
  const [split, setSplit] = useState<MuscleSplit>({ primary: initialGroup ? [...(GROUP_DEFAULT[initialGroup] ?? [])] : [], secondary: [] });
  const [mine, setMine] = useState(true);
  const [bodyweight, setBodyweight] = useState(false);
  const [busy, setBusy] = useState(false);

  // Picking a group pre-fills its usual muscles, but only while you haven't chosen any yourself.
  const pickGroup = (g: string) => {
    setGroup(g);
    if (!split.primary.length && !split.secondary.length) setSplit({ primary: [...(GROUP_DEFAULT[g] ?? [])], secondary: [] });
  };

  const trimmed = name.trim();
  const problem = !trimmed ? t('Give it a name.') : !split.primary.length ? t('Pick at least one primary muscle.') : null;

  const create = async () => {
    if (problem || busy) return;
    setBusy(true);
    const dupe = await db.exercises.filter((e) => e.name.toLowerCase() === trimmed.toLowerCase()).first();
    if (dupe) {
      setBusy(false);
      alert(t('"{name}" already exists. Find it in the Library.', { name: t(dupe.name) }));
      return;
    }
    const newId = await db.exercises.add({ name: trimmed, group: group || 'Arms', primary: split.primary, secondary: split.secondary, custom: true, mine, ...(bodyweight ? { load: 'bodyweight' as const } : {}) });
    onCreated?.(newId);
    onClose();
  };

  return (
    <Sheet title={t('New exercise')} onClose={onClose}>
      <label className="form-label">{t('Name')}</label>
      <input value={name} placeholder={t('e.g. Landmine Press')} onChange={(e) => setName(e.target.value)} autoFocus={!initialName} />

      <label className="form-label">
        {t('Group')} <small className="muted">{t('for filtering')}</small>
      </label>
      <GroupChips value={group} onChange={pickGroup} />

      <label className="form-label">{t('Type')}</label>
      <LoadChips bodyweight={bodyweight} onChange={setBodyweight} />

      <label className="form-label">{t('Muscles worked')}</label>
      <MuscleEditor value={split} onChange={setSplit} />

      <button className={`toggle-row ${mine ? 'on' : ''}`} onClick={() => setMine(!mine)}>
        <Icon name="star" size={18} filled={mine} /> {t('Add to My exercises')}
      </button>

      {problem && <p className="fine center">{problem}</p>}
      <button className="btn primary big" disabled={!!problem || busy} onClick={create}>
        <Icon name="check" size={18} /> {t('Create exercise')}
      </button>
    </Sheet>
  );
}

function EditExercise({ id, onClose }: { id: number; onClose: () => void }) {
  const ex = useLiveQuery(() => db.exercises.get(id), [id]);
  const [name, setName] = useState<string | null>(null);
  const [pending,setPending] = useState<MuscleSplit|null>(null);
  if (!ex) return null;
  const save = (patch: Partial<Exercise>) => db.exercises.update(id, patch);

  const del = async () => {
    if (!confirm(t('Delete {name}? It will be removed from every plan.', { name: t(ex.name) }))) return;
    if (await deleteExercise(id)) onClose();
    else alert(t('This exercise has logged sets, so it is kept to protect your history. You can take it off My exercises instead.'));
  };

  return (
    <Sheet title={t('Edit exercise')} onClose={onClose}>
      <label className="form-label">{t('Name')}</label>
      <input
        value={name ?? ex.name}
        onChange={(e) => {
          setName(e.target.value);
          if (e.target.value.trim()) save({ name: e.target.value.trim() });
        }}
        onBlur={() => setName(null)}
      />
      <p className="fine">{t('Changes apply everywhere this exercise appears, including past history.')}</p>

      <button className={`toggle-row ${ex.mine ? 'on' : ''}`} onClick={() => save({ mine: !ex.mine })}>
        <Icon name="star" size={18} filled={!!ex.mine} /> {t('In My exercises')}
      </button>

      <label className="form-label">{t('In plans')}</label>
      <PlanToggles exId={id} />

      <label className="form-label">
        {t('Group')} <small className="muted">{t('for filtering')}</small>
      </label>
      <GroupChips value={ex.group} onChange={(g) => save({ group: g })} />

      <label className="form-label">{t('Type')}</label>
      <LoadChips bodyweight={ex.load === 'bodyweight'} onChange={(bw) => bw !== (ex.load === 'bodyweight') && setExerciseLoad(id, bw)} />

      <label className="form-label">{t('Muscles worked')}</label>
      <MuscleEditor value={pending??{ primary: ex.primary, secondary: ex.secondary }} onChange={(v) => {
         setPending(v);
         if(v.primary.length)void save(v);
      }} />

      <button className="btn link danger" onClick={del}>
        <Icon name="trash" size={16} /> {t('Delete exercise')}
      </button>
    </Sheet>
  );
}

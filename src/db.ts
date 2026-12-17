import Dexie, { type Table } from 'dexie';
import type { Activity, BodyWeight, Exercise, Muscle, Plan, SetEntry, Workout } from './types';
import { BODYWEIGHT_NAMES, SEED } from './seed';

class AppDB extends Dexie {
  exercises!: Table<Exercise, number>;
  workouts!: Table<Workout, number>;
  sets!: Table<SetEntry, number>;
  plans!: Table<Plan, number>;
  bodyweights!: Table<BodyWeight, number>;
  activities!: Table<Activity, number>;

  constructor() {
    super('workout-app');
    this.version(1).stores({
      exercises: '++id, name, group',
      workouts: '++id, startedAt',
      sets: '++id, workoutId, exerciseId, ts',
      plans: '++id, createdAt',
    });
    this.version(2).stores({ bodyweights: '++id, ts' });
    this.version(3).stores({ activities: '++id, ts, kind' });
  }
}

export const db = new AppDB();

export async function initDB() {
  if ((await db.exercises.count()) === 0) await db.exercises.bulkAdd(SEED);
  await migrateSeedV2();
  await migrateSeedV3();
  await addMissingSeeds('seed.v4');
  await addMissingSeeds('seed.v5');
  await migratePRsV2();
  await migrateBodyweightV1();
  // One-time: seed "My exercises" with everything already in a plan or with logged sets.
  if (!localStorage.getItem('mine.v1')) {
    const used = new Set<number>([...(await db.plans.toArray()).flatMap((p) => p.exerciseIds), ...((await db.sets.orderBy('exerciseId').uniqueKeys()) as number[])]);
    if (used.size) await db.exercises.where(':id').anyOf([...used]).modify({ mine: true });
    localStorage.setItem('mine.v1', '1');
  }
  // Ask the OS not to evict our storage. Only a hint, so keep exporting backups.
  try {
    await navigator.storage?.persist?.();
  } catch {
    /* ignore */
  }
}

/**
 * One-time update for databases seeded before abductors existed. Only touches built-in
 * exercises, and only if their muscles still match the old defaults (your edits are kept).
 * Logged sets are never touched; history simply re-counts with the new muscle mapping.
 */
async function migrateSeedV2() {
  if (localStorage.getItem('seed.v2')) return;
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  await db.transaction('rw', db.exercises, async () => {
    const all = await db.exercises.toArray();
    const byName = new Map(all.map((e) => [e.name.toLowerCase(), e]));
    for (const seed of SEED) {
      const cur = byName.get(seed.name.toLowerCase());
      if (!cur) {
        await db.exercises.add({ ...seed });
        continue;
      }
      if (cur.custom) continue;
      if (seed.name === 'Hip Abduction' && same(cur.primary, ['glutes']) && cur.secondary.length === 0) {
        await db.exercises.update(cur.id!, { primary: ['abductors'], secondary: ['glutes'] });
      }
      if ((seed.name === 'Lunge' || seed.name === 'Bulgarian Split Squat') && !cur.primary.includes('abductors') && !cur.secondary.includes('abductors')) {
        await db.exercises.update(cur.id!, { secondary: [...cur.secondary, 'abductors'] });
      }
    }
  });
  localStorage.setItem('seed.v2', '1');
}

/**
 * One-time update adding the brachioradialis. Built-in curls get it only if their muscles
 * still match the old defaults (your edits are kept); new built-ins (Incline Dumbbell Curl,
 * Reverse Curl) are added if missing.
 */
/**
 * Adds library exercises that aren't in your list yet (new ones from an update). Skips any name
 * you already have, built-in or your own, so nothing is duplicated or changed. Runs once per version.
 */
async function addMissingSeeds(flag: string) {
  if (localStorage.getItem(flag)) return;
  await db.transaction('rw', db.exercises, async () => {
    const have = new Set((await db.exercises.toArray()).map((e) => e.name.trim().toLowerCase()));
    const missing = SEED.filter((e) => !have.has(e.name.trim().toLowerCase()));
    if (missing.length) await db.exercises.bulkAdd(missing.map((e) => ({ ...e })));
  });
  localStorage.setItem(flag, '1');
}

async function migrateSeedV3() {
  if (localStorage.getItem('seed.v3')) return;
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const OLD: Record<string, [Muscle[], Muscle[]]> = {
    'barbell curl': [['biceps'], ['forearms']],
    'dumbbell curl': [['biceps'], ['forearms']],
    'hammer curl': [['biceps', 'forearms'], []],
    'preacher curl': [['biceps'], []],
  };
  await db.transaction('rw', db.exercises, async () => {
    const all = await db.exercises.toArray();
    const byName = new Map(all.map((e) => [e.name.toLowerCase(), e]));
    for (const seed of SEED) {
      const key = seed.name.toLowerCase();
      const cur = byName.get(key);
      if (!cur) {
        await db.exercises.add({ ...seed });
        continue;
      }
      const old = OLD[key];
      if (cur.custom || !old) continue;
      if (same(cur.primary, old[0]) && same(cur.secondary, old[1])) {
        await db.exercises.update(cur.id!, { primary: [...seed.primary], secondary: [...seed.secondary] });
      }
    }
  });
  localStorage.setItem('seed.v3', '1');
}

/** One-time: re-mark past PRs so only new heaviest weights count (older builds also flagged e1RM and set volume). */
async function migratePRsV2() {
  if (localStorage.getItem('prs.v2')) return;
  await recomputePRs();
  localStorage.setItem('prs.v2', '1');
}

/** Re-mark every PR from scratch: a new heaviest (added, for body-weight sets) weight per exercise. */
export async function recomputePRs() {
  await db.transaction('rw', db.sets, async () => {
    const all = (await db.sets.toArray()).sort((a, b) => a.ts - b.ts);
    const best = new Map<number, number>();
    const seen = new Set<number>();
    for (const s of all) {
      let prs: string[] = [];
      const working = s.type !== 'warmup' && s.reps >= 1 && s.parent == null;
      if (working) {
        const added = s.weight - (s.bw ?? 0);
        const b = best.get(s.exerciseId) ?? -Infinity;
        if (seen.has(s.exerciseId) && (s.bw != null || s.weight > 0) && added > b + 0.01) prs = ['Weight'];
        best.set(s.exerciseId, Math.max(b, added));
        seen.add(s.exerciseId);
      }
      const old = s.prs ?? [];
      if (old.length !== prs.length || old.some((k, i) => k !== prs[i])) await db.sets.update(s.id!, { prs });
    }
  });
}

/* ---------- Body weight ---------- */

export const latestBodyWeight = async () => (await db.bodyweights.orderBy('ts').last())?.kg;

/**
 * Sets logged on an exercise before it was a body-weight exercise hold only the added weight.
 * They're marked bw: 0 and filled in with your body weight once you log one, so their totals
 * line up with new sets (and the fatigue model, e1RM and volume stay comparable).
 */
async function backfillBodyweightSets(kg: number) {
  await db.transaction('rw', db.sets, async () => {
    await db.sets.filter((s) => s.bw === 0).modify((s) => {
      s.weight += kg;
      s.bw = kg;
    });
  });
}

export async function logBodyWeight(kg: number, ts = Date.now()) {
  await db.bodyweights.add({ ts, kg });
  await backfillBodyweightSets(kg);
}

/** Switch an exercise between resistance and body weight. Its past sets keep their total load. */
export async function setExerciseLoad(id: number, bodyweight: boolean, recompute = true) {
  await db.exercises.update(id, { load: bodyweight ? 'bodyweight' : undefined });
  if (bodyweight) {
    await db.sets.where('exerciseId').equals(id).filter((s) => s.bw == null).modify({ bw: 0 });
    const kg = await latestBodyWeight();
    if (kg) await backfillBodyweightSets(kg);
  } else {
    await db.sets.where('exerciseId').equals(id).modify((s) => {
      delete s.bw;
    });
  }
  if (recompute) await recomputePRs();
}

/** One-time: mark built-in body-weight exercises (pull-ups, dips, push-ups, core…). Your own exercises are left alone. */
async function migrateBodyweightV1() {
  if (localStorage.getItem('bw.v1')) return;
  const targets = await db.exercises.filter((e) => !e.custom && !e.load && BODYWEIGHT_NAMES.has(e.name)).toArray();
  for (const e of targets) await setExerciseLoad(e.id!, true, false);
  if (targets.length) await recomputePRs();
  localStorage.setItem('bw.v1', '1');
}

export async function exportJSON(): Promise<string> {
  const [exercises, workouts, sets, plans, bodyweights, activities] = await Promise.all([db.exercises.toArray(), db.workouts.toArray(), db.sets.toArray(), db.plans.toArray(), db.bodyweights.toArray(), db.activities.toArray()]);
  return JSON.stringify({ app: 'workout-app', version: 1, exportedAt: Date.now(), exercises, workouts, sets, plans, bodyweights, activities }, null, 2);
}

export async function importJSON(text: string) {
  const data = JSON.parse(text);
  if (data?.app !== 'workout-app') throw new Error('Not a MyoForge backup file');
  await db.transaction('rw', [db.exercises, db.workouts, db.sets, db.plans, db.bodyweights, db.activities], async () => {
    await Promise.all([db.exercises.clear(), db.workouts.clear(), db.sets.clear(), db.plans.clear(), db.bodyweights.clear(), db.activities.clear()]);
    await db.bodyweights.bulkPut(data.bodyweights ?? []);
    await db.activities.bulkPut(data.activities ?? []);
    await db.exercises.bulkPut(data.exercises ?? []);
    await db.workouts.bulkPut(data.workouts ?? []);
    await db.sets.bulkPut(data.sets ?? []);
    await db.plans.bulkPut(data.plans ?? []);
  });
}

export async function deleteWorkout(id: number) {
  await db.transaction('rw', db.workouts, db.sets, async () => {
    await db.sets.where('workoutId').equals(id).delete();
    await db.workouts.delete(id);
  });
}

/** Remove an exercise everywhere it is referenced. Refuses if it has logged history. */
export async function deleteExercise(id: number): Promise<boolean> {
  if ((await db.sets.where('exerciseId').equals(id).count()) > 0) return false;
  await db.transaction('rw', db.exercises, db.plans, async () => {
    const plans = await db.plans.toArray();
    for (const p of plans) {
      if (p.exerciseIds.includes(id)) await db.plans.update(p.id!, { exerciseIds: p.exerciseIds.filter((x) => x !== id) });
    }
    await db.exercises.delete(id);
  });
  return true;
}

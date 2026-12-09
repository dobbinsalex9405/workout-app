export type SetType = 'normal' | 'warmup' | 'drop' | 'myo' | 'failure';
export type Unit = 'lb' | 'kg';

export type Muscle =
  | 'chest'
  | 'frontDelts'
  | 'sideDelts'
  | 'rearDelts'
  | 'traps'
  | 'upperBack'
  | 'lats'
  | 'lowerBack'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'brachioradialis'
  | 'abs'
  | 'obliques'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'adductors'
  | 'abductors'
  | 'calves';

export interface Exercise {
  id?: number;
  name: string;
  /** Broad group used for filtering in the picker. */
  group: string;
  /** Muscles that do most of the work: counted as 1 set each. */
  primary: Muscle[];
  /** Synergists: counted as 0.5 set each (fractional set counting). */
  secondary: Muscle[];
  custom?: boolean;
  /** In the user's "My exercises" list. */
  mine?: boolean;
  /** 'bodyweight': you lift yourself, plus optional added weight (negative = assisted). Default: resistance. */
  load?: 'bodyweight';
}

export type ActivityKind = 'run' | 'treadmill' | 'walk' | 'hike' | 'cycle' | 'swim' | 'row' | 'elliptical' | 'other';

/** A cardio session: run, ride, swim… Logged by hand. Distance is always stored in meters. */
export interface Activity {
  id?: number;
  kind: ActivityKind;
  /** Start time. */
  ts: number;
  /** Moving time, seconds. */
  durationS: number;
  distanceM?: number;
  /** Elevation gain, meters. */
  elevM?: number;
  /** Treadmill: average incline, percent. */
  inclinePct?: number;
  /** Average heart rate, bpm. */
  hr?: number;
  /** Calories you entered (from a watch). Otherwise the app estimates them. */
  kcal?: number;
  note?: string;
}

export interface BodyWeight {
  id?: number;
  ts: number;
  kg: number;
}

/**
 * A plan holds references (ids) to exercises, never copies of exercise data.
 * The same exercise can sit in any number of plans; renaming it or editing its
 * muscles updates it everywhere, and all its history stays in one place.
 */
export interface Plan {
  id?: number;
  name: string;
  exerciseIds: number[];
  createdAt: number;
}

export interface Workout {
  id?: number;
  name: string;
  startedAt: number;
  endedAt?: number;
  planId?: number;
  /** Exercises in display order, so an exercise with no sets yet still shows. */
  exerciseIds: number[];
}

export interface SetEntry {
  id?: number;
  workoutId: number;
  exerciseId: number;
  weight: number; // always stored in kg
  reps: number;
  type: SetType;
  ts: number;
  /** ['Weight'] when this set was a new heaviest weight for the exercise. */
  prs?: string[];
  /** A drop in a drop set, or a myo-rep mini-set: id of the cluster's first set. */
  parent?: number;
  /** Reps in reserve you estimated (0–4; 5 = "4+"). Optional. "To failure" sets mean 0. */
  rir?: number;
  /** Body-weight exercises: your body weight (kg) at the time. `weight` is the total (body + added). */
  bw?: number;
}

export interface Session {
  workoutId: number;
  date: number;
  topWeight: number; // kg
  topReps: number; // reps at the top weight
  e1rm: number; // kg
  volume: number; // kg
  reps: number;
  sets: number;
}

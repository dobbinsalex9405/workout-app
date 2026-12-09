import type { Activity, ActivityKind, Unit } from './types';
import { t } from './i18n';

/**
 * Cardio: kinds, units, pace/speed, calorie estimates and bests.
 * Distance is stored in meters; it's shown in miles (yards for swims) when the app is in lb, km (m) in kg.
 */

export interface KindInfo {
  id: ActivityKind;
  name: string;
  /** How effort is read: pace per distance, speed, or nothing (time only). */
  measure: 'pace' | 'speed' | 'none';
  /** Show the elevation field. */
  elev?: boolean;
  /** Show the incline (%) field instead (treadmill). */
  incline?: boolean;
  /** Shortest distance (m) that counts for a "fastest pace" record, so a 200 m jog can't take it. */
  minFast?: number;
  /** MET used when there's no distance to work from (Compendium of Physical Activities). */
  met: number;
}

export const KINDS: KindInfo[] = [
  { id: 'run', name: t('Run'), measure: 'pace', elev: true, minFast: 1000, met: 9.8 },
  // Walking or running; incline walking is as common as running on it. Calories use speed + incline.
  { id: 'treadmill', name: t('Treadmill'), measure: 'pace', incline: true, minFast: 1000, met: 8 },
  { id: 'walk', name: t('Walk'), measure: 'pace', elev: true, minFast: 1000, met: 3.5 },
  { id: 'hike', name: t('Hike'), measure: 'pace', elev: true, minFast: 1000, met: 6 },
  { id: 'cycle', name: t('Cycle'), measure: 'speed', elev: true, minFast: 5000, met: 7.5 },
  { id: 'swim', name: t('Swim'), measure: 'pace', minFast: 100, met: 7 },
  { id: 'row', name: t('Row'), measure: 'pace', minFast: 500, met: 7 },
  { id: 'elliptical', name: t('Elliptical'), measure: 'none', met: 5 },
  { id: 'other', name: t('Other cardio'), measure: 'none', met: 5 },
];
export const kindInfo = (k: ActivityKind) => KINDS.find((x) => x.id === k) ?? KINDS[KINDS.length - 1];

const MI = 1609.344;
const YD = 0.9144;
const FT = 0.3048;

/** Distance unit for a kind: swims in yd/m, everything else in mi/km. */
export const distUnit = (kind: ActivityKind | 'all', unit: Unit) => (kind === 'swim' ? (unit === 'lb' ? 'yd' : 'm') : unit === 'lb' ? 'mi' : 'km');
const perUnitM = (u: string) => (u === 'mi' ? MI : u === 'km' ? 1000 : u === 'yd' ? YD : 1);

export const toDist = (m: number, kind: ActivityKind | 'all', unit: Unit) => m / perUnitM(distUnit(kind, unit));
export const fromDist = (v: number, kind: ActivityKind | 'all', unit: Unit) => v * perUnitM(distUnit(kind, unit));
export const elevUnit = (unit: Unit) => (unit === 'lb' ? 'ft' : 'm');
export const toElev = (m: number, unit: Unit) => (unit === 'lb' ? m / FT : m);
export const fromElev = (v: number, unit: Unit) => (unit === 'lb' ? v * FT : v);

export function fmtDist(m: number, kind: ActivityKind | 'all', unit: Unit) {
  const u = distUnit(kind, unit);
  const v = toDist(m, kind, unit);
  return `${u === 'yd' || u === 'm' ? Math.round(v).toLocaleString() : v >= 100 ? Math.round(v).toLocaleString() : (Math.round(v * 100) / 100).toString()} ${u}`;
}

/** 1:02:05, 45:10, 0:42 */
export function fmtDuration(s: number) {
  s = Math.round(s);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

/** Long totals: "12h 40m", "45m". */
export function fmtHoursMin(s: number) {
  const m = Math.round(s / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

/** The distance a pace is quoted per: 1 mi/km, 100 yd/m for swims, 500 m for rowing (the erg standard). */
function paceBase(kind: ActivityKind, unit: Unit): { m: number; label: string } {
  if (kind === 'swim') return unit === 'lb' ? { m: 100 * YD, label: '/100 yd' } : { m: 100, label: '/100 m' };
  if (kind === 'row') return { m: 500, label: '/500 m' };
  return unit === 'lb' ? { m: MI, label: '/mi' } : { m: 1000, label: '/km' };
}

/** Seconds per pace unit (lower is faster). */
export const paceOf = (a: Activity, unit: Unit) => (a.distanceM ? a.durationS / (a.distanceM / paceBase(a.kind, unit).m) : undefined);
/** mph or km/h. */
export const speedOf = (a: Activity, unit: Unit) => (a.distanceM && a.durationS ? toDist(a.distanceM, 'run', unit) / (a.durationS / 3600) : undefined);
export const speedUnit = (unit: Unit) => (unit === 'lb' ? 'mph' : 'km/h');

/** "8:12 /mi", "14.2 mph", or '' when there's no distance. */
export function fmtEffort(a: Activity, unit: Unit) {
  const k = kindInfo(a.kind);
  if (!a.distanceM || !a.durationS) return '';
  if (k.measure === 'speed') return `${(Math.round(speedOf(a, unit)! * 10) / 10).toFixed(1)} ${speedUnit(unit)}`;
  return `${fmtDuration(paceOf(a, unit)!)} ${paceBase(a.kind, unit).label}`;
}
export const paceLabel = (kind: ActivityKind, unit: Unit) => (kindInfo(kind).measure === 'speed' ? speedUnit(unit) : paceBase(kind, unit).label);

/**
 * Calories. If you typed them in (from a watch), those. Otherwise an estimate that needs your body weight:
 * runs/walks/hikes use the ACSM metabolic equations (speed and grade), cycling a speed-based MET,
 * everything else the activity's MET. 1 L of O2 ≈ 5 kcal.
 */
export function kcalOf(a: Activity, bodyKg?: number): { kcal: number; estimated: boolean } | undefined {
  if (a.kcal) return { kcal: a.kcal, estimated: false };
  if (!bodyKg || !a.durationS) return undefined;
  const min = a.durationS / 60;
  const k = kindInfo(a.kind);
  let met = k.met;
  if (a.distanceM && (a.kind === 'run' || a.kind === 'walk' || a.kind === 'hike' || a.kind === 'treadmill')) {
    const v = a.distanceM / min; // m/min
    // Treadmill: the incline you set (treadmills go to ~15%, some 30-40%). Outdoors: climb over distance.
    const grade = a.kind === 'treadmill' ? Math.min(0.4, Math.max(0, (a.inclinePct ?? 0) / 100)) : a.elevM ? Math.min(0.15, a.elevM / a.distanceM) : 0;
    const running = a.kind === 'run' || v > 134; // above ~5 mph you're running
    const vo2 = running ? 0.2 * v + 0.9 * v * grade + 3.5 : 0.1 * v + 1.8 * v * grade + 3.5;
    return { kcal: Math.round(((vo2 * bodyKg) / 1000) * 5 * min), estimated: true };
  }
  if (a.distanceM && a.kind === 'cycle') {
    const kmh = a.distanceM / 1000 / (min / 60);
    met = kmh < 16 ? 4 : kmh < 19 ? 6.8 : kmh < 22 ? 8 : kmh < 25.5 ? 10 : 12;
  }
  return { kcal: Math.round(met * bodyKg * (min / 60)), estimated: true };
}

export interface CardioBests {
  longest?: Activity;
  longestTime?: Activity;
  fastest?: Activity;
  mostElev?: Activity;
}

/** Bests for one kind. "Fastest" only counts sessions at least `minFast` long. */
export function bestsOf(list: Activity[], kind: ActivityKind): CardioBests {
  const k = kindInfo(kind);
  const b: CardioBests = {};
  for (const a of list) {
    if (a.kind !== kind) continue;
    if (a.distanceM && (!b.longest || a.distanceM > b.longest.distanceM!)) b.longest = a;
    if (!b.longestTime || a.durationS > b.longestTime.durationS) b.longestTime = a;
    if (a.elevM && (!b.mostElev || a.elevM > b.mostElev.elevM!)) b.mostElev = a;
    if (k.measure !== 'none' && a.distanceM && a.distanceM >= (k.minFast ?? 0) && a.durationS) {
      const r = a.durationS / a.distanceM;
      if (!b.fastest || r < b.fastest.durationS / b.fastest.distanceM!) b.fastest = a;
    }
  }
  return b;
}

/** Records a new activity sets against earlier ones of the same kind (none for your first). */
export function cardioPRs(prior: Activity[], a: Activity): string[] {
  const same = prior.filter((p) => p.kind === a.kind && p.id !== a.id && p.ts < a.ts);
  if (!same.length) return [];
  const b = bestsOf(same, a.kind);
  const k = kindInfo(a.kind);
  const out: string[] = [];
  if (a.distanceM && (!b.longest || a.distanceM > b.longest.distanceM! + 1)) out.push(t('Longest'));
  if (k.measure !== 'none' && a.distanceM && a.distanceM >= (k.minFast ?? 0) && a.durationS && b.fastest && a.durationS / a.distanceM < b.fastest.durationS / b.fastest.distanceM! - 1e-6)
    out.push(k.measure === 'speed' ? t('Fastest speed') : t('Fastest pace'));
  if (a.elevM && b.mostElev && a.elevM > b.mostElev.elevM! + 1) out.push(t('Most climbing'));
  return out;
}

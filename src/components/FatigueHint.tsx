import { useEffect, useMemo, useState } from 'react';
import type { SetEntry, Unit } from '../types';
import { fmtLoadU, fromDisplay, toDisplay } from '../calc';
import { t } from '../i18n';
import { FATIGUE, capacity, effReps, fatigueProfile, predictReps, predictionRange, priorLoss, rirOf, todayVsUsual } from '../fatigue';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * Rest planner under an exercise during a workout. Type the weight you're about to lift (and,
 * optionally, the reps you're going for) and it estimates reps, a sensible rest, and how long
 * to rest to hit your target. Learned from your own history on this exercise; stays quiet (or
 * says it's still learning) until replaying your past sessions shows it's reliable for you.
 */
export function FatigueHint({ all, today, draftW, draftR, unit, bwKg, hintW='' }: { all: SetEntry[]; today: SetEntry[]; draftW: string; draftR: string; unit: Unit; hintW?:string; /** Set for body-weight exercises: draftW is then the added weight. */ bwKg?: number }) {
  const currentId = today[0]?.workoutId;
  const profile = useMemo(() => fatigueProfile(all.filter(s=>s.workoutId!==currentId)), [all,currentId]);
  const main = today.filter((s) => s.type !== 'warmup' && s.parent == null && s.reps >= 1);
  const last = main[main.length - 1];
  const [now, setNow] = useState(Date.now());
  const fresh = last && now - last.ts < FATIGUE.maxRestS * 1000;
  useEffect(() => {
    if (!last) return;
    setNow(Date.now());
    const iv = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(iv);
  }, [last]);

  if (!last || last.type === 'drop' || last.type === 'myo' || last.weight <= 0 || !Number.isFinite(last.weight) || last.reps > FATIGUE.maxReps || effReps(last) > FATIGUE.maxReps+3 || last.rir === 5 || today.some(s=>s.ts>last.ts)) return null;

  if (profile.status === 'learning') {
    const need = Math.max(0, FATIGUE.minExamples - profile.examples);
    return (
      <p className="fatigue-hint muted">
        {t('Learning how you tire on this exercise')}
        {need > 0 ? ` · ${need === 1 ? t('1 more set with normal rest') : t('{n} more sets with normal rest', { n: need })}` : null}
      </p>
    );
  }
  if (profile.status === 'noisy') {
    return <p className="fatigue-hint muted">{t('Your reps on this exercise vary too much set to set to predict reliably yet.')}</p>;
  }
  if (!fresh) return null;

  const restS = Math.max(0, (now - last.ts) / 1000);
  if (restS < 30) return <p className="fatigue-hint muted">{t('Rested {t}', { t: mmss(restS) })}</p>;
  const typedN = Number(draftW||hintW);
  const typed = draftW.trim() !== '';
  const weightKg = typed||hintW ? (bwKg ?? 0) + fromDisplay(typedN, unit) : last.weight;
  if (!Number.isFinite(weightKg) || weightKg <= 0 || Math.abs(weightKg / last.weight - 1) > FATIGUE.maxWeightChange + 1e-9) return null;
  const show = (kg: number) => fmtLoadU({ weight: kg, bw: bwKg }, unit);
  const prev = { weight: last.weight, reps: effReps(last) };
  // Plan at the same effort as the last set: if you left 2 in the tank, assume you will again.
  const rir = Math.min(4, rirOf(last) ?? 0);
  const repsAtRest = (s: number) => Math.max(0, predictReps(profile.scale, prev, s, weightKg) - rir);
  if (repsAtRest(restS)>FATIGUE.maxReps || repsAtRest(restS)+rir>FATIGUE.maxReps+3) return null;

  const r = predictionRange(profile, repsAtRest(restS));
  // Suggested rest: where another minute adds less than ~a third of a rep (bounded 1–5 min).
  let suggest = 60;
  while (suggest < 300 && repsAtRest(suggest + 60) - repsAtRest(suggest) >= 0.3) suggest += 15;
  // Weight that gives `reps` after the suggested rest (at the same effort as last set).
  const weightFor = (reps: number) => {
    const cap = capacity(prev.weight, prev.reps) * (1 - profile.scale * priorLoss(Math.max(suggest, restS)));
    const total = cap / (1 + (reps + rir) / 30);
    // Round the signed added load down to the next achievable increment.
    const step=unit==='kg'?2.5:5;
    const added=Math.floor(toDisplay(total-(bwKg??0),unit)/step+1e-8)*step;
    const proposed=(bwKg??0)+fromDisplay(added,unit);
    if(proposed<=0 || Math.abs(proposed/last.weight-1)>FATIGUE.maxWeightChange+1e-9 || proposed>=weightKg) return null;
    if(Math.round(predictReps(profile.scale,prev,Math.max(suggest,restS),proposed)-rir)<reps)return null;
    return show(proposed);
  };
  const atSuggest = Math.round(repsAtRest(Math.max(suggest, restS)));

  // Target reps typed in: how long until you can hit them?
  const target = Math.floor(Number(draftR));
  let plan: string | null = null;
  if (target > 0 && target <= FATIGUE.maxReps && target+rir<=FATIGUE.maxReps+3) {
    let need = -1;
    for (let s = 30; s <= FATIGUE.maxRestS; s += 5) {
      if (Math.round(repsAtRest(s)) >= target) {
        need = s;
        break;
      }
    }
    const alternative = weightFor(target);
    if (need < 0) plan = alternative ? t('{n} reps is unlikely at this weight today. ~{w} should get you there.', { n: target, w: alternative }) : null;
    else if (need <= restS) plan = t('Ready for {n} reps now.', { n: target });
    else if (need > 300 && alternative) plan = t('{n} reps needs a long rest (~{rest}). Or use ~{w} after ~{after}.', { n: target, rest: mmss(need), w: alternative, after: mmss(Math.max(suggest, restS)) });
    else plan = t('For {n} reps: rest until ~{at} ({more} more).', { n: target, at: mmss(need), more: mmss(need - restS) });
  }

  const vs = todayVsUsual(today, profile.scale);
  return (
    <div className="fatigue-hint">
      <div>
        {typed ? t('At {w}:', { w: show(weightKg) }) : t('Next set at {w}:', { w: show(weightKg) })} <b>{t('~{n} reps now', { n: r.reps })}</b> <span className="muted">({r.lo}–{r.hi}{rir > 0 ? `, ${t('at RIR {n}', { n: rir })}` : rirOf(last) === 0 ? `, ${t('to failure')}` : ''})</span>
      </div>
      <small className="muted">
        {t('Rested {t}', { t: mmss(restS) })}
        {restS < suggest - 10 ? ` · ${t('suggested rest ~{t} → ~{n} reps', { t: mmss(suggest), n: atSuggest })}` : ` · ${t('more rest adds little now')}`}
        {profile.targetStyle ? ` · ${t('based on how you usually stop at a target')}` : ''}
      </small>
      {plan && <small className="plan-text">{plan}</small>}
      {!typed && !target && <small className="muted">{t('Type your next weight (and target reps) to plan the set.')}</small>}
      {vs && vs.n >= 2 && vs.ratio >= 1.6 && <small className="warn-text">{t('Dropping off faster than usual today. Rest longer, or call it for this exercise.')}</small>}
    </div>
  );
}

import { useEffect } from 'react';
import { showPR, usePRFlash } from '../store';
import { PRStrike } from './PRStrike';
import { t } from '../i18n';

/** Testing aid: ?prAt=900 shows a sample PR frozen at 900 ms. */
const SAMPLE = new URLSearchParams(location.search).has('prAt') ? { exercise: 'Bench Press', detail: '225 lb × 5', kinds: ['Weight'] } : null;

export function PRFlash() {
  const pr = usePRFlash() ?? SAMPLE;

  useEffect(() => {
    if (!pr) return;
    // A thud as the dumbbell lands (~0.5 s in).
    const id = setTimeout(() => {
      try {
        navigator.vibrate?.([90, 50, 40]);
      } catch {
        /* iOS has no vibrate */
      }
    }, 480);
    return () => clearTimeout(id);
  }, [pr]);

  if (!pr) return null;
  return (
    <PRStrike key={`${pr.exercise}|${pr.detail}`} onDone={() => showPR(null)}>
      <div className="pr-title">{t('New PR!')}</div>
      <div className="pr-ex">{t(pr.exercise)}</div>
      <div className="pr-detail">{pr.detail}</div>
      {pr.kinds.length > 0 && (
        <div className="pr-kinds">
          {pr.kinds.map((k) => (
            <span key={k}>{t(k)}</span>
          ))}
        </div>
      )}
    </PRStrike>
  );
}

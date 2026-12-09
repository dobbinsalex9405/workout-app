import { useState, type ReactNode } from 'react';
import { STORE } from '../update';
import { cloudSupported } from '../cloudBackup';
import { Icon, type IconName } from './Icon';
import { t } from '../i18n';

/**
 * The quick guide (tap the book icon in the top bar, or Settings → Guide), and the "What's new"
 * card shown once to people who already used the app when they get this update.
 */

type Page = { icon: IconName; title: string; body: ReactNode };

/** Turns "**bold**" and "_italic_" markers in one translatable sentence into <b>/<i>, so Spanish can reorder freely. */
function rich(en: string): ReactNode {
  return t(en)
    .split(/(\*\*.+?\*\*|_.+?_)/g)
    .map((p, i) => (p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p.length > 2 && p.startsWith('_') && p.endsWith('_') ? <i key={i}>{p.slice(1, -1)}</i> : p));
}

const P = ({ k }: { k: string }) => <p>{rich(k)}</p>;
const L = ({ items }: { items: string[] }) => (
  <ul>
    {items.map((k) => (
      <li key={k}>{rich(k)}</li>
    ))}
  </ul>
);

const GUIDE: Page[] = [
  {
    icon: 'workout',
    title: 'Welcome to MyoForge',
    body: (
      <>
        <P k="A workout tracker built on exercise science. It logs your lifts, shows what each muscle has done, and learns how you train." />
        <P k="Everything stays on your phone. Swipe through for the 1-minute tour, or tap Skip." />
      </>
    ),
  },
  {
    icon: 'plus',
    title: 'Log a workout',
    body: (
      <L
        items={[
          '**Workout tab:** start empty, from a plan, or repeat your last workout.',
          '**Add exercise**, type weight × reps, tap **Log**. Hints fill in what you did last time.',
          'Before your first set you get a one-tap **warm-up** suggestion.',
          'Forgot to finish? A workout ends on its own an hour after your last set.',
        ]}
      />
    ),
  },
  {
    icon: 'repeat',
    title: 'Set types',
    body: (
      <L
        items={[
          'Tap the **Set** button next to the weight to switch: Warm-up, **Drop set**, **Myo-reps**, To failure.',
          '**Drop set:** log the first set, then tap **↘ Drop** for each lighter round.',
          '**Myo-reps:** log the activation set, then **+ Mini** for each quick mini-set.',
          'Each type has a **?** explaining how to do it and how it\'s counted.',
        ]}
      />
    ),
  },
  {
    icon: 'flame',
    title: 'RIR: reps in reserve',
    body: (
      <>
        <P k="After a set, tap its **RIR** chip: how many more reps you could have done (0 = failure, 2 = two left in the tank)." />
        <P k="It's optional, but it makes the rest planner and the fatigue map much more accurate, because 8 reps with 2 left tells a different story than 8 all-out." />
      </>
    ),
  },
  {
    icon: 'history',
    title: 'Rest planner',
    body: (
      <>
        <P k="While you rest, the exercise shows how many reps to expect next, a suggested rest, and, if you type a target, how long to rest to hit it." />
        <P k="It learns how fast _you_ tire on each exercise. It stays quiet until it has checked itself against your own history (about 6 sets over 3 sessions). Log sets as you do them so rest times are real." />
      </>
    ),
  },
  {
    icon: 'body',
    title: 'Body map',
    body: (
      <L
        items={[
          "**Fatigue:** how worked each muscle is right now, and when it's ready again.",
          '**Volume:** hard sets per week vs the 10–20 range research supports.',
          'Tap a muscle for details. Flip front / side / back with the buttons or a swipe.',
        ]}
      />
    ),
  },
  {
    icon: 'progress',
    title: 'Progress & PRs',
    body: (
      <L
        items={[
          'A **PR** is a new heaviest weight on an exercise.',
          'Each exercise has strength and volume graphs, your fatigue between sets, and your records.',
          '**Stalled** = 3 sessions and 2 weeks with no new best. Tap it for what to try.',
        ]}
      />
    ),
  },
  {
    icon: 'plans',
    title: 'Plans & your exercises',
    body: (
      <L
        items={[
          '**Plans tab:** build plans, star exercises into **My exercises**, browse the library.',
          'Create your own exercises and set exactly which muscles are primary and secondary.',
          'The **pencil** on any exercise (in a workout, Progress, or History) edits its name and muscles everywhere.',
        ]}
      />
    ),
  },
  {
    icon: 'run',
    title: 'Cardio',
    body: (
      <L
        items={[
          'Tap the **runner** in the top left to log a run, ride, swim, hike or other cardio: time, distance, and optionally climb, heart rate and calories.',
          'See distance by week and in total, your pace or speed over time, and your bests.',
          'Log your body weight and calories are estimated for you.',
        ]}
      />
    ),
  },
  {
    icon: 'settings',
    title: 'Your data & feedback',
    body: (
      <L
        items={[
          cloudSupported() ? 'Your data lives on this phone and is copied to your iCloud automatically. Settings → Export backup makes an extra copy.' : 'Your data lives only on this phone. Use Settings → Export backup now and then.',
          'Settings → **Feedback** sends bugs and ideas straight to the developer.',
          // The App Store build has no update banner: the App Store updates it.
          ...(STORE ? [] : ['Updates show up as a banner on the Workout tab. Your data carries over.']),
        ]}
      />
    ),
  },
];

/** Bump when there's a new "What's new" to show. */
export const WHATS_NEW_ID = 'myoforge-2';

const WHATS_NEW: Page = {
  icon: 'star',
  title: "What's new",
  body: (
    <L
      items={[
        '**Cardio:** tap the **runner** in the top left to log runs, rides, swims, hikes and more. See your distance by week, all-time total, pace and bests.',
        '**Body weight:** track it in Progress. Pull-ups, dips, push-ups and other body-weight exercises count your weight plus anything you add (or subtract for assisted).',
        '**Your colors:** Settings → Appearance has 6 accent colors and a light mode.',
        '**Rest timer** after each set, and **170 exercises** in the library.',
      ]}
    />
  ),
};

export function Guide({ onClose, whatsNew = false }: { onClose: () => void; whatsNew?: boolean }) {
  const pages = whatsNew ? [WHATS_NEW] : GUIDE;
  const [i, setI] = useState(0);
  const [touch, setTouch] = useState<number | null>(null);
  const p = pages[i];
  const last = i === pages.length - 1;
  return (
    <div className="overlay guide" role="dialog" aria-modal="true" aria-label={whatsNew ? t("What's new") : t('Guide')}>
      <header className="topbar">
        <span className="topbar-spacer" />
        <h1>{whatsNew ? t("What's new") : t('Guide')}</h1>
        <button className="btn ghost" onClick={onClose}>
          {last ? t('Close') : t('Skip')}
        </button>
      </header>
      <div
        className="guide-body"
        onTouchStart={(e) => setTouch(e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch == null) return;
          const dx = e.changedTouches[0].clientX - touch;
          if (dx < -50 && !last) setI(i + 1);
          if (dx > 50 && i > 0) setI(i - 1);
          setTouch(null);
        }}
      >
        <div key={i} className="guide-page">
          <div className="guide-icon">
            <Icon name={p.icon} size={34} />
          </div>
          <h2>{t(p.title)}</h2>
          <div className="guide-text">{p.body}</div>
        </div>
      </div>
      <footer className="guide-foot">
        {pages.length > 1 && (
          <div className="guide-dots">
            {pages.map((_, k) => (
              <button key={k} className={k === i ? 'on' : ''} aria-label={t('Page {n}', { n: k + 1 })} onClick={() => setI(k)} />
            ))}
          </div>
        )}
        <div className="guide-nav">
          {i > 0 && (
            <button className="btn secondary" onClick={() => setI(i - 1)}>
              {t('Back')}
            </button>
          )}
          <button className="btn primary grow" onClick={() => (last ? onClose() : setI(i + 1))}>
            {last ? (whatsNew ? t('Got it') : t("Let's lift")) : t('Next')}
          </button>
        </div>
      </footer>
    </div>
  );
}

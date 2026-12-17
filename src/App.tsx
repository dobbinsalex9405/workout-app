import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocal } from './store';
import { WorkoutScreen, autoEndStaleWorkout } from './screens/Workout';
import { PlansScreen } from './screens/Plans';
import { ProgressScreen } from './screens/Progress';
import { BodyScreen } from './screens/Body';
import { HistoryScreen } from './screens/History';
import { SettingsScreen } from './screens/Settings';
import { PRFlash } from './components/PRFlash';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Icon, type IconName } from './components/Icon';
import { checkForUpdate } from './update';
import { Usage } from './components/Usage';
import { featureUsed, sendUsageIfDue } from './usage';
import { flushFeedback } from './feedback';
import { LaunchIntro } from './components/LaunchIntro';
import { CardioScreen } from './components/CardioProgress';
import { Guide, WHATS_NEW_ID } from './components/Guide';
import { db } from './db';
import { LangPicker } from './components/LangPicker';
import { t } from './i18n';
import { applyTheme, watchSystem, type Accent, type Mode } from './theme';
import { RestAlertSync } from './restAlert';
import {readLiveSets} from './liveRest';

const TABS: { id: string; label: string; icon: IconName }[] = [
  { id: 'workout', label: 'Workout', icon: 'workout' },
  { id: 'plans', label: 'Plans', icon: 'plans' },
  { id: 'progress', label: 'Progress', icon: 'progress' },
  { id: 'body', label: 'Body', icon: 'body' },
  { id: 'history', label: 'History', icon: 'history' },
];

export default function App() {
  const [tab, setTab] = useLocal<string>('ui.tab', 'workout');
  const [settings, setSettings] = useLocal('ui.settings', false);
  const [cardio, setCardio] = useLocal('ui.cardio', false);
  const main = useRef<HTMLElement>(null);
  const [mode] = useLocal<Mode>('theme.mode', 'dark');
  const [accent] = useLocal<Accent>('theme.accent', 'blue');
  useEffect(() => {
    applyTheme(mode, accent);
    return mode === 'system' ? watchSystem(() => applyTheme(mode, accent)) : undefined;
  }, [mode, accent]);
  // Launch animation: once per app start (not when switching back to the app), unless turned off.
  const [introOn] = useLocal('intro.enabled', true);
  const [intro, setIntro] = useState(() => (introOn && !sessionStorage.getItem('intro.shown')) || location.search.includes('introAt='));
  const endIntro = useCallback(() => {
    sessionStorage.setItem('intro.shown', '1');
    setIntro(false);
  }, []);

  // Guide / What's new: opened from the top bar or Settings, and once automatically.
  const [guide, setGuide] = useLocal<'guide' | 'whatsnew' | null>('ui.guide', null);
  // Language: asked once, after the intro and before the guide.
  const [lang] = useLocal<string | null>('lang', null);
  useEffect(() => {
    if (intro || !lang) return;
    if (localStorage.getItem('whatsnew.seen') === WHATS_NEW_ID) return;
    void db.workouts.count().then((n) => {
      // New here: the full guide. Been using the app: just what changed.
      if (!localStorage.getItem('guide.seen') && n === 0) setGuide('guide');
      else setGuide('whatsnew');
    });
  }, [intro, lang, setGuide]);
  const closeGuide = () => {
    localStorage.setItem('guide.seen', '1');
    localStorage.setItem('whatsnew.seen', WHATS_NEW_ID);
    setGuide(null);
  };
  const idx = Math.max(0, TABS.findIndex((t) => t.id === tab));

  // Restore scroll position per tab (survives reloads), and remember it as you scroll.
  useEffect(() => {
    const el = main.current;
    if (!el) return;
    const saved = Number(localStorage.getItem(`scroll.${tab}`) ?? 0);
    // Data loads asynchronously, so keep trying for up to ~1.5s until the page is tall enough.
    // Stops early if the user touches the screen.
    let r = 0;
    let tries = 0;
    let restoring = saved > 0;
    const restore = () => {
      if (!restoring) return;
      if (el.scrollHeight - el.clientHeight >= saved || tries > 90) {
        el.scrollTop = saved;
        restoring = false;
        return;
      }
      tries++;
      r = requestAnimationFrame(restore);
    };
    el.scrollTop = 0;
    r = requestAnimationFrame(restore);
    const stop = () => (restoring = false);
    let t: number | undefined;
    const onScroll = () => {
      if (restoring) return;
      window.clearTimeout(t);
      t = window.setTimeout(() => localStorage.setItem(`scroll.${tab}`, String(el.scrollTop)), 150);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('touchstart', stop, { passive: true });
    el.addEventListener('wheel', stop, { passive: true });
    return () => {
      cancelAnimationFrame(r);
      el.removeEventListener('scroll', onScroll);
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('wheel', stop);
      window.clearTimeout(t);
    };
  }, [tab]);

  // Close a forgotten workout: on launch, when the app comes back to the front, and every minute.
  useEffect(() => {
    const check = () => {
      void readLiveSets().then(()=>autoEndStaleWorkout());
      void checkForUpdate();
      void flushFeedback();
      void sendUsageIfDue();
    };
    check();
    const t = window.setInterval(check, 60000);
    const onVis = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const go = (id: string) => {
    if(id!==tab && !window.dispatchEvent(new Event('change-myo-tab',{cancelable:true})))return;
    if (id === tab) main.current?.scrollTo({ top: 0, behavior: 'smooth' });
    if (tab !== id) featureUsed(id);
    setTab(id);
  };

  return (
    <div className="app">
      <div className="mast"><div className="mast-inner">
        <button className="brand" aria-label="MyoForge" onClick={()=>go("workout")}><svg width="36" height="27" viewBox="0 0 39 27" aria-hidden="true"><path fill="currentColor" d="M0 26 9.7 1h8l2.2 12.1L30 1h9l-9.6 25h-8L26 14.5 15.4 26l-2.6-12.1L8 26Z"/></svg><b>MYOFORGE</b></button>
        <div className="tools"><button aria-label={t("Cardio")} title={t("Cardio")} onClick={()=>setCardio(true)}><Icon name="run" size={22}/><span>{t("Cardio")}</span></button><button aria-label={t("Guide")} title={t("Guide")} onClick={()=>setGuide("guide")}><Icon name="book" size={20}/></button><button aria-label={t("Settings")} title={t("Settings")} onClick={()=>setSettings(true)}><Icon name="gear" size={21}/></button></div>
      </div></div>
      <main ref={main} className={"page-"+tab}>
        <div key={tab} className="screen-anim">
          <ErrorBoundary>
            {tab!=="body"&&<div className="page-title"><h1>{t(TABS[idx].label)}</h1></div>}
            {tab === 'workout' && <WorkoutScreen />}
            {tab === 'plans' && <PlansScreen />}
            {tab === 'progress' && <ProgressScreen />}
            {tab === 'body' && <BodyScreen />}
            {tab === 'history' && <HistoryScreen />}
          </ErrorBoundary>
        </div>
      </main>
      <nav className="tabbar" style={{ ['--i' as string]: idx, ['--n' as string]: TABS.length }}>
        <span className="tab-pill" />
        {TABS.map((tb) => (
          <button key={tb.id} className={tab === tb.id ? 'on' : ''} onClick={() => go(tb.id)} aria-current={tab === tb.id ? 'page' : undefined}>
            <Icon name={tb.icon} size={22} />
            <small>{t(tb.label)}</small>
          </button>
        ))}
      </nav>
      {cardio && <CardioScreen onClose={() => setCardio(false)} />}
      {settings && <SettingsScreen onClose={() => setSettings(false)} />}
      <PRFlash />
      <RestAlertSync />
      {!intro && !lang && <LangPicker />}
      {guide && !intro && lang && <Guide whatsNew={guide === 'whatsnew'} onClose={closeGuide} />}
      {!intro && lang && !guide && !settings && !cardio && localStorage.getItem('whatsnew.seen') === WHATS_NEW_ID && <Usage prompt />}
      {intro && <LaunchIntro onDone={endIntro} />}
    </div>
  );
}

import { setLocal } from './store';
import { ES } from './i18n/es';

/**
 * Languages. Text is written in English in the code and wrapped in t('...'); Spanish comes
 * from a dictionary keyed by that English text, so anything not translated yet just shows
 * in English. Data (exercise names, notes) is stored in English and only translated on screen.
 * Changing language reloads the app, so nothing has to re-render live.
 */
export type Lang = 'en' | 'es';
export const LANGS: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
];

function stored(): Lang | null {
  try {
    const v = JSON.parse(localStorage.getItem('lang') ?? 'null');
    return v === 'en' || v === 'es' ? v : null;
  } catch {
    return null;
  }
}

/** The phone's language, used until you pick one. */
export const deviceLang = (): Lang => (navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en');

export const lang: Lang = stored() ?? deviceLang();
/** Locale for dates and numbers. */
export const locale = lang === 'es' ? 'es' : 'en-US';
document.documentElement.lang = lang;

/** Translate. `{name}` placeholders are filled from `vars`. */
export function t(en: string, vars?: Record<string, string | number>): string {
  let s = lang === 'es' ? (ES[en] ?? en) : en;
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** Muscle group names ("Back" the body part, not "Back" the button). */
export const tGroup = (g: string) => (lang === 'es' && ES[`${g} (group)`]) || t(g);

export function setLang(l: Lang) {
  setLocal('lang', l);
  location.reload();
}

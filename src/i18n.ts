import { setLocal } from './store';
import { previewWords } from './previewWords';

/**
 * Languages. Text is written in English in the code and wrapped in t('...'); each other language is a
 * dictionary keyed by that English text (src/i18n/<code>.ts), so anything not translated yet shows in
 * English. Only the chosen language's dictionary is loaded. Data (exercise names, notes) is stored in
 * English and translated on screen. Changing language reloads the app.
 */
export type Lang = 'en' | 'es' | 'pt' | 'fr' | 'de' | 'it' | 'ru' | 'zh' | 'ja' | 'ko' | 'vi' | 'hi' | 'tl';
export const LANGS: { id: Lang; name: string; locale: string }[] = [
  { id: 'en', name: 'English', locale: 'en-US' },
  { id: 'es', name: 'Español', locale: 'es' },
  { id: 'pt', name: 'Português (Brasil)', locale: 'pt-BR' },
  { id: 'fr', name: 'Français', locale: 'fr' },
  { id: 'de', name: 'Deutsch', locale: 'de' },
  { id: 'it', name: 'Italiano', locale: 'it' },
  { id: 'ru', name: 'Русский', locale: 'ru' },
  { id: 'zh', name: '中文（简体）', locale: 'zh-CN' },
  { id: 'ja', name: '日本語', locale: 'ja' },
  { id: 'ko', name: '한국어', locale: 'ko' },
  { id: 'vi', name: 'Tiếng Việt', locale: 'vi' },
  { id: 'hi', name: 'हिन्दी', locale: 'hi' },
  { id: 'tl', name: 'Filipino', locale: 'fil' },
];
const isLang = (v: unknown): v is Lang => LANGS.some((l) => l.id === v);

const LOAD: Record<Exclude<Lang, 'en'>, () => Promise<{ default: Record<string, string> }>> = {
  es: () => import('./i18n/es'),
  pt: () => import('./i18n/pt'),
  fr: () => import('./i18n/fr'),
  de: () => import('./i18n/de'),
  it: () => import('./i18n/it'),
  ru: () => import('./i18n/ru'),
  zh: () => import('./i18n/zh'),
  ja: () => import('./i18n/ja'),
  ko: () => import('./i18n/ko'),
  vi: () => import('./i18n/vi'),
  hi: () => import('./i18n/hi'),
  tl: () => import('./i18n/tl'),
};

function stored(): Lang | null {
  try {
    const v = JSON.parse(localStorage.getItem('lang') ?? 'null');
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

/** The phone's language if we have it (first match in its preferred list), else English. */
export function deviceLang(): Lang {
  for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const base = tag?.toLowerCase().split('-')[0];
    const id = base === 'fil' ? 'tl' : base;
    if (isLang(id)) return id;
  }
  return 'en';
}

/** All languages, the phone's first. */
export const langsPhoneFirst = () => {
  const d = deviceLang();
  return [...LANGS].sort((a, b) => (a.id === d ? -1 : b.id === d ? 1 : 0));
};

export const lang: Lang = stored() ?? deviceLang();
/** Locale for dates and numbers. */
export const locale = LANGS.find((l) => l.id === lang)!.locale;
document.documentElement.lang = locale;

let DICT: Record<string, string> = {};
/** Called once at startup, before the app's modules load. */
export async function loadLang() {
  if (lang === 'en') return;
  try {
    DICT = (await LOAD[lang]()).default;
  } catch {
    DICT = {}; // falls back to English
  }
}

/** Translate. `{name}` placeholders are filled from `vars`. */
export function t(en: string, vars?: Record<string, string | number>): string {
  if(lang!=='en'&&en.startsWith('EZ-Bar ')&&en!=='EZ-Bar Curl'&&!DICT[en])return 'EZ · '+t(en.slice(7));
  let s = previewWords[lang]?.[en] ?? DICT[en] ?? en;
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k]));
  return s;
}

/** Muscle group names ("Back" the body part, not "Back" the button). */
export const tGroup = (g: string) => DICT[`${g} (group)`] || t(g);

export function setLang(l: Lang) {
  setLocal('lang', l);
  location.reload();
}

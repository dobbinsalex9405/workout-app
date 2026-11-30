import { lang, langsPhoneFirst, setLang, t, type Lang } from '../i18n';

/** Shown once on first launch: the phone's language as one tap, every other one in a dropdown. Changeable in Settings. */
export function LangPicker() {
  const [first, ...rest] = langsPhoneFirst();
  return (
    <div className="lang-pick">
      <div className="lang-card">
        <h2>{lang === 'en' ? 'Language' : `${t('Language')} · Language`}</h2>
        <button className="btn big primary" onClick={() => setLang(first.id)}>
          {first.name}
        </button>
        <select className="lang-select" value="" onChange={(e) => e.target.value && setLang(e.target.value as Lang)} aria-label={t('Other languages…')}>
          <option value="">{t('Other languages…')}</option>
          {rest.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <small className="muted">{t('You can change this anytime in Settings.')}</small>
      </div>
    </div>
  );
}

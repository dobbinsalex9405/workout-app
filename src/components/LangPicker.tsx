import { LANGS, deviceLang, setLang } from '../i18n';

/** Shown once on first launch: pick English or Spanish (the phone's language is first). Changeable in Settings. */
export function LangPicker() {
  const first = deviceLang();
  const list = [...LANGS].sort((a, b) => (a.id === first ? -1 : b.id === first ? 1 : 0));
  return (
    <div className="lang-pick">
      <div className="lang-card">
        <h2>Language · Idioma</h2>
        {list.map((l) => (
          <button key={l.id} className={`btn big ${l.id === first ? 'primary' : 'secondary'}`} onClick={() => setLang(l.id)}>
            {l.name}
          </button>
        ))}
        <small className="muted">Settings → Language · Ajustes → Idioma</small>
      </div>
    </div>
  );
}

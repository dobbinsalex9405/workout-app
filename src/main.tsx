import { loadLang } from './i18n';

// The language's dictionary loads before anything else, since some modules translate labels as they load.
void loadLang().finally(() => import('./boot'));

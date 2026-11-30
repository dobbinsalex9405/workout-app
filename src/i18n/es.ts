/** Spanish, keyed by the English text in the code. Split by area so it's easy to find and edit. */
import { app } from './es-app';
import { workout } from './es-workout';
import { progress } from './es-progress';
import { library } from './es-library';

const ES: Record<string, string> = { ...library, ...app, ...workout, ...progress };
export default ES;

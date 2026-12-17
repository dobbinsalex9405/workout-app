import { BUILD, PLATFORM } from './update';
import { setLocal } from './store';
import { ENDPOINT } from './feedback';

// No exercise data, device identifier, session identifier, timestamps or free text.
const features = ['workout','plans','progress','body','history','paint','timeline','swap','pair','trainerPlan','trainerApply'] as const;
type Feature = typeof features[number];
export const choiceKey = 'usage.v1.allowed';
const dataKey = 'usage.v1.summary';
const hour = 3600000;
type Counts = Partial<Record<Feature, number>>;
type Summary = { due:number; counts:Counts; pending?:{id:string; counts:Counts} };
let active:AbortController | undefined;
let disabled = false;

function permitted() {
  return !disabled && localStorage.getItem(choiceKey) === 'true';
}
function sanitized(input:Counts | undefined):Counts {
  const counts:Counts = {};
  for (const key of features) {
    const n = input?.[key];
    if (typeof n === 'number' && Number.isInteger(n) && n > 0) counts[key] = Math.min(n, 99);
  }
  return counts;
}
function read():Summary {
  const raw = JSON.parse(localStorage.getItem(dataKey) || '{}');
  const result:Summary = { due:Number.isFinite(raw?.due) ? raw.due : Date.now()+120000, counts:sanitized(raw?.counts) };
  if (typeof raw?.pending?.id === 'string' && /^[0-9a-f]{32}$/.test(raw.pending.id))
    result.pending = {id:raw.pending.id,counts:sanitized(raw.pending.counts)};
  return result;
}
function save(summary:Summary) { localStorage.setItem(dataKey,JSON.stringify(summary)); }

export function chooseUsage(allow:boolean) {
  disabled = !allow;
  active?.abort();
  try {
    localStorage.removeItem(choiceKey);
    localStorage.removeItem(dataKey);
    localStorage.setItem(choiceKey,JSON.stringify(allow));
  } catch { disabled = true; allow = false; }
  setLocal(choiceKey,allow);
}

export function featureUsed(key:string) {
  try {
    if (!permitted() || !features.includes(key as Feature)) return;
    const entry = read();
    const feature = key as Feature;
    entry.counts[feature] = Math.min(99, (entry.counts[feature] ?? 0) + 1);
    save(entry);
  } catch { /* Usage sharing must never interfere with logging. */ }
}

// A report gets a fresh random retry key. Unsent reports never enter the feedback outbox.
export async function sendUsageIfDue() {
  if (active || document.hidden) return;
  let timer:number | undefined;
  try {
    if (!permitted() || !localStorage.getItem(dataKey)) return;
    const state = read();
    if (state.due > Date.now()) return;
    if (!state.pending) {
      if (!Object.keys(state.counts).length) return;
      const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');
      state.pending = {id,counts:state.counts};
      state.counts = {};
    }
    const {id,counts} = state.pending;
    state.due = Date.now()+hour;
    save(state);
    const request = new AbortController();
    active = request;
    timer = window.setTimeout(()=>request.abort(),10000);
    const response = await fetch(ENDPOINT,{
      method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',
      referrerPolicy:'no-referrer',redirect:'error',signal:request.signal,
      body:JSON.stringify({id,category:'other',build:BUILD,platform:PLATFORM,text:'Feature counts v1 '+JSON.stringify(counts)})
    });
    if (!response.ok || !(await response.json()).ok || request.signal.aborted || !permitted()) return;
    const latest = read();
    if (latest.pending?.id !== id) return;
    delete latest.pending;
    latest.due = Date.now()+24*hour;
    save(latest);
  } catch { /* Leave this report for a later retry while sharing is enabled. */ }
  finally { window.clearTimeout(timer); active = undefined; }
}

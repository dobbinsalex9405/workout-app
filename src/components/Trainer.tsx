import { featureUsed } from '../usage';
import {useState} from 'react'
import {useLiveQuery} from 'dexie-react-hooks'
import {db} from '../db'
import {useLocal,setLocal} from '../store'
import {t} from '../i18n'
import {MUSCLES} from '../science'
import {isWorking,isStrengthSet,DAY,fmtW} from '../calc'
import type {Exercise,Workout,Unit,SetEntry,Muscle,Plan} from '../types'
import {Sheet} from './Sheet'
import {Icon} from './Icon'
import {MiniBody} from './BodyMap'
export type Trainer='off'|'advice'|'adaptive'
export const useTrainer=()=>useLocal<Trainer>('trainer.mode','off')
export function TrainerSettings(){
 const [mode,choose]=useTrainer()
 return <section className="card"><span className="label">{t('Trainer')}</span>
 <div className="seg">{(['off','advice','adaptive'] as Trainer[]).map(k=>
   <button key={k} className={mode===k?'on':''} aria-pressed={mode===k} onClick={()=>choose(k)}>{t(k==='off'?'Off':k==='advice'?'Advisory':'Adaptive')}</button>)}</div>
 <small className="muted">{t(mode==='off'?'Manual logging':mode==='advice'?'Suggestions only':'Review changes before applying')}</small></section>
}
// Consistency is measured against the lifter's own plans, with three complete rolling weeks of logs.
export function Coach({plans,start}:{plans:Plan[],start:(p:Plan)=>void}){
 const [mode]=useTrainer()
 const [dismiss,setDismiss]=useLocal('coach.hide',0)
 const [open,setOpen]=useState(false)
 const result=useLiveQuery(async()=>{
  if(mode==='off'||!plans.length||Date.now()<dismiss)return null
  const now=Date.now()
  const [xs,sets,ws]=await Promise.all([db.exercises.toArray(),db.sets.where('ts').above(now-21*DAY).toArray(),db.workouts.filter(w=>!!w.endedAt).toArray()])
  const ex=new Map(xs.map(e=>[e.id!,e]))
  const done=new Set(ws.map(w=>w.id))
  const history=sets.filter(s=>done.has(s.workoutId)&&isWorking(s)&&s.ts<=now)
  const blocks=[0,1,2].map(i=>history.filter(s=>Math.floor((now-s.ts)/(7*DAY))===i))
  if(blocks.some(b=>new Set(b.map(s=>s.workoutId)).size<2))return null
  const expected=new Set(plans.flatMap(p=>p.exerciseIds.flatMap(id=>ex.get(id)?.primary??[])))
  const missed=[...expected].filter(m=>!history.some(s=>ex.get(s.exerciseId)?.primary.includes(m)))
  const recent=ws.sort((a,b)=>b.startedAt-a.startedAt)
  const last=(id:number)=>recent.find(w=>w.planId===id)?.startedAt??0
  const plan=[...plans].filter(p=>p.exerciseIds.length).sort((a,b)=>last(a.id!)-last(b.id!))[0]
  if(!plan)return null
  const candidate=plans.find(p=>p.exerciseIds.some(id=>ex.get(id)?.primary.some(m=>missed.includes(m))))
  const p=candidate??plan
  const muscles=[...new Set(p.exerciseIds.flatMap(id=>ex.get(id)?.primary??[]))]
  return {p,muscles,missed:muscles.filter(m=>missed.includes(m)),ex}
 },[mode,dismiss,plans.map(p=>p.id+'-'+p.exerciseIds.join()).join()])
 if(!result)return null
 const {p,muscles,missed,ex}=result
 return <section className="card coach">
  <MiniBody muscles={missed.length?missed:muscles}/>
  <div className="grow">
  <span className="label">{t('Trainer')} · {t('21 days')}</span><b>{t(p.name)}</b>
  <small className="muted">{missed.length?t('No direct sets')+' · '+missed.map(m=>t(MUSCLES[m].name)).join(', '):t('Longest since last plan session')}</small>
  <div className="row-gap"><button className="btn ghost sm" onClick={()=>setOpen(true)}>{t('Exercises')}</button>
   {mode==='adaptive'&&<button className="btn ghost sm" onClick={()=>{featureUsed('trainerPlan');start(p)}}>{t('Start this plan')}</button>}
  </div></div>
  <button className="icon-btn" aria-label={t('Dismiss')} onClick={()=>setDismiss(Date.now()+DAY)}><Icon name="close" size={17}/></button>
  {open&&<Sheet title={t(p.name)} onClose={()=>setOpen(false)}>{p.exerciseIds.map(id=><div className="lib-row" key={id}>{t(ex.get(id)?.name??'')}</div>)}</Sheet>}
 </section>
}
export function StepUp({sets,exercise,unit,apply}:{sets:SetEntry[],exercise:Exercise,unit:Unit,apply:(w:string,r:string)=>void}){
 const [mode]=useTrainer()
 if(mode==='off'||exercise.load==='bodyweight')return null
 const sessions=new Map<number,SetEntry[]>()
 for(const s of sets.filter(isStrengthSet).sort((a,b)=>b.ts-a.ts)){
  const list=sessions.get(s.workoutId)??[]
  list.push(s);sessions.set(s.workoutId,list)
 }
 const recent=[...sessions.values()].slice(0,3)
 if(recent.length!==3||recent.some(rows=>rows.length<2))return null
 const a=recent[0][recent[0].length-1]
 if(a.weight<=0||a.reps<3||a.reps>11||recent.some(rows=>!rows.some(s=>s.type==='normal'&&s.reps>=a.reps&&Math.abs(s.weight-a.weight)<.05&&(s.rir??0)>=2)))return null
 const w=fmtW(a.weight,unit)
 return <div className="next-rep"><div><span className="label">{t('Trainer')}</span><b>{w} {unit} × {a.reps+1}</b>
 <small>{t('3 sessions')} · {w} {unit} × {a.reps} · RIR ≥ 2</small></div>
 {mode==='adaptive'&&<button className="btn secondary" onClick={()=>{featureUsed('trainerApply');apply(w,String(a.reps+1))}}>{t('Apply')}</button>}</div>
}
export type Pairs=Record<number,number>
export function Options({workout,id,pairs,setPairs,used,close}:{workout:Workout,id:number,pairs:Pairs,setPairs:(p:Pairs)=>void,used:boolean,close:()=>void}){
 const [action,choose]=useState<'swap'|'pair'>('swap')
 const [q,query]=useState('')
 const all=useLiveQuery(()=>db.exercises.toArray(),[])??[]
 const base=all.find(e=>e.id===id)
 const ids=workout.exerciseIds
 const score=(e:Exercise)=>e.primary.reduce((v,m)=>v+(base?.primary.includes(m)?4:base?.secondary.includes(m)?1:0),0)
 const choices=all.filter(e=>e.id!==id&&(action==='pair'?ids.includes(e.id!)&&!pairs[e.id!]:!ids.includes(e.id!)&&(q||score(e)>0))&&(t(e.name)+' '+e.name).toLowerCase().includes(q.toLowerCase())).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name))
 const select=async(next:number)=>{
   if(action==='pair'){setPairs({...pairs,[id]:next,[next]:id});window.dispatchEvent(new Event('pair-change'))}
   else{
    const nextIds=[...ids]
    nextIds.splice(ids.indexOf(id)+(used?1:0),used?0:1,next)
    await db.workouts.update(workout.id!,{exerciseIds:nextIds})
    if(pairs[id]&&!used){const copy={...pairs};delete copy[id];delete copy[pairs[id]];setPairs(copy)}
    setLocal('workout.focus',next)
   }
   featureUsed(action)
   close()
 }
 return <Sheet title={t(base?.name??'Exercise')} onClose={close}>
  <div className="seg"><button className={action==='swap'?'on':''} onClick={()=>{choose('swap');query('')}}>{t('Substitute')}</button>
  <button className={action==='pair'?'on':''} onClick={()=>{choose('pair');query('')}}>{t('Superset')}</button></div>
  {action==='pair'&&pairs[id]?<button className="btn secondary" onClick={()=>{const p={...pairs};delete p[id];delete p[pairs[id]];setPairs(p);window.dispatchEvent(new Event('pair-change'));close()}}>{t('Unpair')}</button>:<>
  <p className="fine">{t(action==='pair'?'Alternate sets this session':used?'Keep logged sets and add the replacement':'Similar muscles first')}</p>
  <input aria-label={t('Search exercises…')} placeholder={t('Search exercises…')} value={q} onChange={e=>query(e.target.value)}/>
  {!choices.length&&<p className="muted">{t('No matches.')}</p>}
  <div>{choices.map(e=><button key={e.id} className="pick-row" onClick={()=>select(e.id!)}><span className="grow"><b>{t(e.name)}</b><small className="muted">{e.primary.map(m=>t(MUSCLES[m].name)).join(' · ')}</small></span><Icon name="plus" size={18}/></button>)}</div>
  </>}
 </Sheet>
}

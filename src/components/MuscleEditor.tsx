import {useState,useEffect} from 'react'
import {useLocal} from '../store'
import {MUSCLES,MUSCLE_IDS,PRIMARY_SET,SECONDARY_SET} from '../science'
import type {Muscle,Exercise} from '../types'
import {BodyMap} from './BodyMap'
import {Icon} from './Icon'
import {t} from '../i18n'
import {db} from '../db'
export type MuscleSplit={primary:Muscle[],secondary:Muscle[]}
type Brush='primary'|'secondary'|'erase'
const P='#319cff',S='#f5ad54'
export function PaintWorkspace({exercises,onClose}:{exercises:Exercise[],onClose:(saved:boolean)=>void}){
 const [lastExercise,remember]=useLocal<number|null>('paint.exercise',null)
 const [ex,setEx]=useState(exercises.find(e=>e.id===lastExercise)??exercises.find(e=>e.name==='Bench Press')??exercises[0])
 const [draft,setDraft]=useState<MuscleSplit>({primary:ex.primary,secondary:ex.secondary})
 const [saving,setSaving]=useState(false)
 const dirty=()=>JSON.stringify([draft.primary,draft.secondary])!==JSON.stringify([ex.primary,ex.secondary])
 function allow(){return !dirty()||confirm(t('Discard unsaved changes?'))}
 useEffect(()=>{
   if(!dirty())return
   const guard=(e:Event)=>{if(!allow())e.preventDefault()}
   window.addEventListener('change-myo-tab',guard)
   return ()=>window.removeEventListener('change-myo-tab',guard)
 },[draft,ex])
 async function save(){
   if(!draft.primary.length||saving)return
   setSaving(true)
   try{await db.exercises.update(ex.id!,draft);remember(ex.id!);onClose(true)}finally{setSaving(false)}
 }
 const list=[...exercises].sort((a,b)=>Number(!!b.mine)-Number(!!a.mine)||t(a.name).localeCompare(t(b.name)))
 return <>
   <div className="page-title paint-title">
    <h1>{t('Paint muscles')}</h1>
    <button className="btn secondary" onClick={()=>allow()&&onClose(false)}>{t('Cancel')}</button>
    <button className="btn primary" aria-label={t('Save changes')} onClick={save} disabled={saving||!draft.primary.length}><Icon name="check" size={17}/>{t('Save')}</button>
   </div>
   <MuscleEditor key={ex.id} value={draft} onChange={setDraft} select={
    <div className="exercise-choice">
     <label className="label" htmlFor="exercise-choice">{t('Exercise')}</label>
     <select id="exercise-choice" value={ex.id} onChange={e=>{
       const next=exercises.find(a=>a.id===Number(e.target.value))
       if(next&&allow()){setEx(next);setDraft({primary:next.primary,secondary:next.secondary})}
     }}>{list.map(a=><option key={a.id} value={a.id}>{t(a.name)}</option>)}</select>
    </div>
    }/>
 </>
}
export function MuscleEditor({value,onChange,select}:{value:MuscleSplit,onChange:(split:MuscleSplit)=>void,select?:React.ReactNode}){
 const [brush,choose]=useState<Brush>('primary')
 const [steps,setSteps]=useState<MuscleSplit[]>([])
 const {primary,secondary}=value
 function change(next:MuscleSplit){
   setSteps(prev=>[...prev.slice(-49),{primary,secondary}])
   onChange(next)
 }
 function apply(m:Muscle){
   const next={primary:primary.filter(x=>x!==m),secondary:secondary.filter(x=>x!==m)}
   if(brush!=='erase'&&!value[brush].includes(m))next[brush].push(m)
   if(brush==='erase'&&!primary.includes(m)&&!secondary.includes(m))return
   change(next)
 }
 const values:Partial<Record<Muscle,number>>={}
 primary.forEach(m=>values[m]=1)
 secondary.forEach(m=>values[m]=.5)
 return <div className={select?'atlas-grid paint-grid':'muscle-editor inline-painter'}>
   <div className="drawer-tools">
     {select}
     <div className="paint-tools">
      {(['primary','secondary','erase'] as Brush[]).map(b=>
       <button key={b} className={b} aria-pressed={brush===b} title={t(b==='primary'?'Primary':b==='secondary'?'Secondary':'Erase')} aria-label={t(b==='primary'?'Primary':b==='secondary'?'Secondary':'Erase')} onClick={()=>choose(b)}>
       {b==='erase'?<Icon size={19} name="erase"/>:<><i style={{background:b==='primary'?P:S}}/>{t(b==='primary'?'Primary':'Secondary')}</>}
       </button>)}
      <button title={t('Undo')} aria-label={t('Undo')} onClick={()=>{if(steps.length){onChange(steps[steps.length-1]);setSteps(steps.slice(0,-1))}}} disabled={!steps.length}><Icon name="undo" size={18}/></button>
     </div>
     <p className={!primary.length?'needs-primary':''}>{!primary.length?t('Pick at least one primary muscle.'):t('Tap a muscle to paint')+'. '+t('Tap again to clear.')}</p>
   </div>
   <BodyMap values={values} selected={null} onSelect={apply} storeKey="editor.view" color={(_,v)=>v===1?P:v===.5?S:'#697485'}/>
   <div className="brush-list">
    <div className="assignment" aria-live="polite">
     {(['primary','secondary'] as const).map(k=><div key={k}>
      <span className="label"><i style={{background:k==='primary'?P:S}}/>{k==='primary'?t('Primary · {n} set',{n:PRIMARY_SET}):t('Secondary · ½ set')}</span>
      <span>{value[k].map(m=>t(MUSCLES[m].name)).join(', ')||t('None')}</span>
     </div>)}
    </div>
    <div className="row-between"><h3>{t('Muscle groups')}</h3><button className="btn ghost sm" disabled={primary.length+secondary.length===0} onClick={()=>change({primary:[],secondary:[]})}>{t('Clear all')}</button></div>
    <div className="target-list">{MUSCLE_IDS.map(m=><button key={m} className={values[m]===1?'p':values[m]?'s':''} aria-pressed={!!values[m]} onClick={()=>apply(m)}><span>{t(MUSCLES[m].name)}</span><b>{values[m]===1?'1':values[m]?'½':'+'}</b></button>)}</div>
    <p className="fine">{t('Each logged set counts as {p} set for primary muscles and {s} for secondary ones, in the Body map and volume advice (fractional set counting, Pelland 2024).',{p:PRIMARY_SET,s:SECONDARY_SET})}</p>
    {select&&<p className="fine">{t('Changes apply everywhere this exercise appears, including past history.')}</p>}
   </div>
 </div>
}

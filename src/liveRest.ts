import { Capacitor, registerPlugin } from '@capacitor/core'
import { db } from './db'
import { detectPRs,fromDisplay,fmtW } from './calc'
import { setLocal } from './store'
import { t } from './i18n'
import type { Unit,SetEntry } from './types'

type Row={workout:number,exercise:number,unit:Unit,weight:number,reps:number,previous:number,ts:number}
const native=registerPlugin<{
 pending():Promise<{rows:Row[]}>
 ack(opts:{ts:number}):Promise<void>
 sync(opts:Record<string,unknown>):Promise<void>
 addListener(event:'recorded',cb:()=>void):Promise<{remove:()=>Promise<void>}>
}>('RestActivity')
const supported=()=>Capacitor.getPlatform()==='ios'&&Capacitor.isPluginAvailable('RestActivity')
let queue=Promise.resolve()
export function readLiveSets(){
 if (!supported() || (localStorage.getItem('experiment.liveRest')!=='true' && !localStorage.getItem('live.wasActive')))return Promise.resolve()
 queue=queue.then(async()=>{
  for (const r of (await native.pending()).rows){
   const added=await db.transaction('rw',db.workouts,db.sets,db.exercises,async()=>{
    const w=await db.workouts.get(r.workout)
    const ex=await db.exercises.get(r.exercise)
    if(!w||w.endedAt||!ex||ex.load==='bodyweight'||!w.exerciseIds.includes(r.exercise))return false
    const current=await db.sets.where('workoutId').equals(r.workout).toArray()
    if(current.some(s=>s.ts===r.ts)||!current.some(s=>s.ts===r.previous&&s.exerciseId===r.exercise))return false
    if(!Number.isInteger(r.reps)||r.reps<1||r.reps>999||!Number.isFinite(r.weight)||r.weight<0||r.weight>9999||r.ts<=r.previous)return false
    const weight=fromDisplay(r.weight,r.unit)
    const prs=detectPRs(await db.sets.where('exerciseId').equals(r.exercise).toArray(),weight,r.reps,'normal')
    await db.sets.add({workoutId:r.workout,exerciseId:r.exercise,ts:r.ts,type:'normal',weight,reps:r.reps,prs})
    return true
   })
   if(added)setLocal('draft.'+r.workout+'.'+r.exercise,{w:'',r:'',t:'normal'})
   await native.ack({ts:r.ts})
  }
 }).catch(e=>console.warn('Live set sync failed',e))
 return queue
}
export function listenLive(){
 if(!supported())return
 const h=native.addListener('recorded',()=>void readLiveSets())
 return ()=>{void h.then(x=>x.remove())}
}
export async function refreshLive(enabled:boolean,total:number,hiddenFor:number,unit:Unit){
 if(!supported())return
 await readLiveSets()
 const w=await db.workouts.filter(w=>!w.endedAt).first()
 const entries=w?await db.sets.where('workoutId').equals(w.id!).toArray():[]
 const last=entries.sort((a,b)=>b.ts-a.ts)[0]
 if(!enabled||!w||!last||last.ts===hiddenFor||Date.now()-last.ts>=3600000)return native.sync({last:0})
 const ex=await db.exercises.get(last.exerciseId)
 if(!ex)return native.sync({last:0})
 let isPaired=false
 try{isPaired=!!JSON.parse(localStorage.getItem('pair.'+w.id)??'{}')[last.exerciseId]}catch{}
 const canLog=!isPaired&&ex.load!=='bodyweight'&&last.type==='normal'&&!last.parent
 return native.sync({last:last.ts,seconds:total,unit,workout:w.id,exercise:last.exerciseId,
   label:t(ex.name),weight:Number(fmtW(last.weight,unit)),reps:last.reps,canLog,
   count:entries.filter(s=>s.exerciseId===ex.id&&s.type!=='warmup'&&!s.parent).length,
   done:t('Rest done'),next:t('Time for your next set.'),log:t('Log'),rest:t('Rest')})
}

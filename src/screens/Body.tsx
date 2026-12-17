import { featureUsed } from '../usage';
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useLocal } from '../store';
import { t,locale } from '../i18n';
import { DAY, fmtAgo, fmtHours, muscleStats, type MuscleStat } from '../calc';
import { MUSCLES, MUSCLE_IDS, VOLUME_TARGET, volumeBand } from '../science';
import type { Muscle } from '../types';
import { BodyMap, heat, type MapMode, MiniBody, bestView, type BodyView } from '../components/BodyMap';


import {Icon} from '../components/Icon'
import {PaintWorkspace} from '../components/MuscleEditor'
import {Sheet} from '../components/Sheet'

const RANGES = [7, 28, 90] as const;

export function BodyScreen() {
  const [mode, setMode] = useLocal<MapMode>('body.mode', 'fatigue');
  const [range, setRange] = useLocal<number>('body.range', 7);
  const [sel, setSel] = useLocal<Muscle | null>('body.sel', null);

  const [days,setDays]=useState(0)
  const [timeOpen,setTimeOpen]=useState(false)
  const [tick, refresh] = useState(0);
  useEffect(()=>{
    const update=()=>{if(!document.hidden)refresh(n=>n+1)}
    const timer=window.setInterval(update,60000)
    document.addEventListener('visibilitychange',update)
    window.addEventListener('pageshow',update)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);window.removeEventListener('pageshow',update)}
  },[])
  const data = useLiveQuery(async () => {
    const now=Date.now()-days*DAY;
    const since = now - Math.max(range, 14) * DAY;
    const [sets, exs] = await Promise.all([db.sets.where('ts').above(since).toArray(), db.exercises.toArray()]);
    const exMap = new Map(exs.map((e) => [e.id!, e]));
    return { stats: muscleStats(sets, exMap, now, range), exMap };
  }, [range,tick,days]);


  const [paint,setPaint]=useState(false)
  const [aim,setAim]=useState<{view:BodyView}>()
  const [hover,setHover]=useState<Muscle|null>(null)
  const [hint,setHint]=useState(false)
  const [saved,setSaved]=useState(false)
  const [mobile,setMobile]=useState(innerWidth<900)
  useEffect(()=>{
    const resize=()=>setMobile(innerWidth<900)
    window.addEventListener('resize',resize)
    return ()=>window.removeEventListener('resize',resize)
  },[])
  useEffect(()=>{
    if(!saved)return
    const id=setTimeout(()=>setSaved(false),2000)
    return ()=>clearTimeout(id)
  },[saved])
  if (!data) return <div className="screen" />;
  const { stats, exMap } = data;

  // Volume colour: 0 → 20+ sets/week maps onto the full ramp.
  const value = (s: MuscleStat) => (mode === 'fatigue' ? s.fatigue : Math.min(1, s.perWeek / VOLUME_TARGET.max));
  const values = Object.fromEntries(MUSCLE_IDS.map((m) => [m, value(stats[m])])) as Record<Muscle, number>;
  const sorted = [...MUSCLE_IDS].sort((a, b) => value(stats[b]) - value(stats[a]));
  const s = sel ? stats[sel] : null;


  const isFatigue=mode==='fatigue'
  const val=(m:Muscle)=>isFatigue?Math.round(stats[m].fatigue*100)+'%':stats[m].perWeek.toFixed(1)
  const detail=s&&sel?<MuscleDetail key={sel} days={days} m={sel} s={s} mode={mode} range={range} exName={id=>t(exMap.get(id)?.name??'?')} onClose={()=>setSel(null)}/>:null
  const info=isFatigue?t('Fatigue rises with each hard set and fades over ~2–3 days (longer after sets to failure). It is a guide built from recovery research, not a measurement.'):t('Synergist sets count as half. 10–20 hard sets per muscle per week is the best-supported range for growth.')
  return <div className="atlas">
   {paint?<PaintWorkspace exercises={Array.from(exMap.values())} onClose={done=>{setPaint(false);setSaved(done);setSel(null)}}/>:<>
    <div className="page-title atlas-title">
      <h1>{t('Body map')}</h1>
      <div className="rocker modes">
        <span className="slide" style={{transform:'translateX('+(isFatigue?0:100)+'%)'}}/>
        <button aria-pressed={isFatigue} onClick={()=>setMode('fatigue')}><Icon name="pulse" size={18}/>{t('Fatigue')}</button>
        <button aria-pressed={!isFatigue} onClick={()=>setMode('volume')}><Icon name="bars" size={17}/>{t('Volume')}</button>
      </div>
      <button className="btn primary paint-action" onClick={()=>{featureUsed('paint');setPaint(true);setSel(null);setHover(null)}}><Icon name="brush" size={19}/>{t('Paint muscles')}</button>
    </div>
    <div className={"atlas-grid "+(timeOpen?"with-time":"")}>
     <div className="studio"><BodyMap aim={aim} values={values} selected={sel} onHover={setHover} describe={val} onSelect={m=>{setHover(null);setSel(m===sel?null:m)}}/>
     <button className="history-toggle" aria-label={t("History")} aria-pressed={timeOpen} onClick={()=>{if(!timeOpen)featureUsed('timeline');setTimeOpen(!timeOpen);setDays(0)}}><Icon name="history" size={18}/>{days?new Date(Date.now()-days*DAY).toLocaleDateString(locale,{month:"short",day:"numeric"}):t("Today")}</button>
      {timeOpen&&<div className="time-slider"><span>{t("{n}d ago",{n:30})}</span><input type="range" aria-label={t("History")} min="0" max="30" value={30-days} onChange={e=>setDays(30-Number(e.target.value))}/><span>{t("Today")}</span></div>}
     </div>
     <div className="reading">
      {detail&&!mobile?<div className="focus-sheet">{detail}</div>:<>
       <div className="read-head">
        <div className="row-between"><h2>{isFatigue?t('Estimated fatigue'):t('Training volume')}</h2>
         <button className="icon-btn" aria-label={t('Guide')} aria-expanded={hint} onClick={()=>setHint(!hint)}><Icon name="info" size={19}/></button>
        </div>
        {hint&&<p className="fine">{info}</p>}
        {!isFatigue&&<div className="days">{RANGES.map(n=><button key={n} aria-pressed={n===range} onClick={()=>setRange(n)}>{t('{n} days',{n})}</button>)}</div>}
        <div className="key-track" style={{background:'linear-gradient(90deg,'+[0,.2,.4,.6,.8,1].map(heat).join(',')+')'}}/>
        <div className="key-names">{(isFatigue?[t('Fresh'),t('Worked'),t('Fatigued')]:['0','5','10','15',t('20+ sets/wk')]).map(label=><span key={label}>{label}</span>)}</div>
       </div>
       <div className="read-list" key={mode+range}>
        {sorted.map(m=>{
          const st=stats[m]
          return <button key={m} className={'reading-row '+(hover===m?'hot':'')} onClick={()=>{setAim({view:bestView(m)});setSel(m)}}>
           <span className="cropped"><MiniBody muscles={[m]} crop/></span>
           <span className="read-name">{t(MUSCLES[m].name)}<small>{isFatigue?(st.readyInHours>0?t('Ready in {time}',{time:'~'+st.readyInHours+'h'}):t('Fresh')):t(volumeBand(st.perWeek).label)}</small></span>
           <span className="read-gauge"><i style={{width:(values[m]*100)+'%',background:heat(Math.max(.32,values[m]))}}/></span>
           <b>{val(m)}</b><Icon name="chevron" size={15}/>
          </button>
        })}
        <p className="fine">{info}</p>
       </div>
      </>}
     </div>
    </div>
    {mobile&&detail&&<Sheet onClose={()=>setSel(null)}>{detail}</Sheet>}
   </>}
   {saved&&<div className="toast" role="status"><Icon name="check" size={18}/>{t('Exercise saved')}</div>}
  </div>
}

function MuscleDetail({ days,m, s, mode, range, exName, onClose }: { days:number; m: Muscle; s: MuscleStat; mode: MapMode; range: number; exName: (id: number) => string; onClose: () => void }) {
  const band = volumeBand(s.perWeek);
  const tips: string[] = [];
  if(s.lastTs) tips.push(t('Fatigue rises with each hard set and fades over ~2–3 days (longer after sets to failure). It is a guide built from recovery research, not a measurement.'));
  if (!s.lastTs) tips.push(t('No sets logged for this muscle in the last {n} days.', { n: Math.max(range, 14) }));

  return (
    <section className="card muscle-detail">
      <div className="row-between">
        <h3>{t(MUSCLES[m].name)}</h3>
        <button className="btn ghost sm" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
      <div className="tiles three">
        <div className={`tile ${mode === 'fatigue' ? 'hl' : ''}`}>
          <small>{t('Fatigue')}</small>
          <b>{Math.round(s.fatigue * 100)}%</b>
        </div>
        <div className="tile">
          <small>{t('Estimated recovery')}</small>
          <b>{s.readyInHours > 0 ? '~'+s.readyInHours+'h' : t('Fresh')}</b>
        </div>
        <div className={`tile ${mode === 'volume' ? 'hl' : ''}`}>
          <small>{t('Sets / wk')}</small>
          <b>{s.perWeek.toFixed(1)}</b>
        </div>
      </div>
      <div className="kv">
        <span>{t('Volume band')}</span>
        <b className={`band b${band.tone}`}>{t(band.label)}</b>
      </div>
      <div className="kv">
        <span>{t('Last trained')}</span>
        <b>{fmtAgo(s.lastTs,Date.now()-days*DAY)}</b>
      </div>
      <div className="kv">
        <span>{t('Sessions, last 7 days')} · {t('Primary')}</span>
        <b>{s.sessions7}</b>
      </div>
      {s.top.length > 0 && (
        <div className="kv col">
          <span>{t('Main exercises (last {n} days)', { n: range })}</span>
          <div className="mini-chips">
            {s.top.map((x) => (
              <span key={x.exerciseId}>
                {exName(x.exerciseId)} · {x.sets % 1 ? x.sets.toFixed(1) : x.sets}
              </span>
            ))}
          </div>
        </div>
      )}
      <ul className="tips">
        {tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </section>
  );
}

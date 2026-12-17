import {useRef,useLayoutEffect,useState,type PointerEvent} from 'react'
import {t} from '../i18n'
import {useLocal} from '../store'
import {MUSCLES} from '../science'
import type {Muscle} from '../types'
import {Icon} from './Icon'
import {names} from './figure'
import {sculpt,type Pose} from './sculpt'
import shapes from './flat.json'
import details from './details.json'

export type BodyView='front'|'side'|'back'
export type MapMode='fatigue'|'volume'
const views:BodyView[]=['front','side','back']
const angle={front:0,side:Math.PI/2,back:Math.PI}
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
const colors=[[84,95,113],[31,70,151],[26,107,247],[31,165,255],[89,211,255],[206,246,255]]
export function heat(v:number){
 const j=clamp(v,0,1)*5,i=Math.min(4,Math.floor(j))
 return '#'+colors[i].map((c,l)=>Math.round(c+(colors[i+1][l]-c)*(j-i)).toString(16).padStart(2,'0')).join('')
}
export function bestView(m:Muscle):BodyView{
 return ['rearDelts','traps','upperBack','lats','lowerBack','glutes','hamstrings','calves','triceps'].includes(m)?'back':['abductors','sideDelts','brachioradialis'].includes(m)?'side':'front'
}
type FlatProps={view:BodyView,palette:string[],focus?:Muscle|null}
function Flat({view,palette,focus}:FlatProps){
 return <g fillRule="evenodd" strokeLinecap="round" strokeLinejoin="round">
 {Object.entries(shapes[view]).map(([m,d])=>{
  const tag=names.indexOf(m)
  return <path key={m} data-muscle={tag>0&&tag<21?m:undefined} d={d} fill={palette[Math.max(0,tag)]} stroke={m===focus?'#def6ff':'var(--cut)'} strokeWidth={m===focus?5:3}/>
 })}
 <path d={details[view]} fill="none" stroke="var(--cut)" strokeWidth="3" opacity=".58" pointerEvents="none"/>
 </g>
}
export function MiniBody({muscles,crop=false}:{muscles:Muscle[],crop?:boolean}){
 const view=muscles.length===1?bestView(muscles[0]):muscles.filter(m=>bestView(m)==='back').length>muscles.length*.5?'back':'front'
 const lower=muscles.some(m=>['quads','glutes','adductors','abductors','calves','hamstrings'].includes(m))
 const box=!crop?'0 5 600 990':lower?(muscles[0]==='calves'?'120 645 360 360':'110 360 380 380'):'45 73 510 510'
 return <svg className="mini-body" aria-hidden="true" viewBox={box}>
 <Flat view={view} palette={names.map((m,i)=>muscles.includes(m as Muscle)?'var(--mark)':i===21?'var(--cut)':'var(--model)')}/>
 </svg>
}
type Props={
 values:Partial<Record<Muscle,number>>,selected:Muscle|null,onSelect:(m:Muscle)=>void,
 color?:(m:Muscle,v:number)=>string,storeKey?:string,aim?:{view:BodyView},onHover?:(m:Muscle|null)=>void,
 describe?:(m:Muscle)=>string
}
export function BodyMap({values,selected,onSelect,storeKey='body.view',color=(_,v)=>heat(v),aim,onHover,describe}:Props){
 const [dimension,setDimension]=useLocal<'3D'|'2D'>('body.dimension','3D')
 const [view,setView]=useLocal<BodyView>(storeKey,'front')
 const [zoom,setZoom]=useState(1)
 const [drag,setDrag]=useState(false)
 const [aligned,setAligned]=useState(true)
 const [hover,setHover]=useState<Muscle|null>(null)
 const [tip,setTip]=useState([0,0])
 const [flash,setFlash]=useState('')
 const node=useRef<HTMLCanvasElement>(null)
 const frame=useRef<HTMLDivElement>(null)
 const render=useRef<ReturnType<typeof sculpt>>()
 const pose=useRef<Pose>({yaw:angle[view],zoom:1,offset:0})
 const flat=dimension==='2D'
 const anim=useRef(0),tween=useRef(0),msg=useRef(0)
 const input=useRef<{x:number,y:number,start:Pose,moved:boolean,id:number,tag:Muscle|null}>()
 const palette=names.map((m,i)=>i===0?'#818b9b':i===21?'#313b4c':color(m as Muscle,values[m as Muscle]??0))
 const paint=storeKey!=='body.view'
 const state=useRef({palette,focus:hover||selected})
 const fromPalette=useRef(palette)
 state.current={palette,focus:hover||selected}
 function draw(moving=false){render.current?.draw(pose.current,state.current.palette,state.current.focus,moving)}
 function move(next:Pose){
  cancelAnimationFrame(anim.current);cancelAnimationFrame(tween.current)
  const start=pose.current,begin=performance.now(),duration=reduced()?0:390
  function tick(time:number){
   const t=duration===0?1:clamp((time-begin)/duration,0,1),k=1-(1-t)**3.5
   pose.current={yaw:start.yaw+(next.yaw-start.yaw)*k,zoom:start.zoom+(next.zoom-start.zoom)*k,offset:start.offset+(next.offset-start.offset)*k}
   draw(t<1)
   if(t<1)anim.current=requestAnimationFrame(tick)
   else setAligned(Math.abs(Math.sin(next.yaw))<.01)
  }
  anim.current=requestAnimationFrame(tick)
 }
 function face(target:BodyView,reset=false){
  setView(target)
  if(flat)return
  setAligned(false)
  const p=pose.current,delta=angle[target]-p.yaw
  if(reset)setZoom(1)
  move({...p,yaw:p.yaw+Math.atan2(Math.sin(delta),Math.cos(delta)),...(reset?{zoom:1,offset:0}:{})})
 }
 useLayoutEffect(()=>{
  if(!aim)return
  face(aim.view,true)
 },[aim])
 useLayoutEffect(()=>{
  if(flat)return
  const c=node.current!
  render.current=sculpt(c)
  pose.current={yaw:angle[view],zoom:1,offset:0}
  draw()
  const observer=new ResizeObserver(()=>draw())
  observer.observe(c)
  return ()=>{cancelAnimationFrame(anim.current);cancelAnimationFrame(tween.current);observer.disconnect();render.current=undefined}
 },[dimension])
 useLayoutEffect(()=>{
   const prev=fromPalette.current
   fromPalette.current=palette
   if(flat || paint || reduced() || prev.join('')===palette.join('')){draw();return}
   const begin=performance.now()
   let request=0
   function blend(time:number){
     const u=clamp((time-begin)/240,0,1)
     if(u===1||input.current){draw();return}
     const mix=u*u*(3-2*u)
     const ramp=palette.map((hex,i)=>'#'+[1,3,5].map(k=>{
       const a=parseInt(prev[i].slice(k,k+2),16),b=parseInt(hex.slice(k,k+2),16)
       return Math.round(a+(b-a)*mix).toString(16).padStart(2,'0')
     }).join(''))
     render.current?.draw(pose.current,ramp,state.current.focus,true)
     request=requestAnimationFrame(blend)
   }
   request=requestAnimationFrame(blend)
   return ()=>cancelAnimationFrame(request)
 },[palette.join(''),flat])
 useLayoutEffect(()=>{draw()},[selected,hover])
 useLayoutEffect(()=>()=>clearTimeout(msg.current),[])
 function changeZoom(delta:number){
  const z=clamp(zoom+delta,1,2.5)
  const p=pose.current
  setZoom(z)
  move({...p,zoom:z,offset:z===1?0:p.zoom===1?.195*(z-1):clamp(p.offset,-(z-1)*.5,(z-1)*.5)})
 }
 function hit(e:PointerEvent<HTMLDivElement>){
  if(!flat)return render.current?.hit(e.clientX,e.clientY)??null
  const el=document.elementFromPoint(e.clientX,e.clientY) as SVGElement|null
  return el?.dataset?.muscle as Muscle||null
 }
 function audition(m:Muscle|null){setHover(m);onHover?.(m)}
 function start(e:PointerEvent<HTMLDivElement>){
  if(!e.isPrimary||e.button!==0)return
  cancelAnimationFrame(anim.current)
  e.currentTarget.setPointerCapture(e.pointerId)
  input.current={x:e.clientX,y:e.clientY,start:{...pose.current},moved:false,id:e.pointerId,tag:hit(e)}
 }
 function traveling(e:PointerEvent<HTMLDivElement>){
  const down=input.current
  if(!down){
   if(e.pointerType==='mouse'){
    let muscle=hit(e)
    audition(muscle)
    if(muscle){
     const r=e.currentTarget.getBoundingClientRect()
     setTip([clamp(e.clientX-r.left,80,r.width-80),e.clientY-r.top])
    }
   }
   return
  }
  if(down.id!==e.pointerId)return
  const dx=e.clientX-down.x,dy=e.clientY-down.y
  if(!down.moved&&dx*dx+dy*dy<36)return
  if(!down.moved){down.moved=true;setDrag(true);audition(null);if(!flat)setAligned(false)}
  if(flat)return
  const h=e.currentTarget.clientHeight
  const limit=(down.start.zoom-1)*.51
  pose.current={...down.start,yaw:down.start.yaw+dx*5.6/h,offset:clamp(down.start.offset+dy/h,-limit,limit)}
  cancelAnimationFrame(tween.current)
  tween.current=requestAnimationFrame(()=>draw(true))
 }
 function end(e:PointerEvent<HTMLDivElement>,cancelled=false){
  const down=input.current
  if(!down||down.id!==e.pointerId)return
  input.current=undefined
  setDrag(false);cancelAnimationFrame(tween.current)
  if(down.moved){
   if(flat){
    const dx=down.x-e.clientX
    if(!cancelled&&Math.abs(dx)>38)face(views[(views.indexOf(view)+(dx>0?1:2))%3])
   }else{
    const cos=Math.cos(pose.current.yaw)
    setView(cos>.69?'front':cos<-.69?'back':'side')
    draw()
   }
  }else if(!cancelled&&down.tag){
   const m=down.tag
   onSelect(m);audition(null)
   if(paint){
    clearTimeout(msg.current);setFlash(t(MUSCLES[m].name))
    msg.current=window.setTimeout(()=>setFlash(''),1100)
   }
  }
 }
 const callout:Muscle=view==='back'?'traps':'chest'
 return <div className={'stage '+(flat?'flat ':'')+(paint?'painting ':'')+(zoom>1?'zoomed':'')}>
   <div className="grid-lines" aria-hidden="true"/>
   <div className="rulers" aria-hidden="true"/>
   <div className="base" aria-hidden="true"><svg viewBox="0 0 300 42" fill="none">
     <ellipse cx="150" cy="21" rx="147" ry="20"/><ellipse cx="150" cy="21" rx="125" ry="16" strokeDasharray="1 5"/>
     <path d="M0 21h11m278 0h11M142 41h16" strokeWidth="2"/>
    </svg></div>
   <div ref={frame} className={'viewport '+(drag?'moving':hover?'over':'')} style={{touchAction:zoom>1?'none':'pan-y'}}
     onPointerDown={start} onPointerMove={traveling} onPointerUp={end} onPointerCancel={e=>end(e,true)} onPointerLeave={()=>audition(null)}
     onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();face(views[(views.indexOf(view)+(e.key==='ArrowRight'?1:2))%3])}}}
     role="img" tabIndex={0} aria-label={t('Muscle map, {view} view',{view:t(view)})}>
    {flat?<svg key={view} viewBox="0 0 600 1000" className="flat-figure"><Flat view={view} palette={palette} focus={hover||selected}/></svg>:<canvas ref={node} className="sculpt"/>}
    {hover&&!drag&&<span className="hit-tip" style={{left:tip[0],top:tip[1]}}>{t(MUSCLES[hover].name)} {describe?.(hover)}</span>}
   </div>
   {!paint&&describe&&view!=='side'&&(flat||aligned)&&!drag&&zoom===1&&!selected&&!!values[callout]&&
    <div className={'pointer-note '+(hover?'hidden':'')+' '+view}>
     <div className="pointer-at">
      <svg viewBox="0 0 110 48" fill="none" preserveAspectRatio="none" aria-hidden="true"><path d="M0 48 48 1H110" stroke="currentColor" vectorEffect="non-scaling-stroke"/></svg>
      <i/><button title={t('Tap a muscle for details')} onClick={()=>onSelect(callout)}><span>{t(MUSCLES[callout].name)}</span><b>{describe(callout)}</b><Icon size={14} name="chevron"/></button>
     </div>
    </div>}
   <div className="rocker dims">
     {(['3D','2D'] as const).map(d=><button key={d} aria-pressed={d===dimension} onClick={()=>{if(d===dimension)return;setDimension(d);setAligned(true);setZoom(1);audition(null)}}><Icon name={d==='3D'?'cube':'plane'} size={17}/>{d}</button>)}
   </div>
   {!flat&&<div className="scale-buttons">{[1,-1,0].map(n=>{
     const label=t(n===1?'Zoom in':n===-1?'Zoom out':'Reset view')
     return <button aria-label={label} title={label} key={n} disabled={n===1?zoom>=2.5:n===-1?zoom<=1:false} onClick={()=>n===0?face('front',true):changeZoom(.5*n)}><Icon name={n===1?'plus':n===-1?'minus':'reset'} size={18}/></button>
   })}</div>}
   <div className="stage-bottom">
    <div className="rocker faces" role="group" aria-label={t('Body view')}>
     <span className="slide" style={{transform:'translateX('+views.indexOf(view)*100+'%)'}}/>
     {views.map(v=><button key={v} aria-pressed={v===view} onClick={()=>face(v)}>{t(v)}</button>)}
    </div>
   </div>
   <div className="rotate-note"><Icon name="spin" size={19}/>{t(flat?'Swipe to turn':zoom>1?'Drag to move':'Drag to rotate')}</div>
   {flash&&<div className="paint-flash" role="status">{flash}</div>}
 </div>
}

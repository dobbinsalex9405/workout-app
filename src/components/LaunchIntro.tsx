import {useEffect,useRef} from 'react'

// Skippable, deterministic launch mark. Only runs on cold launch.
export function LaunchIntro({onDone}:{onDone:()=>void}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const c=ref.current!,g=c.getContext('2d')!,dpr=Math.min(2,window.devicePixelRatio||1)
  const w=c.clientWidth,h=c.clientHeight
  c.width=w*dpr;c.height=h*dpr
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const start=performance.now(),end=reduce?470:1820
  const mark=new Path2D('M0 250 97 0H177L199 121 300 0H390L294 250H214L260 135 154 250 126 129 80 250Z')
  let raf=0
  function frame(now:number){
   const ms=now-start,t=reduce?1380:ms,unit=Math.min(w/440,h/650,1.65)
   const clip=(v:number)=>Math.min(1,Math.max(0,v))
   const k=clip(t/555),impact=Math.max(0,(t-555)/1000)
   g.setTransform(dpr,0,0,dpr,0,0)
   g.globalAlpha=1
   g.fillStyle='#080b10';g.fillRect(0,0,w,h)
   g.translate(w/2,h/2-32*unit)
   g.scale(unit,unit)
   const heat=t<555?0:Math.exp(-4*impact)
   const aura=g.createRadialGradient(0,0,0,0,0,280)
   aura.addColorStop(0,'rgba(17,106,255,'+(k*.38)+')')
   aura.addColorStop(1,'#040a1300')
   g.fillStyle=aura;g.fillRect(-310,-310,620,620)
   g.save()
   const size=.42+.17*(1-k)**3
   g.scale(size,size)
   g.translate(-195,-125)
   for(let i=0;i<2;i++){
    g.save()
    g.translate((i?1:-1)*145*(1-k*k),0)
    g.beginPath();g.rect(i?195:-50,-60,245,390);g.clip()
    g.globalAlpha=clip(k*3)
    const steel=g.createLinearGradient(75,-5,230,260)
    steel.addColorStop(0,'#eaf8ff');steel.addColorStop(.2,'#7abdff')
    steel.addColorStop(.49,'#338aff');steel.addColorStop(.51,'#1755d1');steel.addColorStop(.92,'#488dff');steel.addColorStop(1,'#9ceaff')
    g.fillStyle=steel;g.fill(mark);g.strokeStyle='#b9dfff';g.lineWidth=2;g.stroke(mark)
    g.clip(mark)
    g.globalAlpha=.12
    for(let y=0;y<260;y+=2){g.fillStyle=y%8?'#08173a':'#fff';g.fillRect(0,y,410,1)}
    g.globalAlpha=1
    const x=impact*860-200
    const sheen=g.createLinearGradient(x,0,x+135,38)
    sheen.addColorStop(0,'#ffffff00');sheen.addColorStop(.5,'#f2ffffbb');sheen.addColorStop(1,'#ffffff00')
    g.fillStyle=sheen;g.fillRect(0,-10,400,280)
    g.restore()
   }
   g.restore()
   if(t>=555&&!reduce){
    const flash=g.createRadialGradient(0,0,0,0,0,150)
    flash.addColorStop(0,'rgba(255,247,220,'+heat+')');flash.addColorStop(1,'#ff701200')
    g.fillStyle=flash;g.fillRect(-150,-150,300,300)
    g.save()
    g.globalCompositeOperation='lighter'
    for(let i=0;i<89;i++){
      const a=i*2.39996,v=190+(i*151%535),d=(1-Math.exp(-impact*2.1))/2.1
      const x=Math.cos(a)*v*d,y=Math.sin(a)*v*.61*d+170*impact*impact-60*impact
      g.globalAlpha=clip(1-impact*(1.1+i%8*.11))
      g.lineWidth=1+i%3*.36;g.strokeStyle=i%4===0?'#a3dcff':i%3?'#ff812c':'#ffd79c'
      g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*v*.022*heat,y+(Math.sin(a)*v*.012+7*impact)*Math.exp(-impact*2));g.stroke()
    }
    g.restore()
   }
   g.globalAlpha=clip((t-630)/330)
   g.transform(1,0,-.16,1,15,0)
   g.font='900 36px Inter, sans-serif';g.textAlign='center';g.fillStyle='#f5f8ff'
   g.fillText('MYOFORGE',0,109-14*clip((t-630)/330))
   c.style.opacity=String(clip((end-ms)/245))
   if(ms<end)raf=requestAnimationFrame(frame);else onDone()
  }
  raf=requestAnimationFrame(frame)
  const timeout=setTimeout(onDone,end+450)
  return ()=>{cancelAnimationFrame(raf);clearTimeout(timeout)}
 },[onDone])
 return <canvas className="launch-intro" style={{width:'100%',height:'100%'}} aria-label="MyoForge" ref={ref} onClick={onDone}/>
}

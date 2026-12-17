import {bytes,names} from './figure'
import type {Muscle} from '../types'
// A small orthographic renderer. The depth result doubles as a pixel-accurate hit map.
let shape: ReturnType<typeof unpack> | undefined
function unpack(){
 const raw = new DataView(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)).buffer)
 const N=raw.getUint32(0,true), T=raw.getUint32(4,true)
 const pts=new Float32Array(N*7), idx=new Uint16Array(3*T), ids=new Uint8Array(T)
 let b=8
 for(let i=0;i<N;i++,b+=10){
  for(let j=0;j<3;j++){pts[i*7+j]=raw.getInt16(b+2*j,true)/30000; pts[i*7+3+j]=raw.getInt8(b+6+j)/127}
  pts[i*7+6]=raw.getUint8(b+9)/255
 }
 for(let i=0;i<T;i++,b+=7){
  for(let j=0;j<3;j++)idx[3*i+j]=raw.getUint16(b+2*j,true)
  ids[i]=raw.getUint8(b+6)
 }
 return {N,T,pts,idx,ids}
}
export type Pose={yaw:number,zoom:number,offset:number}
export function sculpt(canvas:HTMLCanvasElement){
 const {N,T,pts,idx,ids}=shape??(shape=unpack())
 const ctx=canvas.getContext('2d',{alpha:true})!
 const v=new Float32Array(5*N)
 let w=0,h=0,z:Float32Array,id:Uint8Array,im:ImageData
 function draw({yaw,zoom,offset}:Pose,palette:string[],focus:string|null,moving=false){
  let high=moving?1:Math.max(2,Math.min(3,window.devicePixelRatio))
  const W=canvas.clientWidth,H=canvas.clientHeight
  if(!(W&&H))return
  high=Math.min(high,(moving?680:1440)/H)
  const width=Math.round(W*high),height=Math.round(H*high)
  if(width!==w||height!==h){
    canvas.width=w=width;canvas.height=h=height
    im=ctx.createImageData(w,h)
    z=new Float32Array(w*h);id=new Uint8Array(w*h)
  }
  const col=palette.map(hex=>[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)])
  const selected=focus?names.indexOf(focus):-1
  const px=im.data, scale=Math.min(h*.5,w*.83)*zoom, co=Math.cos(yaw),sn=Math.sin(yaw)
  z.fill(-10); id.fill(255);px.fill(0)
  for(let i=0;i<N;i++){
    let j=7*i,k=5*i
    const x=pts[j],y=pts[j+1],d=pts[j+2]
    v[k]=w*.5+(x*co+d*sn)*scale
    v[k+1]=h*(.5+offset)-y*scale
    v[k+2]=d*co-x*sn
    const nx=pts[j+3]*co+pts[j+5]*sn,ny=pts[j+4],nz=pts[j+5]*co-pts[j+3]*sn,ao=pts[j+6]
    const key=Math.max(0,-.54*nx+.76*ny+.37*nz), fill=Math.max(0,.8*nx+.3*ny+.21*nz)
    const rim=Math.pow(Math.max(0,1-Math.abs(nz)),2.6)
    const spec=Math.pow(Math.max(0,-.4*nx+.525*ny+.75*nz),12)
    const edge=Math.pow(Math.max(0,.89*nx+.45*ny-.03*nz),5)
    v[k+3]=(.31+.72*key+.28*fill+.12*nz)*ao**1.65
    v[k+4]=(rim*60+spec*38+edge*57)*ao*ao
  }
  for(let j=0;j<T;j++){
    const a=5*idx[3*j],b=5*idx[3*j+1],c=5*idx[3*j+2]
    const x=v[a],y=v[a+1],u=v[b]-x,e=v[b+1]-y,f=v[c]-x,g=v[c+1]-y
    const denom=u*g-e*f
    if(denom>=-.0001)continue
    const inv=1/denom,l=Math.max(0,Math.ceil(x+Math.min(0,u,f))),r=Math.min(w-1,Math.floor(x+Math.max(0,u,f)))
    const top=Math.max(0,Math.ceil(y+Math.min(0,e,g))),bottom=Math.min(h-1,Math.floor(y+Math.max(0,e,g)))
    const tag=ids[j],albedo=col[tag], shine=tag===selected?1.19:1
    for(let yy=top;yy<=bottom;yy++) for(let xx=l;xx<=r;xx++){
      let A=((xx-x)*g-(yy-y)*f)*inv,B=((yy-y)*u-(xx-x)*e)*inv,C=1-A-B
      if(A<0||B<0||C<0)continue
      const m=yy*w+xx,depth=C*v[a+2]+A*v[b+2]+B*v[c+2]
      if(depth<z[m])continue
      id[m]=tag;z[m]=depth
      const light=(C*v[a+3]+A*v[b+3]+B*v[c+3])*shine, glint=C*v[a+4]+A*v[b+4]+B*v[c+4]
      px[4*m]=light*albedo[0]+glint*.81; px[4*m+1]=light*albedo[1]+glint*.91; px[4*m+2]=light*albedo[2]+glint*1.09
      px[4*m+3]=255
    }
  }
  for(let i=w;i<id.length-w;i++){
    const tag=id[i]
    if(tag===255)continue
    if(id[i-1]!==tag||id[i+1]!==tag||id[i-w]!==tag||id[i+w]!==tag){
      const m=4*i
      if(tag===selected||selected===id[i-1]||selected===id[i+1]||selected===id[i+w]||selected===id[i-w]){
       px[m]=201; px[m+1]=236;px[m+2]=255
      }else if(id[i-1]!==255&&id[i+1]!==255&&id[i-w]!==255&&id[i+w]!==255){
       const darken=moving?.82:.53
       px[m]*=darken;px[m+1]*=darken;px[m+2]*=darken
      }
    }
  }
  ctx.putImageData(im,0,0)
 }
 return {draw,hit(clientX:number,clientY:number){
   const r=canvas.getBoundingClientRect()
   const x=Math.floor((clientX-r.left)*w/r.width),y=Math.floor((clientY-r.top)*h/r.height)
   if(!id||x<0||x>=w||y<0||y>=h)return null
   const tag=id[y*w+x];return tag>0&&tag<21?names[tag] as Muscle:null
 }}
}

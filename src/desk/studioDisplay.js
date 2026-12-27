import { texture } from './surface.js'
import { roundedRect } from '../canvasCompat.js'

// Original desktop and packaging thumbnails. Draw once at the aspect ratio
// of the bedroom panel, independent of the browser's font or network state.
export function studioDisplay() {
  return texture(1152,516,ctx=>{
    function box(x,y,w,h,fill,r=0) {
      ctx.fillStyle=fill
      if (!r) return ctx.fillRect(x,y,w,h)
      ctx.beginPath()
      roundedRect(ctx,x,y,w,h,r)
      ctx.fill()
    }
    function label(text,x,y,size,color='#16233a',weight=500) {
      ctx.font=weight+' '+size+'px "Segoe UI",Arial,sans-serif'
      ctx.fillStyle=color
      ctx.fillText(text,x,y)
    }
    function gradient(x,y,w,h,...stops) {
      const g=ctx.createLinearGradient(x,y,x+w,y+h)
      stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color))
      return g
    }
    function folder(x,y,s=1) {
      box(x,y,31*s,22*s,'#f1a825',3*s)
      box(x,y-3*s,14*s,6*s,'#f1a825',2*s)
      box(x+2*s,y+3*s,27*s,12*s,'#fcfcfb')
      box(x,y+6*s,31*s,16*s,gradient(x,y,0,16*s,'#ffe48f','#ffbe39'),2*s)
    }
    // A folded blue ribbon, with a pale rim along each turn.
    box(0,0,1152,516,gradient(145,0,700,542,'#a7ddff','#568fe6','#2337a2'))
    for (let i=0;i<8;i++) {
      const x=73+i*43, y=445-i*21
      ctx.beginPath()
      ctx.moveTo(x-42,510)
      ctx.bezierCurveTo(x-61,y-105,x+194,y+54,x+149,y-135)
      ctx.bezierCurveTo(x+78,y-364,x+236,60-i*9,x+288,78-i*8)
      ctx.bezierCurveTo(x+376,122-i*10,x+430,140,x+558,11-i*11)
      ctx.lineTo(1194,-28)
      ctx.lineTo(1194,519)
      ctx.closePath()
      ctx.fillStyle=gradient(x+95,80,x*.58,325,'#abf3ff','#1497ff','#0059db','#123bbc','#091583','#527aff')
      ctx.fill()
      ctx.strokeStyle='#c2f5ff96'; ctx.lineWidth=1.7; ctx.stroke()
    }
    // Pinned shortcuts stay legible at room scale.
    box(34,25,38,24,'#eff6ff',2);box(36,27,34,20,'#167ce1')
    box(49,49,8,5,'#485c7e');box(41,54,24,3,'#f6fdff')
    for (let i=0;i<3;i++) {
      if (i>0) folder(38,112+(i-1)*80)
      const title=['This PC','Studio','Photos'][i]
      ctx.textAlign='center'
      ctx.shadowColor='#123574';ctx.shadowBlur=4;ctx.shadowOffsetY=1
      label(title,53,74+i*80,13,'#fff',600)
      ctx.shadowBlur=ctx.shadowOffsetY=0
      ctx.textAlign='left'
    }

    // A project folder on the right, with art-directed previews instead
    // of downloaded screenshots or copied application icons.
    const left=533
    ctx.save()
    ctx.translate(left,60)
    ctx.shadowColor='#05165b73'; ctx.shadowBlur=24; ctx.shadowOffsetY=12
    box(0,0,550,351,'#f6f9ff',11)
    ctx.shadowBlur=ctx.shadowOffsetY=0
    box(0,0,550,60,'#dae7f8',11)
    box(9,6,184,45,'#fff',8)
    folder(20,19,.52)
    label('Packaging',47,29,14)
    label('+',212,30,21);label('−      □      ×',442,29,16)
    box(0,41,550,39,'#fff')
    label('←    →    ↑',13,66,16)
    box(104,46,291,28,'#eff4fa',6)
    label('Studio    ›    Packaging',119,65,13)
    box(402,46,138,28,'#eff4fa',6)
    label('Search',415,65,13,'#66748c')
    box(0,80,550,1,'#d1dbe8');box(121,81,429,258,'#fff')
    for (const [i,title] of ['Home','Gallery','Desktop','Downloads','Documents','Pictures'].entries()) {
      const y=106+i*30
      if(i===2) box(5,y-18,112,25,'#d7e9fc',4)
      box(15,y-11,12,12,['#6789ed','#9368ed','#0b9adb','#05ba98','#52bce0','#1594d1'][i],3)
      label(title,35,y,13)
    }
    label('Design drafts',141,113,15,'#25304c',600)
    for (let i=0;i<3;i++) {
      const x=142+132*i
      const bg=['#fce1e8','#e1ede5','#f6e1d5'][i]
      const ink=['#9d2447','#1f624e','#ad4524'][i]
      const a=['#fb92ad','#81bbab','#ff996a'][i]
      box(x,133,116,137,bg,4)
      box(x+28,242,74,4,ink+'30',2)
      box(x+49,151,39,91,gradient(x+49,151,39,0,a,bg,a))
      box(x+88,151,8,91,ink+'88')
      box(x+29,164,19,14,ink,2)
      box(x+22,178,34,65,gradient(x+22,178,34,0,a,'#fffcf8',a),6)
      label('sola',x+54,177,16,ink,600)
      label('sola',x+26,202,12,ink,600)
      for(let j=0;j<3;j++) box(x+62,225+j*4,19-j*3,1.5,ink+'88')
      label(['Rose','Mint','Apricot'][i]+'.ai',x+26,289,13)
    }
    label('3 items',13,341,12,'#5b6880')
    ctx.restore()

    // Frosted taskbar with centered Start, search and pinned apps.
    box(0,473,1152,43,'#e5f3fff2')
    for(const x of [405,418]) for(const y of [483,496]) box(x,y,11,11,'#157bee')
    box(445,480,132,29,'#fbfdff',15)
    ctx.strokeStyle='#233557';ctx.lineWidth=2;ctx.beginPath()
    ctx.arc(462,493,5.5,0,Math.PI*2);ctx.moveTo(466,497);ctx.lineTo(471,502);ctx.stroke()
    label('Search',479,500,14)
    folder(593,485,.87);box(596,510,21,3,'#147bd7',1)
    for(const [i,s] of ['Ai','Ps','W','♪'].entries()) {
      const x=636+i*39
      box(x,483,24,24,['#382006','#061f45','#266cd5','#353464'][i],5)
      label(s,x+4,501,15,['#ffb136','#59c8ff','#fff','#fff'][i],700)
    }
    label('⌃     ENG',990,501,13)
    for (let i=0;i<4;i++) box(1067+i*5,500-i*3,3,2+i*3,'#293449')
    box(1100,488,22,12,'#344568',2);box(1102,490,14,8,'#eff7ff')
    box(1123,491,2,6,'#344568')
  })
}

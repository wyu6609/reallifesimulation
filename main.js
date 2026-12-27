import {createWeather} from './weather.js';
import {createConditions} from './conditions.js';
import {createStudio} from './studio.js';
import {createDesk} from './desk.js';
import {createPortfolio} from './portfolio.js';
import {Raycaster,Vector2} from 'three';
import {createView} from './render.js';
import {bedroomDoor, closetDoor, livingStart} from './floorPlan.js';
import {stops,setup,windowPose,fridgePose,bathEntryPose,bathJambX,detailViews} from './walk.js';
import {createResident} from './resident.js';
import {createPets} from './pets.js';
import {napPreview, hutArrival} from './src/windowCat.js';
import {createLevels} from './level.js';
import {createLaundry} from './src/laundry.js';
import {createLookControls} from './src/lookControls.js';
import './src/lookControls.css';

const $=id=>document.getElementById(id);
const canvas=$('view'),load=$('load'),nav=$('navigation'),options=$('settings'),action=$('garageAction');
const outdoors=$('outdoors');
const params=new URLSearchParams(location.search);
function loading(text,percent){
  load.hidden=!text; load.style.pointerEvents=text?'auto':'none';
  if(text)load.querySelector('span').textContent=text+(percent?' · '+percent+'%':'');
}
let timeout;
function toast(message){
  if(!message)return;
  const notice=$('notice');notice.textContent=message;notice.hidden=false;
  clearTimeout(timeout);timeout=setTimeout(()=>notice.hidden=true,1450);
}
async function init(){
  const present=createConditions();
  // Weather refreshes on its own timer, independently of WebGL frames.
  const getWeather=createWeather(refreshWeather);
  let outside;
  function refreshWeather(){
    outside=getWeather();
    present(outside);
  }
  let busy=false,playing=false,continuous=false,last=0,roomID=-1,clock=0,idleTimer=0,dirty=true;
  let prepared=false;
  refreshWeather();
  const render=await createView(canvas);
  const {scene,renderer,camera}=render;
  const ray=new Raycaster(),point=new Vector2();
  function wake(){
    if(idleTimer){clearTimeout(idleTimer);idleTimer=0}
    if(!prepared||busy||document.hidden||nav.open||options.open||outdoors.open)return;
    busy=true;requestAnimationFrame(frame);
  }
  const laundry=createLaundry(scene,render.laundryDoor,matchMedia('(prefers-reduced-motion: reduce)').matches);
  const actionLabel=action.querySelector('span');
  function toggleLaundry(){
    toast(laundry.toggle(motion.pose));
    dirty=true;
    wake();
  }
  const triangle=$('playIcon').getAttribute('d');
  function tourState(state){
    playing=state;
    $('tour').querySelector('span').textContent=playing?'End tour':'Start tour';
    $('playIcon').setAttribute('d',playing?'M2 2H16V16H2Z':triangle);
    if(playing){laundry.reset();$('hint').hidden=true;look.dismissHint()}
  }
  const motion=setup(canvas,$('stick'),$('knob'),wake,tourState);
  const look=createLookControls({onChange:motion.setTouchLook});
  motion.onFirstLook(look.onTouchLook);
  motion.setDoorBlocker(laundry.blocked);
  const levels=createLevels(renderer,scene,camera,motion.pose,wake,loading,(down,rects)=>{
    motion.setBounds(rects);
    camera.near=down?.035:.028;camera.updateProjectionMatrix();
    $('tour').hidden=down;
    $('computer').hidden=down;
    action.querySelector('kbd').textContent=down?'G':'F';
    roomID=-1;last=0;dirty=true;
    canvas.focus();
  });
  loading('Preparing the apartment',60);
  await new Promise(resolve=>requestAnimationFrame(resolve));
  const resident=createResident(scene),pets=createPets(scene);
  const studio=createStudio(scene);
  const desk=createDesk(scene,wake);
  const portfolio=createPortfolio({canvas,camera,motion,wake,levels,desk});
  $('computer').onclick=()=>portfolio.open('desk');
  $('tools').insertBefore($('computer'),$('phone'));
  $('phone').insertAdjacentHTML('beforeend','<span>Phone</span>');
  function roomAt({x,y,yaw}){
    if(levels.active)return stops.length;
    const dx=Math.sin(yaw),dy=Math.cos(yaw);
    if(y<2.94&&(x>bathJambX||(dx>.67&&Math.abs(y+(bathJambX-x)*dy/dx-1.39)<.43)))return 1;
    if(x>(bedroomDoor.left+bedroomDoor.right)/2&&y>3.05){
      if(y<closetDoor.y)return 5;
      if(y<closetDoor.y+1.55&&dy<-.65){
        const atDoor=x+(closetDoor.y-y)*dx/dy;
        if(atDoor>closetDoor.left&&atDoor<closetDoor.leafLeft)return 5;
      }
      if(y>6.03&&dx<-.20&&x<2.7)return 6;
      return 4;
    }
    if(y<2.84&&dy<-.74&&x<.72)return 7;
    // The viewer may be on the kitchen side of the hall facing its closets.
    if(x>-.92&&x<.54&&y>1.94&&y<4.35&&dx>.35){
      const atClosets=y+(.54-x)*dy/dx;
      if(atClosets>1.94&&atClosets<4.32)return 0;
    }
    if(y>5.4&&x>-.99&&x<.72&&dy>.82)return 8;
    if(y>livingStart)return 3;
    if(y>2.32&&(x<-.22||dx<-.56))return 2;
    return 0;
  }
  function nearDoor(){
    const p=motion.pose;
    return p.y<1.54&&p.x<.70&&Math.cos(p.yaw)<-.39;
  }
  function frame(time){
    busy=false;
    if(document.hidden||nav.open||options.open||outdoors.open||levels.busy){last=0;return}
    const elapsed=last?time-last:0;
    const dt=elapsed?Math.min(elapsed*.001,.1):.01667;last=time;clock+=dt;
    const p=motion.pose;
    const moving=!portfolio.active&&motion.update(dt);
    const sampling=moving||levels.active;
    if(sampling||continuous)render.observe(sampling&&continuous?elapsed:0);
    continuous=sampling;
    portfolio.update(dt,playing);
    // Ease out of the close-up as soon as the viewer walks away.
    if(watching){
      const distance=Math.hypot(p.x-watching.x,p.y-watching.y);
      if(watching.eyeHeight){
        const u=Math.min(1,distance/.63);
        p.eyeHeight=watching.eyeHeight+(1.575-watching.eyeHeight)*u*u*(3-2*u);
        if(u===1){delete p.eyeHeight;watching=null}
      }else{
        const zoom=Math.min(1,.74+.45*distance);
        if(camera.zoom!==zoom){camera.zoom=zoom;camera.updateProjectionMatrix()}
        if(zoom===1)watching=null;
      }
    }
    const animate=levels.update(clock,dt,render.tier,moving,outside);
    const at=roomAt(p);
    if(at!==roomID){roomID=at;$('room').textContent=at===stops.length?'B1 garage':stops[at].name}
    const swinging=!levels.active&&laundry.update(dt);
    let label='';
    if(levels.active)label='Return upstairs';
    else if(!playing&&!portfolio.active)label=nearDoor()?'Enter B1 garage':laundry.prompt(p);
    if(label&&actionLabel.textContent!==label)actionLabel.textContent=label;
    const hide=!label;
    if(action.hidden!==hide)action.hidden=hide;
    if(levels.active){
      levels.draw();portfolio.project();wake();return;
    }
    const deskLive=desk.update(clock,dt,camera,render.tier<2);
    const active=resident.update(clock,dt,camera,render.tier<2);
    studio.update(clock,dt,camera,render.tier<2);
    const live=pets.update(clock,dt,camera,render.tier<2,outingOffset);
    render.draw(p,dirty,animate||swinging||portfolio.animating);dirty=false;
    portfolio.project();
    if(moving||animate||swinging||portfolio.animating||(pets.moving&&!portfolio.active))wake();
    else if(!portfolio.active&&(deskLive||active||live))idleTimer=setTimeout(wake,render.tier<2?45:27);
    else last=0;
  }
  function goDown(){if(levels.active||levels.busy)return;laundry.reset();motion.stop();motion.clear();levels.enter()}
  function jumpTo(index){
    laundry.reset();
    motion.jump(index);
    // Step back on portrait screens so both hammock rims fit beside the PC.
    if(index===8 && camera.aspect<.86)
      Object.assign(motion.pose,{x:-.438,y:5.423,yaw:.004,pitch:-.189});
  }
  function lookOutside(){
    if(levels.busy)return;
    if(outdoors.open)outdoors.close();
    if(levels.active)levels.leave();
    jumpTo(3);
    Object.assign(motion.pose,windowPose);
    canvas.focus();
  }
  function visit(index){
    if(levels.busy)return;
    if(nav.open)nav.close();
    if(index===stops.length){goDown();return}
    if(levels.active)levels.leave();
    jumpTo(index);canvas.focus();
  }
  const icons=[
  'M4 21h16M6 21V3h12v18M14 12h1',
  'M2 12h20M4 12v3q0 4 4 4h8q4 0 4-4v-3M6 19v2m12-2v2M5 12V6q0-5 5-2l1 2m-2 2 4-3',
  'M4 4h16v17H4zM4 9h16M7 12h10v6H7zM8 6.5h.1m3 0h.1M16 6.5h1',
  'M5 10V7q0-3 3-3h8q3 0 3 3v3M6 18v2m12-2v2M6 13h12v-1a2 2 0 0 1 4 0v5H2v-5a2 2 0 0 1 4 0z',
  'M2 6v14m20-7v7M2 17h20v-4q0-3-3-3H9v3H2m0-5h5v5',
  'M4 21V3h16v18zM12 3v18m-3-11v3m6-3v3',
  'M4 3h16v11H4zM12 14v4m-4 0h8M2 21h20',
  'M3 20h18M5 20V4h14v16M8 20V7h8v13M13 13h.2',
  'M3 4h18v12H3zM12 16v4M7 20h10M6 8h3m-3 3h5',
  'M3 21V8l9-5 9 5v13M7 21V10h10v11m-10-7h10m-10 4h10'
  ];
  const buttons=[...stops,{name:'B1 garage'}].map((s,i)=>{
    const b=document.createElement('button');
    b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>'+s.name;
    b.onclick=()=>visit(i);
    $('places').append(b);return b;
  });
  function open(dialog){if(levels.busy)return;look.dismissHint();motion.clear();last=0;dialog.showModal()}
  $('rooms').onclick=()=>{buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===roomID)));open(nav)};
  $('options').onclick=()=>open(options);
  $('conditions').onclick=()=>{refreshWeather();open(outdoors)};
  $('lookOutside').onclick=lookOutside;
  for(const d of [nav,options,outdoors]){
    d.querySelector('button').onclick=()=>d.close();
    d.addEventListener('close',()=>{last=0;wake()});
    d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}});
  }
  $('tour').onclick=()=>{if(playing)motion.stop();else motion.tour();canvas.focus()};
  function nearbyAction(){
    if(playing||portfolio.active||levels.busy)return;
    if(levels.active)levels.leave();
    else if(nearDoor())goDown();
    else if(laundry.prompt(motion.pose))toggleLaundry();
  }
  action.onclick=()=>{nearbyAction();canvas.focus()};
  const quality=$('quality').querySelectorAll('button');
  const notes={Auto:'Adjusts resolution as you walk.',Eco:'Reduces GPU load and battery use.',High:'Uses a higher resolution for sharper details.'};
  for(const b of quality)b.onclick=()=>{
    for(const v of quality)v.setAttribute('aria-pressed',String(b===v));
    $('qualityNote').textContent=notes[b.textContent];render.setPolicy(b.textContent);wake();
  };
  const requested=params.get('quality');
  if(requested==='eco'||requested==='ultra-low')quality[0].click();
  if(requested==='high')quality[2].click();
  const full=$('full');full.hidden=!document.fullscreenEnabled;
  full.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{full.hidden=true}};
  document.addEventListener('fullscreenchange',()=>full.setAttribute('aria-label',document.fullscreenElement?'Exit full screen':'Full screen'));
  let pointer,x0,y0,moved;
  canvas.addEventListener('pointerdown',e=>{pointer=e.pointerId;x0=e.clientX;y0=e.clientY;moved=false});
  canvas.addEventListener('pointermove',e=>{if(pointer===e.pointerId&&Math.abs(e.clientX-x0)+Math.abs(e.clientY-y0)>8)moved=true});
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId!==pointer||levels.busy||portfolio.active||moved||e.button!==0)return;
    const r=canvas.getBoundingClientRect();
    point.set((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height);
    ray.setFromCamera(point,camera);
    if(levels.active)toast(levels.tap(ray));
    else if(!playing&&laundry.hit(motion.pose,ray))toggleLaundry();
    else if(pets.tap(ray))levels.meow();
    else if(!portfolio.tap(ray))resident.tap(ray);
    wake();
  });
  window.addEventListener('resize',()=>{render.resize();wake()});
  window.addEventListener('keydown',e=>{
    if(nav.open||options.open||outdoors.open||portfolio.active||e.repeat||levels.busy)return;
    if(e.key==='?')open(options);
    if(e.key==='Escape'&&playing)motion.stop();
    if(e.code==='KeyF'&&!levels.active&&!e.ctrlKey&&!e.metaKey&&!e.altKey)nearbyAction();
    if(e.code==='KeyR'&&!levels.active&&!e.ctrlKey&&!e.metaKey&&!e.altKey)laundry.reset();
    if((e.code==='KeyG'||e.code==='KeyR')&&levels.active)levels.leave();
  });
  document.addEventListener('visibilitychange',()=>{last=0;if(!document.hidden)refreshWeather();wake()});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();motion.clear()});
  canvas.addEventListener('webglcontextrestored',()=>{render.resize();dirty=true;wake()});
  const view=params.get('view');
  const jump=({bathroom:1,kitchen:2,living:3,bedroom:4,closet:5,studio:6,desk:6,foyer:7,entrance:7,computer:8,pc:8})[view];
  if(Number.isInteger(jump))jumpTo(jump);
  if(view==='fridge')Object.assign(motion.pose,fridgePose);
  if(view==='bath-entry')Object.assign(motion.pose,bathEntryPose);
  if(detailViews.has(view))Object.assign(motion.pose,detailViews.get(view));
  let watching=view==='zoomies'||view==='nap'?detailViews.get(view):null;
  const outingOffset=view==='nap'?napPreview:view==='hut'?hutArrival:0;
  if(view==='laundry')laundry.reset(true);
  if(view==='window')lookOutside();
  levels.update(0,.0167,render.tier,false,outside);
  loading('Lighting the rooms',90);
  if(renderer.extensions.has('KHR_parallel_shader_compile'))await renderer.compileAsync(scene,camera);
  else renderer.compile(scene,camera);
  prepared=true;
  if(view==='garage')goDown();
  else {loading(null);if(view==='phone'||view==='portfolio')portfolio.open(view==='phone'?'phone':'desk');wake()}
  if(!levels.busy&&!portfolio.active)look.showHint();
  setTimeout(()=>$('hint').style.opacity='0',5800);
}
init().catch(err=>{
  console.error(err);
  loading('Unable to open the apartment. Check WebGL 2 support and refresh.');
  load.querySelector('.stripe').hidden=true;
});

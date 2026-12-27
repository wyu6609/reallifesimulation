import {createProjection} from './portfolio/projection.js'
import './portfolio.css'

const website = new URL('https://www.yuwilliam.com/')

export function createPortfolio({canvas, camera, motion, wake, apartment, desk}) {
  const $ = id => document.getElementById(id)
  $('tools').insertAdjacentHTML('afterbegin',`
    <button id="phone" class="glass square" aria-haspopup="dialog" aria-keyshortcuts="E"
      aria-label="Phone View" title="View portfolio on phone (E)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5.5" y="1.5" width="13" height="21" rx="3"/><path d="M10 4h4m-3.5 15h3"/></svg>
    </button>`)
  $('settings').querySelector('h3').insertAdjacentHTML('beforebegin',`
    <p>Tap a computer screen to browse the portfolio. <span class="touch">Use the phone icon to open it anywhere.</span><span class="desktop">Press <b>G</b> for the computer desk, <b>E</b> for phone view or <b>Z</b> to read full size.</span></p>`)
  document.body.insertAdjacentHTML('beforeend',`
    <button id="deskAction" class="glass" aria-haspopup="dialog" aria-keyshortcuts="G" hidden>
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2"/><path d="M12 17v4m-5 0h10"/></svg>
      <span>View portfolio</span><kbd aria-hidden="true">G</kbd>
    </button>
    <dialog id="portfolioViewer" aria-label="William Yu's portfolio">
      <div id="monitor" hidden>
        <iframe id="desktopSite" title="William Yu's interactive portfolio" allow="fullscreen" tabindex="-1"></iframe>
        <div id="portfolioStatus">
          <img class="mark" src="./3jsq-192.png?v=2" alt="" width="68" height="68">
          <div class="portfolio-bar" role="progressbar" aria-label="Loading portfolio"></div>
          <p id="portfolioDelay" role="status" hidden>Still loading. Open yuwilliam.com above to view the portfolio directly.</p>
        </div>
      </div>
      <a id="portfolio" class="glass" href="${website.href}" target="_blank" rel="noopener noreferrer"
        aria-label="Visit yuwilliam.com in a new tab">yuwilliam.com
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M7 6h11v11"/></svg>
      </a>
      <button class="glass" id="portfolioClose" aria-keyshortcuts="Escape" autofocus>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 5-7 7 7 7m-7-7h18"/></svg><span>Back</span>
      </button>
      <button id="zoom" class="glass" aria-keyshortcuts="Z" aria-pressed="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3H3v6m12-6h6v6m0 6v6h-6M3 15v6h6"/></svg>
        <span>Read portfolio</span><kbd aria-hidden="true">Z</kbd>
      </button>
    </dialog>`)

  const dialog = $('portfolioViewer'), monitor = $('monitor'), frame = $('desktopSite')
  const phone = $('phone'), prompt = $('deskAction'), zoom = $('zoom'), back = $('portfolioClose')
  const position = createProjection(monitor, camera, desk.screen)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const hits = []
  let mode='', amount=0, enlarged=false, savedPose, timer, ready=false

  function pause() {
    if (ready) frame.contentWindow?.postMessage('simulation:stand', website.origin)
  }
  function navigate() {
    if (frame.hasAttribute('src')) return
    frame.addEventListener('load', () => {
      clearTimeout(timer)
      ready=true
      frame.tabIndex=0
      if (!mode) pause()
      monitor.classList.add('online')
      $('portfolioStatus').hidden=true
    },{once:true})
    timer=setTimeout(() => {
      $('portfolioDelay').hidden=false
    },8500)
    frame.src=website.href
  }
  function setZoom(on) {
    enlarged=on
    dialog.classList.toggle('reading',on)
    zoom.setAttribute('aria-pressed',String(on))
    zoom.hidden=on
    back.querySelector('span').textContent=on && mode!=='read'
      ? (mode==='phone'?'Back to phone':'Back to desk')
      : (mode==='phone'?'Put away':'Resume walking')
    if(on) monitor.hidden=false
    back.focus({preventScroll:true})
    wake()
  }
  function open(which='desk') {
    if (mode || document.querySelector('dialog[open]')) return false
    motion.stop()
    motion.clear()
    mode=which
    if (mode==='desk') {
      savedPose={...motion.pose}
      Object.assign(motion.pose,{x:.12,y:7.32,yaw:0,pitch:-.216})
    }
    dialog.classList.toggle('phone-mode',mode==='phone')
    document.body.classList.add('using-portfolio')
    monitor.hidden=true
    dialog.showModal()
    zoom.querySelector('span').textContent=mode==='phone'?'Enlarge':'Read portfolio'
    setZoom(mode==='read')
    navigate()
    apartment.click()
    return true
  }
  function lens(fov) {
    if (camera.fov!==fov) {
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
  }
  function walkingLens() {
    return 68+Math.max(0,1-camera.aspect)*40
  }
  function close() {
    if (!mode) return
    pause()
    if (savedPose) {
      Object.assign(motion.pose,savedPose)
      savedPose=null
    }
    if (mode==='phone') apartment.setPhone(0)
    amount=0
    lens(walkingLens())
    mode=''
    enlarged=false
    monitor.hidden=true
    dialog.close()
    document.body.classList.remove('using-portfolio')
    canvas.focus({preventScroll:true})
    wake()
  }
  function exit() {
    if (enlarged && mode!=='read') setZoom(false)
    else close()
  }
  function toggleZoom() {
    if (mode==='read') close()
    else setZoom(!enlarged)
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();exit()})
  dialog.addEventListener('click',event=>{if(event.target===dialog)exit()})
  phone.onclick=()=>open('phone')
  prompt.onclick=()=>open()
  back.onclick=exit
  zoom.onclick=toggleZoom
  // The iframe owns normal navigation, scroll, text selection and focus.
  // Handle messages only from the original site in our visible reader.
  window.addEventListener('message',event=>{
    if (!mode || monitor.hidden || event.origin!==website.origin || event.source!==frame.contentWindow) return
    if (event.data==='simulation:click') apartment.click()
    if (document.activeElement!==frame) return
    if (event.data==='simulation:escape') exit()
    if (event.data==='simulation:zoom') toggleZoom()
  })
  window.addEventListener('keydown',event=>{
    if (event.ctrlKey||event.altKey||event.metaKey||document.hidden) return
    const code=event.code
    if (!mode) {
      if (document.querySelector('dialog[open]') || !$('load').hidden) return
      if (code!=='KeyE' && code!=='KeyZ' && code!=='KeyG') return
    } else if (!['Escape','KeyZ','KeyE','KeyF','KeyG','KeyR'].includes(code)) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.repeat) return
    if (!mode) open(code==='KeyE'?'phone':code==='KeyG'?'desk':'read')
    else if (code==='KeyZ') toggleZoom()
    else if (code==='Escape' || code==='KeyR') exit()
    else close()
  },true)
  window.addEventListener('pagehide',pause)

  function nearDesk(){
    const p=motion.pose
    return p.x> -1.65 && p.x<.72 && p.y>5.38 && p.y<7.78 && Math.cos(p.yaw)>.44
  }
  function update(dt, playing) {
    const hidden=!!mode || playing || !nearDesk()
    if (prompt.hidden!==hidden) prompt.hidden=hidden
    if (mode==='phone') {
      amount=reduced.matches ? 1 : Math.min(1,amount+dt*2.65)
      apartment.setPhone(amount)
      const base=walkingLens()
      const target=innerHeight<480 ? 61 : 47
      lens(base+(target-base)*amount*amount*(3-2*amount))
    } else if (mode==='desk') {
      // Fit both curved edges on narrow screens without changing eye height.
      const span=Math.max(.97/(camera.aspect*.9),innerHeight<480?1.05:.83)
      lens(360/Math.PI*Math.atan(span/1.46))
    }
  }
  function project() {
    if (!mode || enlarged) return
    const panel=mode==='phone'?apartment.phoneScreen:desk.screen
    if (mode==='phone' && (amount<.68 || !panel?.parent.visible)) return
    position(panel,innerWidth,innerHeight)
    if(monitor.hidden) monitor.hidden=false
  }
  function tap(ray) {
    if (mode || !nearDesk()) return false
    hits.length=0
    ray.intersectObject(desk.screen,false,hits)
    if (!hits.length && desk.portrait) ray.intersectObject(desk.portrait,false,hits)
    return !!hits.length && open()
  }
  return {
    open,close,tap,update,project,
    get active(){return !!mode},
    get animating(){return mode==='phone' && amount<1}
  }
}

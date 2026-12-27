import './conditions.css'

const symbols = {
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14ZM17 2v5m-2.5-2.5h5',
  clouds:'M6 18a4 4 0 0 1-.5-8 6.5 6.5 0 0 1 12.6-.6A4.3 4.3 0 1 1 18 18Z',
  sunCloud:'M10 11a5.5 5.5 0 0 1 10 2.4A3.4 3.4 0 0 1 19 20H9a4.5 4.5 0 1 1 1-9ZM5 10A4 4 0 0 1 13 8M9 2v1M2 9H1m2-6 1 1m10 0 1-1',
  rain:'M6 15a4 4 0 0 1-.3-8A6.4 6.4 0 0 1 18 7a4 4 0 0 1 0 8M9 14l-2 5m7-5-3 8m6-4-1 2',
  storm:'M5 16a4 4 0 0 1 0-8 6.7 6.7 0 0 1 13 0 4 4 0 0 1 0 8M13 10l-4 6h5l-4 6',
  snow:'M12 2v20M4 7l16 10M4 17 20 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M4 14l4 1-1 4m10-14-1 4 4 1',
  fog:'M3 9a4 4 0 0 1 3-3 6.5 6.5 0 0 1 12 0 4 4 0 0 1 3 3M2 13h13m3 0h4M5 17h15M3 21h10',
  unknown:'M7 13a4 4 0 1 1 0-8h9a4.5 4.5 0 1 1 0 9h-1M8 19h.1m4 0h.1m4 0h.1'
}
function icon(w) {
  if (w.temperature==null) return symbols.unknown
  if (w.code>=95) return symbols.storm
  if (w.snow) return symbols.snow
  if (w.rain) return symbols.rain
  if (w.fog) return symbols.fog
  if (w.code===2 && w.day>.1) return symbols.sunCloud
  if (w.code>=2) return symbols.clouds
  return w.night>.5 ? symbols.moon : symbols.sun
}
export function createConditions() {
  const byId=id=>document.getElementById(id)
  const button=byId('conditions'), panel=byId('outdoors')
  const temp=byId('temperature'), text=byId('forecast'), wind=byId('breeze'), stamp=byId('readingTime')
  const small=button.querySelector('path'), large=panel.querySelector('path')
  const local=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit',timeZoneName:'short'})
  let last,previous
  return function present(w) {
    if(w===last)return
    last=w
    const path=icon(w)
    if(previous && previous.timestamp===w.timestamp && previous.source===w.source &&
       previous.temperature===w.temperature && previous.code===w.code && path===icon(previous))return
    previous=w
    small.setAttribute('d',path)
    large.setAttribute('d',path)
    const stale=w.source==='stale'
    const value=w.temperature!=null?w.temperature+'°F':''
    const title=value?value+' · '+w.label:w.source==='loading'?'Checking weather':'Weather unavailable'
    temp.textContent=value?(stale?'Last ':'')+value:'Weather'
    text.textContent=title
    wind.textContent=value?'Wind '+Math.round(w.windSpeed*2.237)+' mph · '+Math.round(w.clouds*100)+'% cloud cover':''
    stamp.textContent=w.timestamp?(stale?'Last known conditions':'Conditions')+' at '+local.format(w.timestamp):
      w.source==='loading'?'Getting current conditions':'Showing local daylight only'
    button.title='Jersey City · '+title+(stale?' (last known)':'')
    button.setAttribute('aria-label',button.title+' · Weather details')
  }
}

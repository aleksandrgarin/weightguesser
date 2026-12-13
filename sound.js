// All effects are synthesised locally, after a user gesture.
const get=id=>document.getElementById(id)
const sound=(()=>{
  let context,bus,lastTick=-100,previous=35
  const volume=get('volume')
  let saved=null
  try {saved=localStorage.getItem('wg.volume')} catch {}
  volume.value=saved??35
  function apply(){
    const n=Number(volume.value)
    if(n)previous=n
    get('level').textContent=n+'%'
    get('mute').textContent=n?'Выключить звук':'Включить звук'
    get('waves').setAttribute('d',n?'M16 8q4 4 0 8m3-11q7 7 0 14':'M16 9l6 6m0-6-6 6')
    if(bus)bus.gain.setTargetAtTime(n/100,context.currentTime,.008)
    try {localStorage.setItem('wg.volume',n)} catch {}
  }
  function tone(hz,delay,duration,level,end=hz,type='sine'){
    const start=context.currentTime+delay
    const osc=context.createOscillator(),amp=context.createGain()
    osc.type=type
    osc.frequency.setValueAtTime(hz,start)
    osc.frequency.exponentialRampToValueAtTime(end,start+duration)
    amp.gain.setValueAtTime(.0001,start)
    amp.gain.exponentialRampToValueAtTime(level,start+.004)
    amp.gain.exponentialRampToValueAtTime(.0001,start+duration)
    osc.connect(amp).connect(bus)
    osc.start(start)
    osc.stop(start+duration+.01)
  }
  function play(action,score){
    if(+volume.value===0)return
    try {
      if(!context){
        context=new AudioContext()
        bus=context.createGain()
        bus.connect(context.destination)
        bus.gain.value=volume.value/100
      }
      if(context.state==='suspended')context.resume().catch(()=>{})
      if(action==='tick'){
        if(performance.now()-lastTick<55)return
        lastTick=performance.now()
        tone(970,0,.033,.10,330,'triangle')
      }else if(action==='click')tone(520,0,.08,.14,265)
      else if(action==='answer'){
        tone(310,0,.22,.11,760)
        const notes=score>=90?[523,659,784,1047]:score>=50?[440,554]:[330,247,165]
        notes.forEach((f,i)=>tone(f,.18+i*.072,.35,.15,score<50?f*.83:f))
      }else if(action==='record'){
        ;[392,523,659,784,1047,1319].forEach((f,i)=>tone(f,i*.095,.55,.13,f,'triangle'))
      }
    } catch { /* Audio may be unavailable in the host browser. */ }
  }
  function toggle(open){
    get('mixer').hidden=!open
    get('audio').setAttribute('aria-expanded',open)
  }
  get('audio').onclick=()=>toggle(get('mixer').hidden)
  document.addEventListener('click',e=>{
    if(!e.target.closest('.sound'))toggle(false)
    if(e.target.closest('button:not(#mute)'))play('click')
  },true)
  document.addEventListener('keydown',e=>{if(e.key==='Escape')toggle(false)})
  get('mute').onclick=()=>{volume.value=+volume.value?0:previous;apply();play('click')}
  volume.oninput=apply
  volume.onchange=()=>play('click')
  apply()
  return play
})()


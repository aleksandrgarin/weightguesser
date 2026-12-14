const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
const motionButton=get('motion')
let motionPreference, motionTimer
try{motionPreference=localStorage.getItem('wg.motion')}catch{}
function motionEnabled(){
  return motionPreference==null?!reducedMotion.matches:motionPreference==='on'
}
function applyMotion(){
  const enabled=motionEnabled()
  document.documentElement.classList.toggle('motion',enabled)
  motionButton.setAttribute('aria-pressed',String(enabled))
  get('motionHint').textContent=enabled?'Анимации включены':'Анимации выключены'
  if(!enabled)stopConfetti()
}
motionButton.onclick=()=>{
  motionPreference=motionEnabled()?'off':'on'
  try{localStorage.setItem('wg.motion',motionPreference)}catch{}
  applyMotion()
  clearTimeout(motionTimer)
  motionButton.classList.add('changed')
  motionTimer=setTimeout(()=>motionButton.classList.remove('changed'),1400)
}
reducedMotion.addEventListener('change',applyMotion)

// Coordinates are fractions of the distance travelled by the range thumb.
function showComparison(guess,actual){
  const style=get('comparison').style
  style.setProperty('--from',guess*100+'%')
  style.setProperty('--to',actual*100+'%')
  style.setProperty('--origin',guess<=actual?'left':'right')
}

let confettiFrame
function stopConfetti(){
  cancelAnimationFrame(confettiFrame)
  get('confetti').hidden=true
}
applyMotion()
function celebrate(score){
  stopConfetti()
  if(!motionEnabled())return
  const canvas=get('confetti')
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  const width=innerWidth,height=innerHeight
  const ratio=Math.min(devicePixelRatio,2)
  canvas.width=width*ratio
  canvas.height=height*ratio
  ctx.scale(ratio,ratio)
  const art=get('art').getBoundingClientRect()
  const originY=Math.min(height*.65,Math.max(art.bottom,height*.4))
  const spread=Math.min(width*.48,410)
  const colors=score===100?['#ffd180','#fff6cf','#ffb54e','#73e7ba']:['#73e7ba','#ffd180','#9dbfff','#ff938f','#c4abff','#f4f6fa']
  const particles=Array.from({length:score===100?106:66},(_,i)=>{
    const side=i%2?1:-1
    return {
      x:width/2+side*spread,
      vx:-side*spread*(Math.random()*1.75-.25),
      vy:-(.56+Math.random()*.64)*Math.sqrt(originY*1950),
      spin:Math.random()*16-8,
      phase:Math.random()*Math.PI*2,
      size:4+Math.random()*5,
      color:colors[Math.floor(Math.random()*colors.length)]
    }
  })
  const start=performance.now()+360
  function draw(now){
    const t=(now-start)/1000
    if(t>1.8)return stopConfetti()
    if(t>=0){
      canvas.hidden=false
      ctx.clearRect(0,0,width,height)
      ctx.globalAlpha=Math.min(1,(1.8-t)*2)
      for(const p of particles){
        const x=p.x+p.vx*(1-Math.exp(-1.6*t))/1.6+10*Math.sin(t*7+p.phase)
        const y=originY+p.vy*t+610*t*t
        ctx.save()
        ctx.translate(x,y)
        ctx.rotate(p.phase+p.spin*t)
        ctx.fillStyle=p.color
        if(score===100 && p.size>7){
          const r=p.size*(.8+.25*Math.sin(t*12+p.phase))
          ctx.beginPath()
          ctx.moveTo(0,-r)
          for(let j=0;j<4;j++){
            ctx.rotate(Math.PI/2)
            ctx.quadraticCurveTo(-r*.16,-r*.16,0,-r)
          }
          ctx.fill()
        }else ctx.fillRect(-p.size/2,-p.size/4,p.size,p.size*.65*Math.cos(t*12+p.phase))
        ctx.restore()
      }
    }
    confettiFrame=requestAnimationFrame(draw)
  }
  confettiFrame=requestAnimationFrame(draw)
}

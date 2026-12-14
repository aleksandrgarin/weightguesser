const imagesFor=id=>typeof embedded==='undefined'?'images/'+id+'.png':embedded[id]
let roundImages=[]
function loadPicture(item,priority){
  const image=new Image()
  image.alt=''
  image.fetchPriority=priority
  image.src=imagesFor(item.id)
  return image
}
function showPicture(index){
  const art=get('art')
  const image=roundImages[index]
  // Swap nodes instead of changing src on the previous round's visible image.
  image.id='picture'
  art.replaceChildren(image)
  if(image.complete && image.naturalWidth)return
  image.hidden=true
  const status=document.createElement('p')
  status.setAttribute('role','status')
  status.textContent='Загружаем картинку…'
  art.append(status)
  function finish(){
    image.onload=image.onerror=null
    if(image.parentNode!==art)return
    if(image.naturalWidth){
      status.remove()
      image.hidden=false
      return
    }
    const retry=document.createElement('button')
    retry.type='button'
    retry.textContent='Загрузить ещё раз'
    retry.onclick=()=>{
      roundImages[index]=loadPicture(deck[index],'high')
      showPicture(index)
    }
    status.replaceChildren('Картинка не загрузилась. ',retry)
  }
  image.onload=image.onerror=finish
  if(image.complete)finish()
}
function format(g){
  if(g===1000000)return '1 т'
  if(g<1000 || g%10!==0)return g+' г'
  return String(g/1000).replace('.',',')+' кг'
}
const points = (a,b) => Math.round(100*Math.min(a,b)/Math.max(a,b))
const word = n => n%100>=11 && n%100<=14 ? 'очков' : n%10===1 ? 'очко' : [2,3,4].includes(n%10) ? 'очка' : 'очков'
let deck, scores, total, weightGrams, best=0
try {best=Number(localStorage.weightBest)||0} catch {}
get('best').textContent=best
function shuffle(list){
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  return list
}
const palette=score=>score>=90?'#73e7ba':score>=50?'#ffd180':'#ff938f'
const byId=new Map(items.map(item=>[item.id,item]))
let queue=[],recent=[],attempts=[],countFrame,countTimer
try{
  const state=JSON.parse(localStorage.getItem('wg.rotation'))
  if(state && [...state.queue,...state.recent].every(id=>byId.has(id))){
    queue=state.queue
    recent=state.recent
  }
}catch{}

// Spread each category evenly over ten games. Avoid the last game at the cycle boundary.
function makeQueue(){
  const games=Array.from({length:10},()=>[])
  let cursor=0
  for(const category of new Set(items.map(item=>item.group))){
    const ids=shuffle(items.filter(item=>item.group===category).map(item=>item.id))
    const late=ids.filter(id=>recent.includes(id))
    const ordered=ids.filter(id=>!recent.includes(id)).concat(late)
    for(const id of ordered)games[cursor++%games.length].push(id)
  }
  const first=games.findIndex(game=>game.every(id=>!recent.includes(id)))
  if(first>0)[games[0],games[first]]=[games[first],games[0]]
  return games.flatMap(game=>shuffle(game))
}
function start(){
  get('intro').hidden=true
  get('play').hidden=false
  if(queue.length<10)queue=makeQueue()
  recent=queue.splice(0,10)
  deck=recent.map(id=>byId.get(id))
  roundImages=deck.map((item,i)=>loadPicture(item,i===0?'high':'low'))
  try{localStorage.setItem('wg.rotation',JSON.stringify({queue,recent}))}catch{}
  attempts=[]
  scores=[]
  total=0
  get('title').textContent='Сколько весит?'
  get('game').hidden=false
  get('finish').hidden=true
  round()
  window.scrollTo(0,0)
}
function update(value=total){
  get('score').textContent=value
  get('word').textContent=word(value)
}
function stopCount(){
  cancelAnimationFrame(countFrame)
  clearTimeout(countTimer)
}
function reveal(answered){
  for(const id of ['detail','entry','check'])get(id).hidden=answered
  for(const id of ['fact','result','comparison','next'])get(id).hidden=!answered
  slider.disabled=answered
}
function round(){
  get('title').textContent='Сколько весит?'
  stopCount()
  update()
  const item=deck[scores.length]
  get('round').textContent='Раунд '+(scores.length+1)+' из 10'
  get('progress').innerHTML=deck.map((_,i)=>i<scores.length?'<i style="background:'+palette(scores[i])+'"></i>':i===scores.length?'<i class="on"></i>':'<i></i>').join('')
  showPicture(scores.length)
  get('name').textContent=item.name
  get('detail').textContent=item.detail
  reveal(false)
  setWeight(1000)
}
const slider=get('slider')
const steps=Array.from({length:14401},(_,i)=>{
  const raw=10**(i/2400)
  const step=raw<100?1:raw<1000?5:raw<10000?100:1000
  return Math.round(raw/step)*step
})
const field=get('manualWeight')
let multiplier, originalWeight
function setWeight(g,position=Math.round(Math.log10(g)*2400),editing=false){
  weightGrams=g
  get('value').textContent=format(g)
  get('less').disabled=g===1
  get('more').disabled=g===1000000
  slider.value=position
  slider.style.setProperty('--fill',position/144+'%')
  slider.setAttribute('aria-valuetext',format(g))
  field.setCustomValidity('')
  if(!editing){
    get('manual').hidden=true
    get('amount').hidden=false
  }
}
function adjust(direction){
  const next=direction>0?steps.find(v=>v>weightGrams):steps.findLast(v=>v<weightGrams)
  if(next)setWeight(next)
}
get('less').onclick=()=>adjust(-1)
get('more').onclick=()=>adjust(1)
slider.oninput=()=>{
  if(steps[slider.value]!==weightGrams)sound('tick')
  setWeight(steps[slider.value],Number(slider.value))
}
slider.onkeydown=e=>{
  if(['ArrowRight','ArrowUp','ArrowLeft','ArrowDown'].includes(e.key)){
    e.preventDefault()
    sound("tick")
    adjust(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)
  }
}
get('amount').onclick=()=>{
  get('amount').hidden=true
  get('manual').hidden=false
  originalWeight=weightGrams
  multiplier=weightGrams>=1000 && weightGrams%10===0?1000:1
  get('suffix').textContent=multiplier===1000?'кг':'г'
  field.value=String(weightGrams/multiplier).replace('.',',')
  field.focus()
}
field.onfocus=()=>field.select()
field.oninput=()=>{
  const value=field.value.trim().replace(',','.')
  const valid=multiplier===1000?/^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(value):/^\d+$/.test(value)
  const grams=Math.round(Number(value)*multiplier)
  if(valid && grams>=1 && grams<=1e6)setWeight(grams,undefined,true)
  else field.setCustomValidity(multiplier===1000?'Введите от 0,01 до 1000 кг, до двух знаков после запятой.':'Введите целое число от 1 до 1000000 г.')
}
field.onkeydown=e=>{
  if(e.key==='Enter'){e.preventDefault();get('done').click()}
  if(e.key==='Escape')setWeight(originalWeight)
}
get('done').onclick=()=>{
  if(field.reportValidity())setWeight(weightGrams)
}
function count(won){
  const reduced=reducedMotion.matches
  const startTime=performance.now()
  function draw(now){
    const t=reduced?1:Math.min(1,(now-startTime)/610)
    const n=Math.round(won*(1-(1-t)**3))
    get('gain').textContent='+'+n+' '+word(n)
    update(total-won+n)
    if(t<1)countFrame=requestAnimationFrame(draw)
  }
  draw(startTime)
  countTimer=setTimeout(()=>{stopCount();draw(startTime+610)},660)
}
get('form').onsubmit=e=>{
  e.preventDefault()
  if(!get('result').hidden)return
  const item=deck[scores.length], won=points(weightGrams,item.grams)
  attempts.push(weightGrams)
  scores.push(won)
  total+=won
  reveal(true)
  showComparison(slider.valueAsNumber/Number(slider.max),Math.log10(item.grams)/6)
  get('title').textContent=weightGrams===item.grams?'Точно!':won>=90?'Почти точно!':won>=50?'Близко!':'Мимо!'
  get('gain').style.color=palette(won)
  get('progress').children[scores.length-1].style.background=palette(won)
  get('guess').textContent=format(weightGrams)
  get('actual').textContent=format(item.grams)
  get('fact').textContent=item.fact
  get('next').textContent=scores.length===10?'Итоги игры':'Следующий раунд'
  get('next').focus({preventScroll:true})
  sound('answer',won)
  count(won)
  if(won>=90)celebrate(won)
}
get('next').onclick=()=>{
  stopConfetti()
  if(scores.length<10){
    round()
    get('check').focus({preventScroll:true})
    return
  }
  stopCount()
  update()
  get('game').hidden=true
  get('finish').hidden=false
  get('round').textContent='10 из 10'
  get('title').textContent=total>best?'Новый рекорд!':'Итоги игры'
  get('total').textContent=total+' из 1 000'
  const high=Math.max(...scores)
  get('message').textContent=high?'Лучший раунд — '+deck[scores.indexOf(high)].name+' (+'+high+')':'Попробуйте ещё раз!'
  if(total>best)sound('record')
  best=Math.max(best,total)
  get('best').textContent=best
  try {localStorage.weightBest=best} catch {}
  get('bars').innerHTML=scores.map((n,i)=>'<div><b>'+n+'</b><i style="height:'+Math.max(3,n*.55)+'px;background:'+palette(n)+'"></i><small>'+(i+1)+'</small></div>').join('')
  get('history').innerHTML=deck.map((item,i)=>`<div>
    <img alt="" src="${imagesFor(item.id)}"><span>${item.name}<small>Ваш ответ ${format(attempts[i])} · Вес ${format(item.grams)}</small></span>
    <b style="color:${palette(scores[i])}">+${scores[i]}</b></div>`).join('')
  window.scrollTo(0,0)
}
get('again').onclick=()=>start()
get('help').onclick=()=>document.querySelector('dialog').showModal()
get('begin').onclick=start
get('rules').onclick=get('help').onclick
get('heroBall').src=imagesFor('basketball')
get('heroPad').src=imagesFor('video_game')
get('heroFruit').src=imagesFor('banana')
get('ticks').innerHTML=Array.from({length:21},(_,i)=>
  '<path transform="rotate('+((i-10)*12)+' 240 195)" d="M240 160v'+(i%5===0?8:4)+'"/>'
).join('')

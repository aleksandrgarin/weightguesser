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
let deck, run, mode, lives, weightGrams, ended, record, lastRounds, topRound
function shuffle(list){
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  return list
}
const palette=score=>score>=90?'#73e7ba':score>=50?'#ffd180':'#ff938f'
const byId=new Map(items.map(item=>[item.id,item]))
let queue=[],recent=[],endlessQueue=[],countFrame,countTimer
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
function loadBatch(){
  // A new endless run gets its own full pool, independent of classic progress.
  if(mode==='endless'){
    if(run.rounds===0||!endlessQueue.length)endlessQueue=makeQueue()
    recent=endlessQueue.splice(0,10)
  }else{
    if(queue.length<10)queue=makeQueue()
    recent=queue.splice(0,10)
  }
  deck=recent.map(id=>byId.get(id))
  roundImages=deck.map((item,i)=>loadPicture(item,i===0?'high':'low'))
  try{localStorage.setItem('wg.rotation',JSON.stringify({queue,recent}))}catch{}
}
function start(selected,replay=false){
  mode=selected
  lives=3
  ended=false
  record=false
  run=emptyStats()
  lastRounds=[]
  topRound=null
  get('intro').hidden=true
  get('play').hidden=false
  get('brand').disabled=false
  get('game').hidden=false
  get('finish').hidden=true
  get('history').hidden=true
  get('history').replaceChildren()
  get('lives').hidden=mode!=='endless'
  get('progress').classList.toggle('endless',mode==='endless')
  round()
  window.scrollTo(0,0)
  window.gameGoal?.('game_start',{mode})
  window.gameGoal?.(mode==='classic'?'classic_start':'endless_start',{mode})
  if(replay)window.gameGoal?.('game_replay',{mode})
}
function update(value=run.points){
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
function renderLives(){
  const hearts=get('lives')
  hearts.setAttribute('aria-label','Осталось жизней: '+lives+' из 3')
  hearts.innerHTML=[0,1,2].map(n=>`<svg aria-hidden="true" viewBox="0 0 24 24" class="${n<lives?'full':''}"><path d="M12 21 3 12C-3 5 6-1 12 6 18-1 27 5 21 12Z"/></svg>`).join('')
}
function round(){
  get('title').textContent='Сколько весит?'
  stopCount()
  update()
  const index=run.rounds%10
  if(index===0)loadBatch()
  const item=deck[index]
  get('round').textContent='Раунд '+(run.rounds+1)+(mode==='classic'?' из 10':'')
  if(mode==='classic'){
    get('progress').innerHTML=deck.map((_,i)=>i<index?'<i style="background:'+palette(lastRounds[i].score)+'"></i>':i===index?'<i class="on"></i>':'<i></i>').join('')
  }else{
    get('progress').replaceChildren()
    renderLives()
  }
  showPicture(index)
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
    update(run.points-won+n)
    if(t<1)countFrame=requestAnimationFrame(draw)
  }
  draw(startTime)
  countTimer=setTimeout(()=>{stopCount();draw(startTime+610)},660)
}
get('form').onsubmit=e=>{
  e.preventDefault()
  if(ended||get('game').hidden||!get('result').hidden)return
  const item=deck[run.rounds%10], won=points(weightGrams,item.grams)
  const response={item,score:won,guess:weightGrams}
  lastRounds.push(response)
  if(lastRounds.length>10)lastRounds.shift()
  if(!topRound||won>topRound.score)topRound=response
  run.rounds++
  run.points+=won
  run.categories[item.group].points+=won
  run.categories[item.group].count++
  if(weightGrams===item.grams)run.perfect++
  if(won>=90)run.close++
  if(mode==='endless'&&won<50){
    lives--
    renderLives()
    get('lives').children[lives].classList.add('lost')
  }
  ended=mode==='classic'?run.rounds===10:lives===0
  // Save at the final answer even if the player leaves before opening the summary.
  if(ended){
    record=saveGame(mode,run)
    window.gameGoal?.('game_finish',{mode,score:run.points,rounds:run.rounds})
    if(mode==='classic'&&run.points===1000)window.gameGoal?.('perfect_game',{mode})
  }
  reveal(true)
  showComparison(slider.valueAsNumber/Number(slider.max),Math.log10(item.grams)/6)
  get('title').textContent=weightGrams===item.grams?'Точно!':won>=90?'Почти точно!':won>=50?'Близко!':'Мимо!'
  get('gain').style.color=palette(won)
  if(mode==='classic')get('progress').children[run.rounds-1].style.background=palette(won)
  else if(won<50)get('title').textContent=lives?'Минус жизнь':'Жизни кончились'
  get('guess').textContent=format(weightGrams)
  get('actual').textContent=format(item.grams)
  get('fact').textContent=item.fact
  get('next').textContent=ended?'Итоги игры':'Следующий раунд'
  get('next').focus({preventScroll:true})
  sound('answer',won)
  count(won)
  if(won>=90)celebrate(won)
}
get('next').onclick=()=>{
  stopConfetti()
  if(!ended){
    round()
    get('check').focus({preventScroll:true})
    return
  }
  stopCount()
  update()
  get('game').hidden=true
  get('finish').hidden=false
  get('history').hidden=false
  get('lives').hidden=true
  get('round').textContent=mode==='classic'?'Классика':'Бесконечный режим'
  get('title').textContent=record?'Новый рекорд!':'Итоги игры'
  get('award').textContent=gameTitle(mode,run.points)
  get('total').textContent=pretty(run.points)+(mode==='classic'?' из 1 000':' '+word(run.points))
  get('message').textContent=mode==='classic'
    ? 'Лучший раунд — '+topRound.item.name+' (+'+topRound.score+')'
    : 'Раундов — '+run.rounds+' · В среднем за ответ — '+Math.round(run.points/run.rounds)
  if(record)sound('record')
  get('recentLabel').hidden=run.rounds<=10
  get('bars').innerHTML=lastRounds.map(({score},i)=>`<div><b>${score}</b><i style="height:${Math.max(3,score*.55)}px;background:${palette(score)}"></i><small>${run.rounds-lastRounds.length+i+1}</small></div>`).join('')
  get('history').innerHTML=lastRounds.map(({item,score,guess})=>`<div>
    <img alt="" src="${imagesFor(item.id)}"><span>${item.name}<small>Ваш ответ ${format(guess)} · Вес ${format(item.grams)}</small></span>
    <b style="color:${palette(score)}">+${score}</b></div>`).join('')
  window.scrollTo(0,0)
}
function home(){
  stopCount()
  stopConfetti()
  get('play').hidden=true
  get('brand').disabled=true
  get('intro').hidden=false
  get('begin').focus({preventScroll:true})
  window.scrollTo(0,0)
}
function requestMenu(){
  if(ended)return home()
  get('leave').showModal()
}
get('menu').onclick=requestMenu
get('brand').onclick=requestMenu
get('leave').onsubmit=e=>{
  if(e.submitter?.value!=='quit')return
  e.preventDefault()
  get('leave').close()
  home()
}
get('again').onclick=()=>start(mode,true)
get('help').onclick=()=>get('instructions').showModal()
const chooser=get('chooseMode')
get('begin').onclick=()=>chooser.showModal()
chooser.onsubmit=e=>{
  const selected=e.submitter?.value
  if(selected!=='classic'&&selected!=='endless')return
  e.preventDefault()
  chooser.close()
  start(selected)
}
get('rules').onclick=get('help').onclick
get('heroBall').src=imagesFor('basketball')
get('heroPad').src=imagesFor('video_game')
get('heroFruit').src=imagesFor('banana')
get('ticks').innerHTML=Array.from({length:21},(_,i)=>
  '<path transform="rotate('+((i-10)*12)+' 240 195)" d="M240 160v'+(i%5===0?8:4)+'"/>'
).join('')

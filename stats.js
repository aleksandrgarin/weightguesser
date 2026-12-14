// Keep only aggregate numbers and the ten most recent totals for each mode.
const groups=[...new Set(items.map(item=>item.group))]
const pretty=n=>n.toLocaleString('ru-RU')
const emptyStats=()=>({
  games:0,rounds:0,points:0,perfect:0,close:0,best:0,longest:0,recent:[],
  categories:Object.fromEntries(groups.map(name=>[name,{points:0,count:0}]))
})
const memoryStats={}
function storageFailed(){
  const note=get('storageNote')
  note.textContent='Не удалось сохранить статистику.'
  note.hidden=false
}
function readStats(mode){
  if(memoryStats[mode])return memoryStats[mode]
  const data=emptyStats()
  try{
    const saved=JSON.parse(localStorage.getItem('wg.stats.1.'+mode))
    if(saved)return saved
    if(mode==='classic')data.best=Number(localStorage.getItem('weightBest'))||0
  }catch{storageFailed()}
  return data
}
function saveGame(mode,run){
  const data=readStats(mode)
  const record=run.points>data.best
  data.games++
  data.longest=Math.max(data.longest,run.rounds)
  data.best=Math.max(data.best,run.points)
  for(const key of ['rounds','points','perfect','close'])data[key]+=run[key]
  for(const name of groups){
    data.categories[name].points+=run.categories[name].points
    data.categories[name].count+=run.categories[name].count
  }
  data.recent=[...data.recent,run.points].slice(-10)
  try{localStorage.setItem('wg.stats.1.'+mode,JSON.stringify(data))}
  catch{memoryStats[mode]=data;storageFailed()}
  return record
}
function gameTitle(mode,points){
  if(mode==='heavier')return points===1000?'Безошибочный выбор':points>=800?'Острый глаз':points>=500?'Знаток сравнений':'Начинающий оценщик'
  const levels=mode==='classic'
    ? [[1000,'Человек-весы'],[900,'Ювелир'],[750,'Мастер глазомера'],[600,'Знаток веса'],[400,'Оценщик'],[0,'Ученик весовщика']]
    : [[3000,'Легенда весов'],[1500,'Несгибаемый'],[900,'Марафонец'],[500,'Мастер серии'],[200,'Искатель баланса'],[0,'Смелый новичок']]
  return levels.find(([threshold])=>points>=threshold)[1]
}
function showStats(mode){
  const data=readStats(mode)
  for(const button of document.querySelectorAll('[data-mode]')){
    button.setAttribute('aria-pressed',String(button.dataset.mode===mode))
  }
  const metrics=[
    ['Игр',data.games],['Ответов',data.rounds],
    ['Средний счёт',data.games?Math.round(data.points/data.games):'—'],
    ['Рекорд',data.games||data.best?data.best:'—']
  ]
  if(mode==='heavier')metrics.push(['Верных ответов',data.perfect],['Точность',data.rounds?Math.round(100*data.perfect/data.rounds)+'%':'—'])
  else metrics.push(['Точных попаданий',data.perfect],['Ответов на 90+',data.close])
  if(mode==='endless')metrics.push(['Больше всего раундов',data.longest])
  const container=get('numbers')
  container.replaceChildren()
  const grid=document.createElement('dl')
  for(const [label,value] of metrics){
    const metric=document.createElement('div')
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=label
    dd.textContent=typeof value==='number'?pretty(value):value
    metric.append(dt,dd)
    grid.append(metric)
  }
  container.append(grid)
  if(!data.games){
    const hint=document.createElement('p')
    hint.textContent=data.best?'Старый рекорд сохранён. История начнётся со следующей партии.':'Завершите игру в этом режиме, чтобы увидеть статистику.'
    container.append(hint)
    return
  }
  const heading=document.createElement('h3')
  heading.textContent='Последние игры'
  const chart=document.createElement('div')
  chart.className='bars'
  const max=mode==='endless'?Math.max(1,...data.recent):1000
  data.recent.forEach((value,i)=>{
    const col=document.createElement('div')
    const bar=document.createElement('i'),label=document.createElement('b'),num=document.createElement('small')
    label.textContent=value
    bar.style.height=Math.max(3,55*value/max)+'px'
    num.textContent=data.games-data.recent.length+i+1
    col.append(label,bar,num)
    chart.append(col)
  })
  container.append(heading,chart)
  if(mode==='heavier')return
  const title=document.createElement('h3')
  title.textContent='Средние очки за ответ'
  container.append(title)
  for(const name of groups){
    const {count,points}=data.categories[name]
    if(!count)continue
    const row=document.createElement('div')
    row.className='category'
    const progress=document.createElement('progress')
    progress.value=points/count
    progress.max=100
    progress.setAttribute('aria-label',name)
    row.append(name,progress,String(Math.round(points/count)))
    container.append(row)
  }
}
for(const button of document.querySelectorAll('[data-mode]')){
  button.onclick=()=>showStats(button.dataset.mode)
}
get('stats').onclick=()=>{
  showStats(get('play').hidden?'classic':mode)
  get('statistics').showModal()
}

;(()=>{
  if(!['http:','https:'].includes(location.protocol))return

  const dialog=get('profile'),account=get('account'),form=get('profileEditor')
  const name=get('nickname'),fileInput=get('photoFile'),google=get('googleLogin')
  const presets={
    fox:'Лиса',cat:'Кошка',sloth:'Ленивец',hamster:'Хомяк',tiger:'Тигр',
    rabbit:'Кролик',hedgehog:'Ёж',dolphin:'Дельфин',monkey:'Макака',lion:'Лев'
  }
  const validName=value=>/^[A-Za-zА-Яа-яЁё0-9 _-]{2,20}$/.test(value)&&/[A-Za-zА-Яа-яЁё0-9]/.test(value)
  const validPhoto=value=>typeof value==='string'&&value.length<=90000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  let cloud,uid,profile,avatar,revision=0,photoJob=0,saving=false
  function status(message='',error=false){
    const note=get('accountStatus')
    note.textContent=message
    note.hidden=!message
    note.classList.toggle('error',error)
  }
  function picture(img,value){
    const preset=Object.hasOwn(presets,value)
    img.classList.toggle('preset',preset)
    img.src=preset?imagesFor(value):value
  }
  function header(){
    const label=profile?.nickname||(uid?'Профиль':'Войти')
    get('userLabel').textContent=label
    account.setAttribute('aria-label',profile?'Мой профиль, '+label:label)
    const img=get('userPic')
    img.hidden=!uid
    if(uid)picture(img,profile?.avatar||'fox')
    else img.removeAttribute('src')
  }
  function selectAvatar(value){
    avatar=value
    picture(get('avatarPreview'),avatar)
    for(const button of get('presets').children){
      button.setAttribute('aria-pressed',String(button.value===avatar))
    }
  }
  function resetEditor(){
    photoJob++
    name.value=profile?.nickname||''
    name.setCustomValidity('')
    fileInput.value=''
    get('saveProfile').disabled=false
    selectAvatar(profile?.avatar||'fox')
  }
  function initPresets(){
    if(get('presets').childElementCount)return
    for(const [id,title] of Object.entries(presets)){
      const button=document.createElement('button')
      button.type='button'
      button.value=id
      button.title=title
      button.setAttribute('aria-label',title)
      const image=new Image()
      image.alt=''
      image.src=imagesFor(id)
      button.append(image)
      button.onclick=()=>{
        photoJob++
        selectAvatar(id)
        get('saveProfile').disabled=false
        status()
      }
      get('presets').append(button)
    }
  }
  function busy(value){
    saving=value
    get('profileFields').disabled=value
    get('closeProfile').disabled=value
    get('logout').disabled=value
  }
  function showEditor(){
    initPresets()
    resetEditor()
    get('profileTitle').textContent=profile?'Мой профиль':'Создайте профиль'
    form.hidden=false
    status()
  }
  async function session(id){
    const current=++revision
    uid=id
    profile=null
    busy(false)
    resetEditor()
    header()
    form.hidden=true
    get('logout').hidden=!uid
    get('loginPanel').hidden=!!uid
    get('retryProfile').hidden=true
    get('profileTitle').textContent=uid?'Мой профиль':'Вход в игру'
    google.disabled=false
    status()
    if(!uid)return
    status('Загружаем профиль…')
    try{
      const data=await cloud.read(id)
      if(current!==revision)return
      if(data&&validName(data.nickname)&&(Object.hasOwn(presets,data.avatar)||validPhoto(data.avatar)))profile=data
      header()
      showEditor()
    }catch{
      if(current!==revision)return
      status('Не удалось загрузить профиль. Проверьте соединение и попробуйте ещё раз.',true)
      get('retryProfile').hidden=false
    }
  }

  account.onclick=()=>{
    if(!form.hidden){resetEditor();status()}
    dialog.showModal()
  }
  dialog.oncancel=e=>{if(saving)e.preventDefault()}
  dialog.onclose=()=>{if(!form.hidden)resetEditor()}
  get('closeProfile').onclick=get('stayGuest').onclick=()=>dialog.close()
  get('retryProfile').onclick=()=>uid?session(uid):connect()
  google.onclick=async()=>{
    google.disabled=true
    status('Завершите вход в окне Google.')
    try{await cloud.login()}
    catch(e){
      if(uid)return
      if(e.code==='auth/popup-closed-by-user'||e.code==='auth/cancelled-popup-request')status()
      else status(e.code==='auth/popup-blocked'?'Разрешите всплывающие окна для игры и повторите вход.':'Не удалось войти через Google. Попробуйте ещё раз.',true)
    }finally{google.disabled=false}
  }
  get('logout').onclick=async()=>{
    try{await cloud.logout();dialog.close()}
    catch{status('Не удалось выйти. Попробуйте ещё раз.',true)}
  }
  get('uploadPhoto').onclick=()=>fileInput.click()
  fileInput.onchange=async()=>{
    const file=fileInput.files[0]
    fileInput.value=''
    if(!file)return
    const job=++photoJob
    get('saveProfile').disabled=true
    status('Готовим фото…')
    let bitmap
    try{
      if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>8*1024*1024)throw new Error()
      bitmap=await createImageBitmap(file)
      if(job!==photoJob)return
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=192
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='#151a20'
      ctx.fillRect(0,0,192,192)
      const {width:w,height:h}=bitmap,size=Math.min(w,h)
      ctx.imageSmoothingQuality='high'
      ctx.drawImage(bitmap,(w-size)/2,(h-size)/2,size,size,0,0,192,192)
      const data=canvas.toDataURL('image/jpeg',.86)
      if(!validPhoto(data))throw new Error()
      selectAvatar(data)
      status('Проверьте, как обрезано фото. Загрузится только миниатюра после сохранения.')
    }catch{
      if(job===photoJob)status('Фото не подходит. Выберите JPG, PNG или WebP до 8 МБ.',true)
    }finally{
      bitmap?.close()
      if(job===photoJob)get('saveProfile').disabled=false
    }
  }
  name.oninput=()=>name.setCustomValidity('')
  form.onsubmit=async e=>{
    e.preventDefault()
    if(!uid||saving||get('saveProfile').disabled)return
    const nickname=name.value.trim().replace(/ +/g,' ')
    if(!validName(nickname)){
      name.setCustomValidity('Введите от 2 до 20 символов. Добавьте хотя бы одну букву или цифру.')
      name.reportValidity()
      return
    }
    const current=revision,data={nickname,avatar}
    busy(true)
    status('Сохраняем…')
    try{
      await cloud.save(uid,data)
      if(current!==revision)return
      profile=data
      header()
      status()
      get('profileTitle').textContent='Мой профиль'
      dialog.close()
    }catch{
      if(current===revision)status('Не удалось сохранить изменения. Проверьте соединение и повторите попытку.',true)
    }finally{if(current===revision)busy(false)}
  }
  async function connect(){
    status('Подключаем Google…')
    get('retryProfile').hidden=true
    try{
      cloud=await import('./firebase.js?v=1')
      cloud.observe(session)
    }catch{
      status('Вход временно недоступен. Можно продолжить игру гостем.',true)
      get('retryProfile').hidden=false
    }
  }
  document.querySelector('.guest').hidden=true
  account.hidden=false
  connect()
})()

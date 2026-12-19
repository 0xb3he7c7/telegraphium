'use strict'
// Synthetic host for the reference page only. No QQ connection or persistence.
;(()=>{
  const q=s=>document.querySelector(s)
  const all=s=>Array.from(document.querySelectorAll(s))
  const right=q('.two-col-layout__main'),feed=right.firstElementChild
  const tabs=all('[role="tab"]'),inbox=all('.contact-notify-item')
  const friends=q('.contact-list'),people=all('.contact-item')
  const groups=friends.cloneNode(false)
  const pictures=all('.sys-notify-item img')
  const requests=feed.querySelector('.sys-notify-list').cloneNode(true)
  const search=q('.search-content input')
  const groupData=[
    ['湖边摄影小队','128 位成员','周六 9 点在北门集合。',3],
    ['城市漫步计划','36 位成员','周末一起走走。',5],
    ['咖啡研究所','59 位成员','分享新发现的咖啡店。',2]
  ]
  const rows=people.map((node,i)=>({node,name:node.querySelector('b').textContent,
    status:node.querySelector('small').textContent,number:String(200001+i)}))
  const groupSection=friends.querySelector('details').cloneNode(true)
  groupSection.querySelector('summary').firstChild.textContent='我加入的群聊'
  groupSection.querySelector('.count').textContent=String(groupData.length)
  const groupContent=groupSection.querySelector('.q-collapse-item__content')
  groupContent.replaceChildren()
  groups.append(groupSection)
  for(const [i,[name,status,description,photo]] of groupData.entries()) {
    const node=people.at(-1).cloneNode(true)
    node.querySelector('b').textContent=name
    node.querySelector('small').textContent=status
    node.querySelector('img').src=pictures[photo].src
    rows.push({node,name,status,description,group:true,number:String(300001+i)})
    groupContent.append(node)
  }
  function select(node) {
    for(const item of rows)item.node.setAttribute('aria-selected',String(item.node===node))
    for(const entry of inbox){
      const trigger=entry.querySelector('.notice-target')
      trigger.classList.toggle('selected',entry===node)
      trigger.setAttribute('aria-current',String(entry===node))
    }
  }
  // Mac QQ nests the avatar and info below an extra container. A virtual
  // row's declared height belongs to the host, not to the theme.
  for(const item of rows){
    const node=item.node,portrait=node.querySelector('.avatar-native')
    if(!item.group) node.classList.add('contact-buddy-item')
    const name=node.querySelector('b'),summary=node.querySelector('small')
    const box=document.createElement('div')
    box.className='list-item__container'
    box.innerHTML='<div class="list-item__content"><div class="list-item__avatar"></div><div class="list-item__info">'+
      '<div class="list-item__title"><div class="main-info text-ellipsis"></div></div>'+
      '<div class="list-item__summary"><div class="summary-main text-ellipsis"></div></div></div></div>'
    portrait.classList.add('avatar')
    box.querySelector('.list-item__avatar').append(portrait)
    box.querySelector('.main-info').append(name)
    box.querySelector('.summary-main').append(summary)
    node.replaceChildren(box)
    node.style.height='60px'
    node.parentElement.classList.add('viewport-list__inner')
  }
  function showProfile(item) {
    select(item.node)
    const pane=document.createElement('section')
    pane.className='contact-layout__right-area'
    const profile=item.group?'group-profile':'buddy-profile'
    const header=item.group?
      '<div class="profile__header"><div class="info-wrapper"><div class="avatar"></div><div class="profile__info">'+
      '<div class="profile__info-title-stack"><span class="profile__info-name"></span></div><div class="profile__info-uin"></div></div></div></div>':
      '<div class="info-wrapper"><div><div class="avatar"></div></div><div class="buddy-profile__info">'+
      '<div class="buddy-profile__info-name-wrap"><div class="buddy-profile__info-name-line"><div class="q-tooltips">'+
      '<div class="buddy-profile__info-name"><span class="nick-text"></span></div></div></div></div>'+
      '<div class="buddy-profile__info-uin"><span class="uin-box"></span></div></div></div>'+
      '<div class="buddy-profile__actions"><div class="buddy-profile__info-online"><span class="buddy-profile__online-text"></span></div></div>'
    const details=item.group?'<div class="q-scroll-view main-content"></div>':
      '<div class="buddy-profile__details"><div class="main-container"><div class="q-scroll-view main-content"></div></div></div>'
    pane.innerHTML='<div class="contact-profile"><div class="contact-profile"><div class="profile"><div class="'+
      (item.group?'profile--body':'profile__body')+'"><div class="'+profile+' flex-fixed">'+header+'</div>'+
      '<div class="q-divider__horizontal"></div>'+details+'<div class="'+profile+'__footer flex-fixed"></div></div></div></div></div>'
    const find=s=>pane.querySelector(s)
    find('.avatar').append(item.node.querySelector('img,.avatar-native').cloneNode(true))
    find('.nick-text,.profile__info-name').textContent=item.name
    find('.uin-box,.profile__info-uin').textContent=(item.group?'群号 ':'QQ ')+item.number
    if(!item.group)find('.buddy-profile__online-text').textContent=item.status.match(/^\[(.*?)\]/)?.[1].replace(/^[🟢📖🚫]/u,'')||item.status
    const self=item.name==='小满'
    if(self){
      const like=document.createElement('button')
      like.className='q-like-button buddy-like-btn'
      like.setAttribute('aria-label','点赞')
      like.innerHTML='<span class="like-button-wrapper"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M7 21H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h3m0 12V9l5-7c2 0 3 1 3 3l-1 4h5a3 3 0 0 1 3 3l-2 7a3 3 0 0 1-3 2Z"/></svg></span><span class="total-likes">128</span>'
      like.onclick=()=>feedback('点赞 · 离线演示')
      find('.buddy-profile__actions').append(like)
    }
    const actions=item.group?['分享','发消息']:self?['编辑资料','发消息']:['分享','音视频通话','发消息']
    for(const label of actions){
      const button=document.createElement('button')
      button.className='q-button'
      if(item.group)button.setAttribute('aria-label',label==='分享'?'分享群聊资料卡':'发送群聊消息')
      button.innerHTML='<span class="q-button__slot-warp"></span>'
      button.firstElementChild.textContent=label
      button.onclick=()=>feedback(label+' · 离线演示')
      find('.'+profile+'__footer').append(button)
    }
    const content=find('.main-content')
    if(item.group && item.name===groupData[0][0]){
      const tags=document.createElement('div')
      tags.className='group-profile__tag-group'
      tags.innerHTML='<span class="group-profile__tag">摄影</span><span class="group-profile__tag">户外活动</span>'
      content.append(tags)
    }
    function line(parent,label,value){
      const field=document.createElement('div')
      field.className='title-bar'
      field.innerHTML='<div class="title-bar__header"><div></div></div><div class="title-bar__item"></div>'
      field.firstChild.firstChild.textContent=label
      field.lastChild.textContent=value
      parent.append(field)
      return field
    }
    const fields=item.group?[['群备注','设置群聊备注'],['群介绍',item.description],['群成员',item.status]]:
      [['备注','设置好友备注'],['好友分组',item.node.closest('details').querySelector('summary').firstChild.textContent],
      ['签名',item.status.replace(/^\[.*?\]\s*/,'')||'未填写']]
    for(const [label,value] of fields){
      const field=line(content,label,value)
      if(label==='备注'||label==='群备注'){
        const placeholder=document.createElement('span')
        placeholder.className='remark__content placeholder-text'
        placeholder.textContent=value
        field.lastChild.replaceChildren(placeholder)
        field.onclick=()=>feedback('编辑备注 · 离线演示')
      }
    }
    if(!item.group){
      for(const [cls,label,pics] of [['qq-zone','QQ空间',[3,5,2,4]],['photo_wall','精选照片',[1,2]]]){
        const album=document.createElement('div')
        album.className=cls
        line(album,label,'›').onclick=()=>feedback(label+' · 离线演示')
        const wall=document.createElement('div')
        wall.className='photo-wall'
        for(const i of pics){
          const photo=pictures[i].cloneNode()
          photo.className='photo-wall-item'
          photo.onclick=()=>feedback('查看图片 · 离线演示')
          wall.append(photo)
        }
        album.append(wall)
        content.append(album)
      }
    }
    right.replaceChildren(pane)
  }
  let timer
  function feedback(text) {
    const note=q('#fixture-feedback')||document.createElement('output')
    note.id='fixture-feedback'
    note.style.cssText='position:fixed;bottom:18px;left:50%;transform:translateX(-50%);padding:8px 16px;background:#142235ed;color:white;border-radius:17px;z-index:100;pointer-events:none'
    note.textContent=text
    document.body.append(note)
    clearTimeout(timer)
    timer=setTimeout(()=>note.remove(),1600)
  }
  for(const row of rows)row.node.onclick=()=>showProfile(row)
  inbox.forEach((node,i)=>node.onclick=()=>{
    select(node)
    feed.querySelector('b').textContent=i?'新群聊':'新朋友'
    const list=requests.cloneNode(true)
    if(i){
      list.querySelector('.section-title').firstChild.textContent='群通知'
      const cards=list.querySelectorAll('.sys-notify-item')
      cards[0].querySelector('p').textContent='邀请你加入「湖边摄影小队」'
      cards[1].querySelector('p').textContent='申请加入「城市漫步计划」'
    }
    feed.querySelector('.sys-notify-list').replaceWith(list)
    right.replaceChildren(feed)
  })
  feed.onclick=e=>{
    const btn=e.target.closest('button')
    if(btn)feedback((btn.title||btn.textContent)+' · 离线演示')
  }
  const empty=document.createElement('div')
  empty.textContent='没有找到联系人'
  empty.style.cssText='padding:26px 0;text-align:center;color:var(--tqq-meta)'
  function filter(){
    const term=search.value.trim().toLowerCase()
    const list=friends.isConnected?friends:groups
    let any=false
    for(const section of list.querySelectorAll('details')){
      if(!term && section.dataset.expanded!=null){
        section.open=section.dataset.expanded==='true'
        delete section.dataset.expanded
      }
      let found=false
      for(const node of section.querySelectorAll('.contact-item')){
        node.hidden=!!term && !node.querySelector('b').textContent.toLowerCase().includes(term)
        if(!node.hidden)found=true
      }
      section.hidden=!!term && !found
      if(term && found){
        if(section.dataset.expanded==null)section.dataset.expanded=String(section.open)
        section.open=true
      }
      any ||= found
    }
    if(term && !any)list.append(empty)
    else empty.remove()
  }
  search.oninput=filter
  q('.add-btn').onclick=()=>feedback('添加联系人 · 离线演示')
  q('.manager-shell button').onclick=()=>feedback('列表管理 · 离线演示')
  tabs.forEach((tab,i)=>tab.onclick=()=>{
    tabs.forEach(el=>{el.classList.toggle('q-tab--active',el===tab);el.setAttribute('aria-selected',String(el===tab))})
    const next=i?groups:friends
    if(!next.isConnected)q('.tab-content__container').replaceChildren(next)
    filter()
  })
  if(location.hash==='#profile')showProfile(rows.find(row=>row.name==='阿哲'))
  if(location.hash==='#cover')showProfile(rows.find(row=>row.name==='小满'))
})()

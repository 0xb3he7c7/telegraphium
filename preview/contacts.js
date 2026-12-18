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
  function showProfile(item) {
    select(item.node)
    const pane=document.createElement('section')
    pane.className='contact-profile'
    pane.style.height='100%'
    pane.innerHTML='<article class="profile__body"><button aria-label="返回"></button><div class="profile__header"><div class="profile__avatar"></div>'+
      '<div class="profile__name"></div><div class="profile__status"></div></div>'+
      '<div class="profile__actions"></div><div class="profile__details"></div></article>'
    const find=s=>pane.querySelector(s)
    find('[aria-label="返回"]').onclick=()=>inbox[item.group?1:0].click()
    find('.profile__avatar').append(item.node.querySelector('img,.avatar-native').cloneNode(true))
    find('.profile__name').textContent=item.name
    const state=find('.profile__status')
    state.textContent=item.group?item.status:item.status.match(/^\[(.*?)\]/)?.[1].replace(/^[🟢📖🚫]/u,'')||item.status
    if(state.textContent.includes('在线'))state.classList.add('online')
    if(item.name==='小满'){
      const music=document.createElement('div'),badge=document.createElement('div')
      music.className='profile__music'
      music.textContent='♫ 海边来信 · 旅行日记'
      badge.className='profile__badge'
      badge.textContent='等级 LV 42'
      find('.profile__header').append(music,badge)
    }
    const actions=item.group?['进入群聊','邀请成员','分享','更多']:
      item.name==='小满'?['呼叫','静音','搜索','更多']:['发消息','语音通话','视频通话','更多']
    for(const label of actions){
      const button=document.createElement('button')
      button.textContent=label
      button.onclick=()=>{
        if(label==='静音')button.textContent=button.textContent==='静音'?'取消静音':'静音'
        feedback(label+' · 离线演示')
      }
      find('.profile__actions').append(button)
    }
    const details=item.group?[['群号',item.number],['群介绍',item.description]]:
      [['QQ 号',item.number],['个性签名',item.status.replace(/^\[.*?\]\s*/,'')||'未填写']]
    for(const [label,value] of details){
      const field=document.createElement('div')
      field.className='profile__field'
      field.innerHTML='<div class="label"></div><div class="value"></div>'
      field.firstElementChild.textContent=label
      field.lastElementChild.textContent=value
      find('.profile__details').append(field)
    }
    // Exercise optional sections with fixture data only. The runtime never
    // inserts contact controls, collects membership or opens a conversation.
    const section=cls=>{
      const node=document.createElement('div')
      node.className=cls
      find('.profile__body').append(node)
      return node
    }
    const settings=section('profile__settings')
    for(const label of item.group?['我的群昵称','群消息设置']:['修改备注','好友分组']){
      const button=document.createElement('button')
      button.textContent=label
      button.onclick=()=>feedback(label+' · 离线演示')
      settings.append(button)
    }
    const relatedTabs=section('profile__tabs')
    relatedTabs.setAttribute('role','tablist')
    const list=section(item.group?'profile__members':'profile__groups')
    const related=rows.filter(row=>item.group?!row.group&&row.node.querySelector('img'):row.group)
    for(const label of item.group?['群成员','管理员']:['共同群聊','共同好友']){
      const tab=document.createElement('button')
      tab.setAttribute('role','tab')
      tab.textContent=label
      tab.onclick=()=>{
        for(const el of relatedTabs.children)el.setAttribute('aria-selected',String(el===tab))
        const peers=tab===relatedTabs.firstChild?related:item.group?related.slice(0,1):
          rows.filter(r=>!r.group&&r!==item&&r.node.querySelector('img')).slice(0,2)
        list.replaceChildren()
        for(const peer of peers){
          const row=document.createElement('button')
          row.append(peer.node.querySelector('img').cloneNode(),peer.name)
          row.onclick=()=>{tabs[peer.group?1:0].click();showProfile(peer)}
          list.append(row)
        }
      }
      relatedTabs.append(tab)
    }
    relatedTabs.firstChild.click()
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
  q('.manager-shell button').onclick=()=>feedback('好友管理器 · 离线演示')
  tabs.forEach((tab,i)=>tab.onclick=()=>{
    tabs.forEach(el=>{el.classList.toggle('q-tab--active',el===tab);el.setAttribute('aria-selected',String(el===tab))})
    const next=i?groups:friends
    if(!next.isConnected)q('.tab-content__container').replaceChildren(next)
    filter()
  })
  if(location.hash==='#profile')showProfile(rows.find(row=>row.name==='阿哲'))
  if(location.hash==='#cover')showProfile(rows.find(row=>row.name==='小满'))
})()

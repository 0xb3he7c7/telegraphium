;(() => {
  'use strict'
  if (window.top !== window || location.protocol !== 'app:' ||
      location.pathname !== '/renderer/index.html' || window.__tqqFriendship) return
  window.__tqqFriendship = true
  const selector = '[data-tqq-directory] [data-tqq-profile-body="buddy"]'
  const slot = '.buddy-profile__info-uin'
  let current, scheduled = false

  function node(tag, text, cls) {
    const el = document.createElement(tag)
    if (text != null) el.textContent = text
    if (cls) el.className = cls
    return el
  }
  function dateLine(ms) {
    if (!ms) {
      const row=node('div',null,'tgr-date')
      row.append(node('span','添加好友时间','tgr-label'),node('div','未知'))
      return row
    }
    // Count calendar boundaries in China, even when the Mac is abroad.
    const local = time => time + 28800000
    const day = time => Math.floor(local(time) / 86400000)
    const d = new Date(local(ms))
    const days = Math.max(0, day(Date.now()) - day(ms))
    const title = d.getUTCFullYear()+'年'+(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日'
    const row = node('div',null,'tgr-date')
    const value = node('div',title)
    value.append(node('span',days ? '已相识 '+days+' 天' : '今天成为好友','tgr-days'))
    row.append(node('span','添加好友时间','tgr-label'),value)
    return row
  }
  function groupLine({count,groups}) {
    const expandable = groups.length > 0
    const wrap = node(expandable ? 'details' : 'div',null,'tgr-groups')
    const title = node(expandable ? 'summary' : 'div',null,'tgr-summary')
    title.append(node('span','共同群聊'),node('span',count == null ? '未知' : count+' 个','tgr-count'))
    wrap.append(title)
    if (expandable) {
      const list = node('ul')
      for (const {name,code} of groups) {
        const row = node('li')
        row.append(node('span',name || '群号 '+code))
        if (name && code) row.append(node('span',code,'tgr-number'))
        list.append(row)
      }
      wrap.append(list)
    }
    if (count > groups.length) wrap.append(node('div',expandable ?
      'QQ 当前仅提供 '+groups.length+' 个群名' : 'QQ 当前仅提供数量','tgr-note'))
    return wrap
  }
  function statusLine(state,space) {
    const row = node('div',null,'tgr-fallback')
    const retry = node('button','重试')
    retry.type = 'button'
    retry.setAttribute('aria-label','重新读取好友关系')
    retry.onclick = () => request(state)
    row.append(node('span',space ? '内置空间的登录状态尚未就绪' : '暂时无法读取好友关系'),retry)
    return row
  }
  function selection() {
    if (!/^#\/main\/contact(?:\/|$)/.test(location.hash)) return null
    const card = document.querySelector(selector)
    if (!card?.isConnected || !card.getClientRects().length ||
        card.closest('[hidden],[aria-hidden="true"]') || card.querySelector('[data-tqq-profile-action="edit"]')) return null
    const host = card.querySelector(slot)
    const uin = host?.querySelector('.uin-box')?.textContent?.trim().match(/^(?:QQ\s*)?([1-9]\d{4,11})$/i)?.[1]
    return uin ? {card,host,uin} : null
  }
  function matches(s) {
    if (!s || current !== s) return false
    const next = selection()
    return next && next.host === s.host && next.uin === s.uin
  }
  function clear() {
    if (!current) return
    const old = current
    current = null
    clearTimeout(old.timer)
    old.panel.remove()
    if (old.pending) api.invoke('cancel').catch(()=>{})
  }
  async function request(state) {
    if (!matches(state) || state.pending) return
    state.pending = true
    let info
    try { info = await api.invoke('selected') } catch { info = {status:'unavailable',uin:state.uin} }
    state.pending = false
    if (!matches(state)) return
    if (!info || info.uin !== state.uin) {
      state.panel.remove()
      // The QQ user model may finish later than its visible UIN.
      if (++state.attempts < 4) state.timer = setTimeout(()=>request(state),90*state.attempts**2)
      return
    }
    const rows = []
    state.needsSpace = info.status === 'space'
    if (info.status === 'ok') {
      rows.push(dateLine(info.since),groupLine(info))
    } else rows.push(statusLine(state,state.needsSpace))
    state.panel.replaceChildren(...rows)
    if (!state.panel.isConnected) state.host.after(state.panel)
  }
  function sync() {
    scheduled = false
    const next = selection()
    if (next && current && next.host === current.host && next.uin === current.uin) return
    clear()
    if (!next) return
    const panel = node('section')
    panel.setAttribute('data-tqq-friendship','')
    panel.setAttribute('aria-label','好友关系')
    const state = current = {...next,panel,pending:false,attempts:0}
    request(state)
  }
  function schedule() {
    if (scheduled) return
    scheduled = true
    requestAnimationFrame(sync)
  }
  new MutationObserver(changes=>{
    if (!current && !location.hash.startsWith('#/main/contact')) return
    if (current && (!current.host.isConnected || changes.some(m=>current.host.contains(m.target)))) clear()
    schedule()
  }).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,
    attributeFilter:['data-tqq-profile-body','data-tqq-profile-action','data-tqq-directory','aria-hidden','hidden']})
  window.addEventListener('hashchange',schedule)
  window.addEventListener('focus',()=>{
    if (current?.needsSpace) request(current)
    else schedule()
  })
  window.addEventListener('pagehide',clear)
  schedule()
})()

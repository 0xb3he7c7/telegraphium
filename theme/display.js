// telegraphium · ForgeQQ display helpers. All state is local to the current view.
// Never move a row or change its content. One local lens for the header.
(() => {
  'use strict'
  // A window may be reported during startup and again after it loads.
  // Register exactly one set of observers and scroll handlers per document.
  if (window.__telegraphiumDisplay) return
  window.__telegraphiumDisplay=true
  // Opted-in personal build. Set to false for local-only thumbnails.
  const allowTencentAvatars = true
  const themeRoles = {};
  // ForgeQQ display-only API. Never use a presentation hint for permissions.
  (function (root) {
    'use strict'
    const names = new Map([
      ['owner', 'owner'], ['群主', 'owner'],
      ['admin', 'admin'], ['管理员', 'admin'], ['群管理员', 'admin'],
      ['member', 'member'], ['群成员', 'member'], ['普通成员', 'member'], ['成员', 'member']
    ])
    const attr = (node, name) => node.getAttribute(name)
    const part = node => attr(node, 'data-fq-part')
    const hasClass = (node, pattern) => pattern.test(attr(node, 'class') || '')
    const quote = node => /^quote(?:-title|-content)?$/.test(part(node)) ||
      hasClass(node, /(?:^|\s)(?:reply-element|reply-message__inner|reply-title|reply-content)(?:\s|$)/)
    const scope = node => attr(node, 'data-fq-role-scope') != null ||
      /^(?:message-item|message-container|group-member)$/.test(attr(node, 'data-fq-region')) ||
      hasClass(node, /(?:^|\s)(?:group-member-item|group-member-list__item|group-members__item|message-container|ml-item)(?:\s|$)/)
    const decode = value => names.get(String(value).trim().toLowerCase()) || 'unknown'

    function getGroupRole(element) {
      if (!element || typeof element.getAttribute !== 'function') return 'unknown'
      let owner = null
      for (let node = element; node?.getAttribute; node = node.parentElement) {
        if (quote(node)) return 'unknown'
        if (!owner && scope(node)) owner = node
      }
      const roster = hasClass(owner || element, /(?:^|\s)(?:group-member-item|group-member-list__item|group-members__item)(?:\s|$)/)
      const stack = [owner || element]
      let role = null
      function claim(value) {
        const result = decode(value)
        role = role && role !== result ? 'unknown' : result
      }
      while (stack.length) {
        const node = stack.pop()
        if (quote(node) || /^(?:group-title|content-wrapper|content|bubble|text|text-normal|card|image)$/.test(part(node)) ||
            hasClass(node, /(?:^|\s)(?:user-title|group-title|message-content__wrapper|msg-content-container)(?:\s|$)/)) continue
        // Do not treat generic titles, numerical levels or names as role fields.
        for (const key of ['data-fq-role', 'data-fq-role-title']) {
          const value = attr(node, key)
          if (value != null) claim(value)
        }
        for (const key of ['data-group-role','data-member-role']) {
          const value=attr(node,key)
          if (value && decode(value)!=='unknown') claim(value)
        }
        const dedicated = hasClass(node, /(?:^|\s)(?:group-member-role|member-role|group-member__role|group-member-item__role|group-member-label__role)(?:\s|$)/) ||
          (roster && (part(node)==='group-role' || hasClass(node, /(?:^|\s)(?:role|role-tag|group-member-label)(?:\s|$)/)))
        if (hasClass(node, /(?:^|\s)(?:group-member-label|group-member-role|member-role)--owner(?:\s|$)/)) claim('owner')
        if (hasClass(node, /(?:^|\s)(?:group-member-label|group-member-role|member-role)--admin(?:\s|$)/)) claim('admin')
        if (dedicated || part(node) === 'group-role' || hasClass(node, /(?:^|\s)group-member-label(?:\s|$)/)) {
          for (const key of ['aria-label', 'title']) {
            const label = attr(node, key)
            if (label && decode(label) !== 'unknown') claim(label)
          }
          if (dedicated && decode(node.textContent) !== 'unknown') claim(node.textContent)
        }
        for (const child of node.children || []) if (child?.getAttribute) stack.push(child)
      }
      return role || 'unknown'
    }

    const api = Object.freeze({ getGroupRole })
    root.ForgeQQThemeRoles = api
  })(themeRoles)

  const LIST = '.ml-list, [data-fq-region="message-list"]'
  const AREA = '.chat-msg-area, [data-fq-region="message-area"]'
  const ROW = '.ml-item, [data-fq-region="message-item"]'
  const DIVIDER = '.message__timestamp, [data-fq-part="time-divider"], .unread-divider, .unread-marker, .message-unread-line, [data-fq-part="unread-divider"]'
  const NOTICE = '.gray-tip-message, .system-message, .recall-message, .lz-recall, [data-fq-part="system-message"]'
  const BREAK = DIVIDER + ', ' + NOTICE
  const observed = new WeakSet()
  const reduceMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)')

  // A local, static displacement map for the header's backdrop only.
  // Red bends the sides, green bends the top/bottom. The centre is neutral.
  function installLens() {
    if (!document.body || document.getElementById('tqq-header-optics') ||
        !CSS.supports('backdrop-filter', 'url("#tqq-header-lens")')) return
    const svg = (name, attrs) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', name)
      for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
      return el
    }
    const strip = `<svg xmlns="http://www.w3.org/2000/svg" width="680" height="50" preserveAspectRatio="none">
      <linearGradient id="side">
        <stop stop-color="#ef0000"/><stop offset=".012" stop-color="#ad0000"/>
        <stop offset=".038" stop-color="#800000"/><stop offset=".962" stop-color="#800000"/>
        <stop offset=".988" stop-color="#520000"/><stop offset="1" stop-color="#110000"/>
      </linearGradient>
      <linearGradient id="edge" x2="0" y2="1">
        <stop stop-color="#00ee00"/><stop offset=".08" stop-color="#00bc00"/>
        <stop offset=".23" stop-color="#008800"/><stop offset=".42" stop-color="#008000"/>
        <stop offset=".58" stop-color="#008000"/><stop offset=".77" stop-color="#007800"/>
        <stop offset=".92" stop-color="#004400"/><stop offset="1" stop-color="#001200"/>
      </linearGradient>
      <rect width="100%" height="100%" fill="url(#side)"/>
      <rect width="100%" height="100%" fill="url(#edge)" style="mix-blend-mode:screen"/>
    </svg>`
    const root = svg('svg', {id:'tqq-header-optics',width:0,height:0,'aria-hidden':'true',focusable:'false'})
    const defs = svg('defs', {})
    const rect = { x:'0%', y:'0%', width:'100%', height:'100%' }
    const lens = svg('filter', { ...rect, id:'tqq-header-lens', 'color-interpolation-filters':'sRGB' })
    lens.append(svg('feImage', { ...rect, href:'data:image/svg+xml,' + encodeURIComponent(strip), preserveAspectRatio:'none', result:'curve' }),
      svg('feDisplacementMap', {in:'SourceGraphic',in2:'curve',scale:12,xChannelSelector:'R',yChannelSelector:'G'}))
    defs.append(lens)
    root.append(defs)
    document.body.append(root)
    document.body.setAttribute('data-tqq-optics','')
  }

  function sender(box, row, header) {
    const avatar = header ? header.avatar : box.querySelector('.avatar-span,.avatar-native,.message-container__avatar,.group-member-avatar,[data-fq-part="avatar"]')
    const name = header ? header.name : box.querySelector('.user-name,.message-container__sender-name,.group-member-name,.group-member-item__name,.group-member__name,.member-name,[data-fq-part="sender-name"]')
    const part=name?.firstElementChild
    const label=part?.classList.contains('text-ellipsis') && !part.classList.contains('group-member-label') && !part.classList.contains('user-title') ?
      part : name?.querySelector('.nickname, .user-name__text, .text-ellipsis:not(.group-member-label,.user-title)')
    const directName = name?.firstChild?.nodeType===3 && name.firstChild.nodeValue.trim() ? name.firstChild : name
    const nativeTime=header?.clockNode
    const nick = name && !label && directName===name && nativeTime?.parentElement===name ?
      [...name.childNodes].filter(n=>n!==nativeTime).map(n=>n.textContent).join('').trim() :
      (label || directName)?.textContent.trim()
    const face = avatar?.getElementsByClassName('avatar-native')[0] || avatar?.getElementsByClassName('message-container__avatar')[0] || avatar
    const first = avatar?.tagName==='IMG' ? avatar : avatar?.getElementsByTagName('img')[0]
    const image = first && (first.classList.contains('avatar-pendant') || first.classList.contains('avatar-decoration')) ?
      avatar.querySelector('img:not(.avatar-pendant,.avatar-decoration)') : first
    const key = row.dataset.fqSenderKey || box.dataset.fqSenderKey || row.dataset.senderUid || row.dataset.senderUin || row.dataset.senderId || row.dataset.uid || row.dataset.uin ||
      avatar?.dataset.uid || avatar?.dataset.uin || face?.dataset.uid || face?.dataset.uin || image?.dataset.uid || image?.dataset.uin
    const alt = avatar?.getAttribute('aria-label')?.trim() || face?.getAttribute('aria-label')?.trim()
    const src = image?.getAttribute('src') || image?.currentSrc || face?.style.backgroundImage ||
      avatar?.style.backgroundImage || face?.querySelector('[style*="background-image"]')?.style.backgroundImage
    // A sender may be identified on the inner message instead of the row.
    // Use it only for roster matching, never for grouping or avatar fetching.
    const roleKey=header && !key && name ? rosterSenderKey(row,box) : null
    return { key, roleKey, nick, src, alt, image }
  }

  function rosterSenderKey(row,box) {
    const message=row.getElementsByClassName('message')[0]
    const uid=box.dataset.senderUid || box.dataset.senderUin || box.dataset.senderId ||
      message?.dataset.senderUid || message?.dataset.senderUin || message?.dataset.senderId
    if (uid) return uid
    const id=row.dataset.msgId || row.dataset.messageId || row.dataset.msgid || row.id.replace(/^(?:ml-item-|msg-)(?=\d+$)/,'')
    if (!id || !message) return null
    try {
      const p=viewProps(message) || message.__vueParentComponent?.props
      const record=p?.msgRecord || p?.messageRecord
      const room=row.closest('[data-fq-group-key],[data-peer-uid],[data-group-id],[data-chat-id]')?.dataset || {}
      if (record && idOf(record)===id && matchesRoom(p,room) && matchesRoom(record,room)) {
        const key=record.senderUid || record.senderUin
        if (typeof key==='string' || Number.isSafeInteger(key)) return String(key)
      }
    } catch { /* The row was recycled. */ }
    return null
  }
  // Roles come from marked UI fields only. A nickname, message, quote,
  // honour or level named "管理员" is not evidence of a role.
  const PANEL = '.two-col-layout, .message-panel, [data-fq-region="main-layout"]'
  const MEMBERS = '.group-member-list, .group-panel .group-members'
  const {getGroupRole} = themeRoles.ForgeQQThemeRoles
  function visualKey(person) {
    if (!person.nick || !person.src || person.src==='none') return null
    const source=person.src.replace(/^url\(["']?(.*?)["']?\)$/,'$1')
    return 'a:'+clean(person.nick)+'\n'+source
  }
  function rosterRole(person,roles) {
    if (!roles.size) return null
    const raw=person.key || person.roleKey
    const key=raw && raw!=='0' ? raw : null
    if (key && roles.has('k:'+key)) return roles.get('k:'+key)
    const alias=roles.get(visualKey(person))
    if (!alias || (key && alias.key && key!==alias.key)) return null
    return alias.role
  }

  const MEMBER = '.group-member-item,.group-member-list__item,.group-members__item,[data-fq-part="group-member"]'
  const rosterData = new WeakMap()
  function visibleRoles(list,state) {
    state.members=[]
    const panel = panelOf(list)
    if (!panel || currentList(panel,list)!==list) return new Map()
    const native=panel.getElementsByClassName('group-member-list')
    const rosters = [...(native.length ? native : panel.querySelectorAll(MEMBERS))].filter(e => !e.hidden && e.getClientRects().length)
    if (rosters.length!==1) return new Map()
    const roster=rosters[0]
    let data=rosterData.get(roster)
    if (!data) {
      data={cache:new WeakMap(),dirty:true,order:null}
      rosterData.set(roster,data)
    }
    if (data.dirty) {
      const roles=new Map(),people=[]
      if (!data.order) data.order=roster.querySelectorAll(MEMBER)
      for (const el of data.order) {
        let record=data.cache.get(el)
        if (!record) {
          const person=sender(el,el)
          const key=person.key && person.key!=='0' ? person.key : null
          const alias=visualKey(person)
          record={person,key,alias,role:key || alias ? getGroupRole(el) : null}
          data.cache.set(el,record)
        }
        const {person,key,role,alias}=record
        people.push(person)
        if (key) roles.set('k:'+key,roles.has('k:'+key) ? null : role)
        if (alias) roles.set(alias,roles.has(alias) ? null : record)
      }
      data.roles=roles
      data.people=people
      data.dirty=false
    }
    state.members=data.people
    return data.roles
  }
  function changedMembers(roster,records) {
    const data=rosterData.get(roster)
    if (!data) return refreshPanel(panelOf(roster))
    for (const event of records) {
      const target=event.target.nodeType===1 ? event.target : event.target.parentElement
      const attr=event.attributeName
      if (!target || (attr && target.getAttribute(attr)===event.oldValue)) continue
      if (attr==='style' && !target.closest('.avatar-native,.avatar-span,.group-member-avatar,[data-fq-part="avatar"]')) continue
      const member=target.closest(MEMBER)
      if (member) data.cache.delete(member)
      if (!member || (attr==='class' && target===member)) {
        data.order=null
        for (const node of event.addedNodes) {
          if (node.nodeType!==1) continue
          if (node.matches(MEMBER)) data.cache.delete(node)
          else node.querySelectorAll(MEMBER).forEach(el=>data.cache.delete(el))
        }
      }
      data.dirty=true
    }
    if (data.dirty) refreshPanel(panelOf(roster))
  }

  const roleField='[data-fq-role],[data-fq-role-title],[data-group-role],[data-member-role]'
  const roleNode='.member-role,.group-member-role,.group-member-label__role,.group-member__role,.group-member-item__role,.group-member-label--owner,.group-member-label--admin,.group-member-role--owner,.group-member-role--admin,.member-role--owner,.member-role--admin'
  const titleNode='.group-title,.user-title,.special-title,.group-special-title,[data-fq-part="group-title"]'
  const levelPrefix=/^lv\s*\.?\s*\d+/i
  function labelFor(row,box,person,roles,name) {
    // QQ can put the dedicated role after the level or in a sibling tag.
    const last=name?.lastElementChild
    const flat=last && !last.childElementCount && name.childElementCount===2 &&
      !name.firstElementChild.childElementCount && name.firstElementChild.className==='text-ellipsis' &&
      /^group-member-label(?: q-tag(?: q-tag--[a-z]+)?)?$/.test(last.className) &&
      !last.hasAttribute('data-fq-role-title') && last.getAttribute('data-fq-part')!=='group-title'
    const dedicated=flat ? null : name?.querySelector(roleNode)
    const badge=flat ? last : name?.querySelector('.group-member-label,.group-level,[data-fq-part="group-role"]') || dedicated
    const badgeText=badge?.textContent.trim() || ''
    // Only the native member badge has these variants. Never use computed
    // colours, the nickname, or unrelated tags to identify a sender.
    const native=badge?.classList.contains('q-tag') && badge.classList.contains('group-member-label') ? badge :
      badge?.childElementCount ? badge.querySelector('.q-tag') : null
    const orange=native?.classList.contains('q-tag--orange')
    const blue=native?.classList.contains('q-tag--blue')
    const purple=native?.classList.contains('q-tag--purple')
    const variant=Number(!!orange)+Number(!!blue)+Number(!!purple)===1
    const plain=!purple && /^(?:群主|群?管理员)$/.test(badgeText)
    const title=(!flat && name?.querySelector(titleNode)) || (plain ? null : badge)
    const text=title===badge ? badgeText : title?.textContent.trim() || ''
    const declared=row.matches(roleField) || box.matches(roleField) || name?.matches(roleField) || name?.querySelector(roleField)
    const direct=declared || dedicated || badge?.hasAttribute('title') || badge?.hasAttribute('aria-label') ? getGroupRole(row) : 'unknown'
    const roleClaim=declared || dedicated && (dedicated.textContent.trim() || dedicated.title ||
      dedicated.getAttribute('aria-label') || dedicated.matches('[class*="--admin"],[class*="--owner"]'))
    const actual=direct==='unknown' && !roleClaim ? rosterRole(person,roles) : direct
    const role=actual==='admin' || actual==='owner' ? actual : 'neutral'
    // A combined level label is a paint hint only. Keep the shared role API
    // independent of title text, and never override explicit role evidence.
    const levelRole=/^lv\s*\.?\s*\d+\s*(群主|群?管理员)$/i
    const separateBadge=badge && title && badge!==title && !title.contains(badge)
    const fallback=!roleClaim && (!actual || actual==='unknown')
    const staffHint=fallback && variant && (orange ? 'owner' : blue ? 'admin' : null)
    const suffix=fallback && !purple &&
      (text.match(levelRole)?.[1] || (separateBadge && (plain ? badgeText : badgeText.match(levelRole)?.[1])))
    const accent=staffHint || (suffix ? (suffix==='群主' ? 'owner' : 'admin') : null)
    // A plain q-tag is a level even when QQ omits the LV number.
    const custom=text && !levelPrefix.test(text) && !title.classList.contains('group-level') &&
      (!native || (variant && purple) || (!flat && title.matches('.special-title,.group-special-title')))
    const priority=(custom || (native && !levelRole.test(text))) && (role==='neutral' ? accent : role)
    return {name,badge,plain,title,role,accent,custom,priority,hasText:!!text || (!plain && !!badgeText)}
  }
  const paintedLabels=new WeakMap()
  function paintLabel(el,label) {
    const old=paintedLabels.get(el)
    if (old?.name && old.name!==label?.name) mark(old.name,'data-tqq-priority',null)
    if (old?.badge && old.badge!==label?.badge) mark(old.badge,'data-tqq-badge',null)
    if (old?.title && old.title!==label?.title) {
      mark(old.title,'data-tqq-custom',null)
      mark(old.title,'data-tqq-accent',null)
    }
    if (label) paintedLabels.set(el,label)
    else paintedLabels.delete(el)
    mark(el,'data-tqq-role',label?.role || null)
    if (!label) { mark(el,'data-tqq-role-only',null); return }
    const {name,badge,plain,title,priority}=label
    if (name) mark(name,'data-tqq-priority',priority ? (priority==='owner' ? '群主' : '管理员') : null)
    if (badge) mark(badge,'data-tqq-badge',plain ? 'role' : 'title')
    if (title) {
      mark(title,'data-tqq-custom',label.custom && !priority ? '' : null)
      mark(title,'data-tqq-accent',label.accent)
    }
    mark(el,'data-tqq-role-only',!label.hasText && label.role!=='neutral' ? '' : null)
  }

  function mark(node, attr, value) {
    if (node.getAttribute(attr) === value) return
    // Presence-only CSS attributes use an empty string. Only null clears a flag.
    if (value != null) node.setAttribute(attr, value)
    else node.removeAttribute(attr)
  }


  // Verified clocks come from this row only. Keep all estimates separate.
  const TIME = '.only-time,.message-time,.msg-time,.message__time,.message-container__time,.timestamp,time,[data-fq-part="message-time"]'
  const SEPARATOR = '.message__timestamp,[data-fq-part="time-divider"]'
  const TYPE = '[data-fq-chat-type],[data-chat-type],[data-fq-conversation-type],[data-peer-type]'
  const pad = n => String(n).padStart(2, '0')

  function readTime(value) {
    const raw = typeof value==='string' && value.trim().replace(/^(?:发送时间|消息时间|时间)\s*[:：]?\s*/,'')
    if (!raw) return
    const unix = /^\d{10}(?:\d{3})?$/.test(raw)
    if (unix || /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?$/.test(raw)) {
      const d = new Date(unix ? Number(raw) * (raw.length === 10 ? 1000 : 1) : raw)
      if (!isNaN(d.getTime())) return { day: d.toDateString(), timestampMs: d.getTime(),
        time: d.getHours()*3600 + d.getMinutes()*60 + d.getSeconds(),
        label: pad(d.getHours()) + ':' + pad(d.getMinutes()) }
      return
    }
    const m = raw.match(/^(?:(今天|昨天|前天|(?:\d{4}[-/年])?\d{1,2}[-/月]\d{1,2}日?)\s+)?([01]?\d|2[0-3])[:：]([0-5]\d)(?:[:：]([0-5]\d))?$/)
    if (m) return { day: m[1], timestampMs: null, time: Number(m[2])*3600 + Number(m[3])*60 + Number(m[4] || 0), label: pad(m[2])+':'+m[3] }
  }

  const CLOCK_ATTRS=['data-fq-message-time','data-msg-time','data-message-time','data-timestamp',
    'data-msgtime','data-msg-time-ms','data-msg-timestamp','data-send-time','data-sent-at','data-time']
  // Also accept explicit metadata on a sibling of the payload. Generic
  // data-time/data-timestamp belong only to the row's own content path.
  const isClockField=key=>key!=='data-time' && key!=='data-timestamp' && CLOCK_ATTRS.includes(key)
  // Collect structural hints in one walk. Avoid a dozen independent queries
  // over each incoming row, and never parse a quoted user's text as metadata.
  const soloEmoji=/^(?:\p{Regional_Indicator}{2}|[0-9#*]\ufe0f?\u20e3|\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?(?:\u200d\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?)*)$/u
  const emojiOnly=/^(?:\p{Regional_Indicator}{2}|[0-9#*]\ufe0f?\u20e3|\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?(?:\u200d\p{Extended_Pictographic}\ufe0f?\p{Emoji_Modifier}?)*)+$/u
  // Recognize only the native repeat affordance, never a message saying "+1".
  const repeatClass=/(?:^|[\s_-])(?:repeat(?:er)?|add[-_]?(?:one|1)|plus[-_]?(?:one|1))(?:[\s_-]|$)/i
  const repeatLabel=/^(?:[+＋]\s*1|加一|复读(?:消息|这条消息|\s*[+＋]1)?|跟着发|再发一次)$/
  function repeatAction(node,classes) {
    const glyph=node.localName==='use' && (node.getAttribute('href') || node.getAttribute('xlink:href'))
    const named=repeatClass.test(classes) || (glyph && glyph.startsWith('#') && repeatClass.test(glyph.slice(1)))
    const literal=node.childNodes.length===1 && node.firstChild.nodeType===3 && node.firstChild.length<=4 &&
      /^[+＋]1$/.test(node.firstChild.nodeValue.trim()) && !node.closest('.message-content,.msg-content-container')
    if (!named && !literal && node.tagName!=='BUTTON' && !node.hasAttribute('role') && !node.hasAttribute('aria-label') &&
        !node.hasAttribute('title') && !node.classList.contains('icon-item') && !node.classList.contains('q-icon')) return
    if (node.closest('.reply-element,.forward-msg,.user-name,.text-normal,.text-element,.reaction-item,.more-reaction-item,.avatar-span,.file-element,.message-tips .reaction-list')) return
    const button=node.closest('button,[role="button"],.icon-item') ||
      (glyph && node.closest('.q-icon,svg')) || node
    if (!button.closest('.message-container')) return
    if (named || repeatLabel.test(button.getAttribute('aria-label') || '') ||
        repeatLabel.test(button.title || '') ||
        (button.childElementCount===0 && repeatLabel.test(button.textContent.trim()))) return button
  }
  function rowHints(row) {
    if (window.ForgeQQThemeMessages?.isPlainTextRow?.(row)) {
      const text=row.getElementsByClassName('text-normal')[0]?.firstChild
      if (text?.nodeType===3) return {plain:true,times:[],sticker:text.length<=128 && emojiOnly.test(text.nodeValue.trim())}
    }
    const hints={times:[]}
    const walker=document.createTreeWalker(row,NodeFilter.SHOW_ELEMENT)
    for (let node=walker.nextNode();node;node=walker.nextNode()) {
      const classes=node.getAttribute('class') || ''
      const part=node.getAttribute('data-fq-part')
      if (!hints.repeat) hints.repeat=repeatAction(node,classes)
      if (part==='system-message' || /(?:^|\s)(?:gray-tip-message|system-message|recall-message|lz-recall)(?:\s|$)/.test(classes)) hints.notice=true
      if (!hints.divider && (part==='time-divider' || part==='unread-divider' ||
          /(?:^|\s)(?:message__timestamp|unread-divider|unread-marker|message-unread-line)(?:\s|$)/.test(classes))) hints.divider=node
      if (part==='quote-title' || /(?:^|\s)reply-title(?:\s|$)/.test(classes)) hints.quote ||= node
      // Before a download QQ renders only a poster; no <video> exists yet.
      if (node.tagName==='VIDEO' || part==='video' || /(?:^|\s)(?:video-element|short-video-element|video-thumb|video-thumb-placeholder|mix-message__container--video)(?:\s|$)/.test(classes)) hints.video=true
      // Some QQ voice rows expose only a duration accessibility label.
      // Never interpret a message's text or the duration as its timestamp.
      if (!hints.voice && (part==='voice' || part==='audio' ||
          /(?:^|\s)(?:ptt-message(?:__container|__inner)?|(?:audio-bubble__)?ptt-element(?:__top-area)?|voice-element|mix-message__container--ptt)(?:\s|$)/.test(classes) ||
          /^语音\s*\d+(?:\.\d+)?\s*秒$/.test(node.getAttribute('aria-label') || ''))) hints.voice=node
      if (part==='card' || /(?:^|\s)(?:ark-msg-content-container|ark-element|rich-ui-app-container|rich-ui-app-wrapper)(?:\s|$)/.test(classes)) hints.app=true
      if (/(?:^|\s)(?:normal-file|file-element)(?:\s|$)/.test(classes)) hints.file ||= node
      if (part==='image' || /(?:^|\s)pic-element(?:\s|$)/.test(classes)) hints.media=true
      if ((part==='text' || node.classList.contains('text-normal')) && node.childNodes.length===1 &&
          node.firstChild.nodeType===3 && node.firstChild.length<=128 && emojiOnly.test(node.firstChild.nodeValue.trim())) hints.sticker=true
      if (part==='sticker' || /(?:^|\s)(?:market-face|market-face-element|face-element|face-element--big|face-element--large|big-face-element|big-emoji|mix-message__container--lottie-face|mix-message__container--market-face|mix-message__container--face)(?:\s|$)/.test(classes)) hints.sticker=true
      if (part==='message-time' || node.tagName==='TIME' ||
          /(?:^|\s)(?:only-time|message-time|msg-time|message__time|message-container__time|timestamp|user-name__time|message__time-info|time)(?:\s|$)/.test(classes) ||
          node.getAttributeNames().some(isClockField))
        hints.times.push(node)
    }
    return hints
  }

  const INSIDE_QUOTE='.reply-element,.reply-message__inner,.reply-content,.reply-title,[data-fq-part="quote"],[data-fq-part="quote-content"],.message-tips,.forward-msg,.file-element,.ark-msg-content-container,[data-fq-part="card"]'
  function fieldTime(node) {
    if (!node) return
    if (node.getAttributeNames().some(key=>CLOCK_ATTRS.includes(key))) {
      for (const key of CLOCK_ATTRS) {
        const t=readTime(node.getAttribute(key))
        if (t) return t
      }
    }
    // Only primitive time fields of the element itself, never message text.
    for (const k of ['msgTime','messageTime','sentAt']) {
      if (!Object.hasOwn(node,k)) continue
      const value=node[k]
      if (typeof value==='number' || typeof value==='string') {
        const t=readTime(String(value))
        if (t) return t
      }
    }
  }
  function timeOf(node) {
    if (!node) return
    return fieldTime(node) || readTime(node.getAttribute('datetime')) || readTime(node.getAttribute('title')) ||
      readTime(node.getAttribute('aria-label')) || readTime(node.textContent)
  }
  function exactLabel(node) {
    for (const k of ['title','aria-label']) {
      const label=node.getAttribute(k)
      if (label && /^(?:\s*(?:发送时间|消息时间|时间)|\s*(?:\d{4}[-/年])?\d\d?[-/月]\d\d?)/.test(label)) {
        const time=readTime(label)
        if (time) return time
      }
    }
  }
  // Read only properties already supplied to this render node. Do not walk
  // parent components or inspect a global message store.
  function viewProps(node) {
    return node?.$props || node?.__vueParentComponent?.proxy?.$props || node?.__vue__?.$props
  }
  // Some renderers publish the root .message component separately from
  // its DOM parent. Only accept a record bound to this exact message ID.
  function componentTime(info) {
    if (!info.id) return
    const first=info.el.firstElementChild
    const message=first?.classList.contains('message') ? first : info.el.getElementsByClassName('message')[0]
    const list=info.el.closest('.ml-list')
    const room=list?.closest('[data-fq-group-key],[data-peer-uid],[data-group-id],[data-chat-id]')?.dataset || list?.dataset || {}
    let result
    try {
      const inputs=[message?.__vnode?.props, message?.__vueParentComponent?.vnode?.props]
      if (Array.isArray(message?.__VUE__)) {
        for (const view of message.__VUE__) inputs.push(view?.props)
      }
      // Production builds may expose props only through the mounted list.
      // Ignore sender labels, avatars and quoted/forwarded content.
      if (list) for (const {vm,host} of mountedOwners(list,info.el)) {
        if (host.matches('.ml-item,.message,.message-native,.message-container')) inputs.push(vm.props)
      }
      for (const input of inputs) {
        if (!input || !matchesRoom(input,room)) continue
        const direct=input.msgRecord ?? input.messageRecord
        const item=direct ? null : input.item
        const record=direct ?? item?.msgRecord ?? item?.messageRecord ?? item?.data
        if (!record || idOf(record)!==info.id || !matchesRoom(record,room)) continue
        if (item && (!matchesRoom(item,room) || (idOf(item)!=='' && idOf(item)!==info.id))) continue
        const value=record.msgTimeMs ?? record.msgTime ?? record.messageTime ?? record.sentAt ?? record.sendTime
        if (!['string','number','bigint'].includes(typeof value)) continue
        const stamp=readTime(String(value))
        if (!stamp) continue
        if (result && result.label!==stamp.label) return
        result=stamp
      }
    } catch { return }
    return result
  }

  // The high word of some QQ row IDs is close to the displayed minute,
  // but may be hours off. It is never a verified date or timestamp.
  function candidateMinute(info) {
    if (!info.id || info.id!==info.el.id || !/^[1-9]\d{18}$/.test(info.id)) return
    const d=new Date(Number(BigInt(info.id)>>32n)*1000)
    return d.getHours()*60+d.getMinutes()
  }
  const minuteOf=stamp=>Math.floor(stamp.time/60)

  // Never feed estimates into the clock cache, the host API or grouping.
  // The two passes only visit cached rows. A separator ends the search even
  // when the original HH:mm label was folded into its own bubble.
  function estimateClocks(rows) {
    let next
    for (let i=rows.length-1;i>=0;i--) {
      const info=rows[i]
      info.nextClock=next
      if (info.stamp) next=info.stamp
      if (!info.current || info.boundary) next=undefined
    }
    let left,previousMinute
    for (const info of rows) {
      if (info.boundary || !info.current) {
        left=info.segment || info.leadingClock
        previousMinute=undefined
      }
      const right=info.nextClock
      let estimate=null
      if (info.stamp) {
        left=info.stamp
        previousMinute=info.minute
      } else if (info.current && info.minute!=null && (left || right)) {
        const lo=left && minuteOf(left), hi=right && minuteOf(right)
        const m=info.minute
        const relative=m-previousMinute
        let minute
        if ((!left || lo<=m) && (!right || m<=hi) &&
            ((left && m-lo<=5) || (right && hi-m<=5))) {
          minute=m
        } else if (left && right && lo===hi) {
          minute=lo
        } else if (left && previousMinute!=null && relative>=0 && relative<=5 &&
                   Math.abs(previousMinute-lo)>5 && lo+relative<1440 &&
                   (!right || lo+relative<=hi)) {
          // A received batch can have a clock offset. Use only a short
          // relative difference from a verified ID in the same block.
          minute=lo+relative
        }
        if (minute!=null) estimate=pad(Math.floor(minute/60))+':'+pad(minute%60)
      }
      info.clockChanged=(info.estimate || null)!==estimate
      info.estimate=estimate
    }
  }

  function boundTime(info) {
    // Prefer the host's scoped resolver. The visible message root can
    // also have its own render props, keyed by the same exact message ID.
    const api=window.ForgeQQThemeMessages
    if (api?.getMessageTime) return api.getMessageTime(info.el,{recordsOnly:true}) || componentTime(info)
    const {el,box,wrapper,payload,name}=info
    let result, ambiguous=false
    function inspectValue(record) {
      if (!record || typeof record!=='object') return
      const rawID=record.msgId ?? record.messageId
      const id=rawID!=null ? String(rawID) : ''
      if (info.id && id && id!=='0' && id!==info.id) return
      const value=record.msgTime ?? record.messageTime ?? record.sentAt ?? record.sendTime
      if (typeof value!=='string' && typeof value!=='number' && typeof value!=='bigint') return
      const t=readTime(String(value))
      if (!t) return
      if (result && result.label!==t.label) ambiguous=true
      else if (!result || t.day) result=t
    }
    function inspectNode(node) {
      if (!node) return
      try {
        const props=viewProps(node) || node.__vueParentComponent?.props
        if (props) {
          inspectValue(props)
          inspectValue(props.msgRecord)
          inspectValue(props.messageRecord)
          inspectValue(props.message)
          inspectValue(props.msg)
          if (node===el) inspectValue(props.item)
        }
        inspectValue(node.msgRecord)
        inspectValue(node.messageRecord)
      } catch { /* This renderer has no accessible row metadata. */ }
    }
    for (let node=payload || wrapper; node; node=node.parentElement) {
      inspectNode(node)
      if (node===el) break
    }
    if (payload?.firstElementChild?.classList.contains('message-content')) inspectNode(payload.firstElementChild)
    inspectNode(name)
    return ambiguous ? null : result || componentTime(info)
  }

  // Check missing rows at visibility and once after the first paint, at
  // idle. Read only records that are still mounted in this conversation.
  function needsReceipt(info) {
    return info.own && info.sendState!=='sent' && info.sendState!=='failed' && !!window.ForgeQQThemeMessages?.getMessageSendState
  }
  function retryClocks(list,state,info) {
    if (!info.current || (info.stamp && !needsReceipt(info))) {
      state.late?.delete(info.el)
      if (state.unseen?.delete(info.el)) state.clockObserver.unobserve(info.el)
      return
    }
    if (info.clockChecked) return
    info.clockChecked=true
    if (typeof IntersectionObserver==='function') {
      if (!state.clockObserver) {
        state.unseen=new Set()
        state.clockObserver=new IntersectionObserver(entries=>{
          for (const {target,isIntersecting} of entries) {
            if (!isIntersecting || !state.unseen.delete(target)) continue
            state.clockObserver.unobserve(target)
            state.waiting.add(target)
            if (typeof requestIdleCallback==='function') {
              if (!state.late) state.late=new Map()
              state.late.set(target,state.cache.get(target)?.id)
            }
          }
          flushClocks(list,state)
        })
      }
      state.unseen.add(info.el)
      state.clockObserver.observe(info.el)
    } else {
      state.waiting.add(info.el)
      flushClocks(list,state)
    }
  }
  function flushClocks(list,state) {
    if (state.clockFrame || !state.waiting.size) return
    state.clockFrame=true
    requestAnimationFrame(()=>{
      state.clockFrame=false
      const dirty=new Set()
      if (list.isConnected) for (const el of state.waiting) {
        const row=state.cache.get(el)
        if (!row?.current || !list.contains(el)) continue
        const ack=needsReceipt(row) && receiptFor(el)
        if ((ack && ack!==row.sendState) || (!row.stamp && boundTime(row))) dirty.add(el)
      }
      state.waiting.clear()
      if (dirty.size) group(list,dirty)
      if (state.late?.size && state.lateTask==null) {
        state.lateTask=requestIdleCallback(()=>{
          state.lateTask=null
          if (list.isConnected) for (const [el,id] of state.late) {
            const row=state.cache.get(el)
            if (row?.current && row.id===id && (!row.stamp || needsReceipt(row)) && list.contains(el)) state.waiting.add(el)
          }
          state.late.clear()
          flushClocks(list,state)
        },{timeout:600})
      }
    })
  }


  function clock(info,previous,state,times) {
    const {el:row,box,name,wrapper,payload,divider}=info
    let stamp,extra
    // Ancestors of the payload may carry the time even if QQ renders no
    // dedicated time element. Do not walk above the current message row.
    for (let node=payload || wrapper;node;node=node.parentElement) {
      if (!info.id) {
        const id=node.getAttribute('data-msg-id') || node.getAttribute('data-message-id') || node.getAttribute('data-msgid')
        if (id && id!=='0') info.id=id
      }
      if (!stamp) stamp=fieldTime(node) || exactLabel(node)
      if (node===row) break
    }
    info.id=row.getAttribute('data-msg-id') || row.getAttribute('data-message-id') ||
      row.getAttribute('data-msgid') || info.id || row.id.match(/^(?:ml-item-|msg-)?(\d+)$/)?.[1]
    if (info.id==='0') info.id=null
    const candidate=node=>{
      if (node.closest(INSIDE_QUOTE+', '+SEPARATOR)) return false
      if (node.closest('.msg-content-container') && !node.matches('[data-fq-part="message-time"]')) return false
      if (name?.contains(node) && node.matches('.nickname,.user-name__text,.group-member-label,.group-title,.user-title')) return false
      const isTime=node.matches(TIME+',.time,.user-name__time,.message__time-info')
      const value=isTime ? timeOf(node) || timeOf(node.querySelector('time,[datetime],[title]')) : fieldTime(node)
      if (!value) return false
      if (isTime) info.clockNode=node
      extra=value
      return true
    }
    for (const node of times) if (candidate(node)) break
    if (!extra && name) {
      for (const child of name.children) {
        if (child.firstElementChild || child.matches('.nickname,.text-ellipsis,.user-name__text,.group-member-label,.user-title,.group-title,[data-fq-part="group-title"]')) continue
        const text=child.textContent.trim()
        if (/^(?:\d{4}[-/])?\d\d?[-/]\d\d?\s+\d\d?[:：]\d\d[:：]\d\d$/.test(text)) {
          extra=readTime(text)
          if (extra) {info.clockNode=child;break}
        }
      }
    }
    if (previous?.clockNode && previous.clockNode!==info.clockNode) mark(previous.clockNode,'data-tqq-native-clock',null)
    // A row-bound record is an independent time even on the second or
    // third bubble in one run. It takes precedence over segment-only UI.
    const bound=!stamp && !extra ? boundTime(info) : null
    const known=stamp || extra || bound
    if (divider?.matches(SEPARATOR))
      info.segment=timeOf(divider) || timeOf(divider.querySelector('.babble,time,[title]'))
    // A newly revealed header is display metadata. Do not break a sender
    // run because its text changed from "yesterday" to a calendar date.
    const same=previous && (info.id ? previous.id===info.id : !previous.id && previous.payload===payload)
    const transient=info.clockNode && (name?.contains(info.clockNode) || info.clockNode.classList.contains('only-time'))
    info.groupClock=stamp || bound || info.segment || (!transient && extra) || undefined
    if (same && !stamp && !bound && !info.segment && (transient || (!extra && previous.clockNode))) {
      info.groupClock=previous.groupClock
    }
    if (known) {
      // Retain transient component times and labels, scoped by conversation
      // and stable message ID. Removal of raw time metadata remains observable.
      if (info.id && (info.clockNode || bound) && !stamp) {
        if (state.room) {
          state.times.set(info.id,known)
          if (state.times.size>512) state.times.delete(state.times.keys().next().value)
        } else info.headerTime=known
      }
      return known
    }
    if (info.id) {
      const remembered=state.room ? state.times.get(info.id) : same && previous.headerTime
      if (remembered) return (info.headerTime=remembered)
    }
    return info.segment
  }

  function chatKind(type) {
    const value=String(type ?? '').trim().toLowerCase()
    if (['1','dm','pm','c2c','friend','single','direct','private','direct-message','privatechat'].includes(value)) return 'dm'
    if (['2','group','groupchat'].includes(value)) return 'group'
    return ''
  }
  function elementKind(node) {
    if (!node) return ''
    const d=node.dataset
    const kind=chatKind(d.fqChatType || d.chatType || d.fqConversationType || d.peerType)
    if (kind) return kind
    if (d.groupId || d.fqGroupKey || node.classList.contains('recent-contact-item--group')) return 'group'
    if (node.matches('.chat-msg-area--private,.chat-msg-area--c2c,.recent-contact-item--private,.recent-contact-item--friend')) return 'dm'
    try {
      const p=node.$props || node.__vueParentComponent?.props || node.__vueParentComponent?.proxy?.$props || node.__vnode?.props
      return chatKind(p?.chatType ?? p?.peer?.chatType ?? p?.recentContact?.chatType ?? p?.contact?.chatType ?? p?.item?.chatType)
    } catch { return '' }
  }
  function idOf(record) {
    const id = record.msgId ?? record.messageId;
    if (id == null) return '';
    if (typeof id !== 'string' && typeof id !== 'bigint' && !Number.isSafeInteger(id)) return null;
    return id && id !== '0' ? String(id) : '';
  }
  function matchesRoom(record, room) {
    return !(room.fqGroupKey && record.groupKey && room.fqGroupKey !== String(record.groupKey)) &&
      !(room.peerUid && record.peerUid && room.peerUid !== String(record.peerUid)) &&
      !(room.groupId && record.groupId && room.groupId !== String(record.groupId)) &&
      !(room.chatId && record.chatId && room.chatId !== String(record.chatId));
  }
  function recordSendState(record) {
    const value=String(record.sendStatus ?? record.sendState ?? '').toLowerCase();
    if (['failed','error','0'].includes(value)) return 'failed';
    if (['sending','pending','uploading','1'].includes(value)) return 'sending';
    if (value==='sent' || value==='success') return 'sent';
    if (value==='2' && (record.msgSeq==null || /^[1-9]\d*$/.test(String(record.msgSeq)))) return 'sent';
    return null;
  }
  // Production Vue may keep the message record on the owning component
  // without placing any debug fields on the HTML element. Index the current
  // list once per batch and ignore components inside the message payload.
  const mountedLists=new WeakMap()
  function mountedOwners(list,row) {
    let index=mountedLists.get(list)
    const live=pair=>!pair.vm.isUnmounted && pair.vm.vnode?.el===pair.host && row.contains(pair.host)
    const cached=index?.rows.get(row)
    if (index?.building || cached?.every(live)) return cached?.filter(live) || []
    let root=list
    while (root && !root._vnode) root=root.parentElement
    if (!root) return []
    index={building:true,rows:new WeakMap()}
    mountedLists.set(list,index)
    queueMicrotask(()=>{index.building=false})
    const pending=[root._vnode],seen=new Set()
    while (pending.length) {
      const v=pending.pop()
      if (!v || typeof v!=='object' || seen.has(v)) continue
      seen.add(v)
      const el=v.el
      if (el?.nodeType===1) {
        if (!el.contains(list) && !list.contains(el)) continue
        if (el.matches('.message-content__wrapper,.msg-content-container,.message-content,.reply-element,.forward-msg,.message-tips,.user-name,.avatar-span')) continue
      }
      const vm=v.component
      if (vm && !vm.isUnmounted) {
        const host=vm.vnode?.el
        if (host?.nodeType===1 && list.contains(host) && host.matches('.ml-item,.message,.message-native,.message-container')) {
          const owner=host.closest('.ml-item')
          if (owner && owner.closest('.ml-list')===list && !host.closest('.message-content__wrapper,.reply-element,.forward-msg')) {
            let pairs=index.rows.get(owner)
            if (!pairs) index.rows.set(owner,pairs=[])
            pairs.push({vm,host})
          }
        }
        pending.push(vm.subTree)
      }
      const {children,dynamicChildren}=v
      if (Array.isArray(children)) for (const node of children) pending.push(node)
      if (Array.isArray(dynamicChildren)) for (const node of dynamicChildren) pending.push(node)
      if (v.suspense?.activeBranch) pending.push(v.suspense.activeBranch)
    }
    return index.rows.get(row) || []
  }
  function mountedMessageInfo(row) {
    if (!row?.isConnected || row.ownerDocument!==document || !row.classList?.contains('ml-item')) return null
    const list=row.closest('.ml-list')
    if (!list || !list.closest('.chat-msg-area')) return null
    const expected=(row.dataset.msgId || row.dataset.messageId || row.dataset.msgid || row.id).replace(/^(?:ml-item-|msg-)(?=\d+$)/,'')
    const room=list.closest('[data-fq-group-key],[data-peer-uid],[data-group-id],[data-chat-id]')?.dataset || list.dataset
    let id,chatType,sendState
    try {
      for (const {vm} of mountedOwners(list,row)) {
        const props=vm.props
        const item=props?.msgRecord ?? props?.messageRecord ?? props?.item?.msgRecord ?? props?.item?.data
        if (!item) continue
        const key=idOf(item)
        if (!key || (expected && expected!==key) || !matchesRoom(item,room) || !matchesRoom(props,room)) continue
        if (id && key!==id) return null
        id=key
        const type=String(item.chatType ?? props.chatType ?? '').toLowerCase()
        if (type) {
          if (chatType && chatType!==type) return null
          chatType=type
        }
        const flag=recordSendState(item)
        if (flag==='failed' || (flag==='sending' && sendState!=='failed') || !sendState) sendState=flag
      }
    } catch { return null }
    return id ? {chatType,sendState} : null
  }

  // The title may contain device indicators that are absent from the
  // selected conversation name. Only strip these when comparing a DM.
  function selectedKind(row) {
    let result=elementKind(row)
    if (result) return result
    const take=value=>{
      const kind=chatKind(value)
      if (kind) result=result && result!==kind ? 'conflict' : kind
    }
    try {
      boundRecent(row,(item,owner,cover)=>take(item.chatType || item.peer?.chatType || owner.chatType || cover))
      for (const {vm,cover} of sidebarOwners(row)) {
        if (cover && vm.props?.uid) take(vm.props.type)
        else take(vm.props?.chatType)
      }
    } catch { return '' }
    return result==='conflict' ? '' : result
  }
  const peerStatusSelector='[aria-label^="在线状态"],[data-fq-part="chat-status"],[data-status-desc],[data-status-text],[class*="status" i],.chat-header__contact-state,.online-state,.state'
  const statusGlyph=/^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u
  // The signal is the title's status slot, not a list of QQ status names.
  // A name that already includes the glyph must remain intact.
  function peerTitle(label,expected) {
    const full=titleKey(titleText(label)),selected=titleKey(expected)
    const exact=selected && comparableTitle(full)===comparableTitle(selected)
    const title=label.parentElement?.matches('.panel-header__title,.chat-header__title') && label.parentElement
    const candidate=el=>el && !el.hasAttribute('data-tqq-peer-icon') &&
      (el.matches(peerStatusSelector) || statusGlyph.test(titleKey(titleText(el))) ||
        el.matches('img[title],img[alt],svg[aria-label],[role="img"][aria-label]'))
    let status=label.querySelector(peerStatusSelector)
    // The native status button is a sibling after a hidden placeholder.
    // Stay inside this title so an action button can never become a subtitle.
    if (!status && title) {
      status=title.querySelector(':scope > [aria-label^="在线状态"]')
      if (!status && candidate(label.nextElementSibling)) status=label.nextElementSibling
    }
    const last=label.lastElementChild
    if (!status && candidate(last) && (!exact || !titleKey(titleText(last)))) status=last
    if (!status && selected && !exact && last?.matches('span,div') && !last.hasAttribute('data-tqq-peer-icon')) {
      const tail=titleKey(titleText(last))
      if (tail && full.endsWith(tail) && titleKey(full.slice(0,-tail.length))===selected) status=last
    }
    if (status) {
      const token=titleKey(titleText(status))
      const hidden=el=>el.hidden || el.getAttribute('aria-hidden')==='true' || el.style.display==='none'
      const disabled=hidden(status)
      if (label.contains(status)) {
        const item=branch(label,status)
        if (titleKey(titleText(item))===token) status=item
      }
      const next=status.nextElementSibling
      const detail=next?.matches('[data-fq-part="status-text"],[class*="status-text"],[class*="status-desc"],[class*="status__text"],[class*="status__desc"]') ? next : null
      let name=full
      if (label.contains(status)) {
        for (const el of [detail,status]) {
          const suffix=titleKey(titleText(el))
          if (suffix && name.endsWith(suffix)) name=name.slice(0,-suffix.length).trim()
        }
      }
      if (!name || disabled || hidden(status)) return {name:name || full}
      return {name,status,box:status.parentElement,detail:detail && !hidden(detail) && detail.textContent.trim() ? detail : null}
    }
    // Split a text-only title only when the selected row confirms the prefix.
    if (!exact && selected && full.startsWith(selected)) {
      const note=full.slice(selected.length).trim()
      if (statusGlyph.test(note)) return {name:selected,box:label,note}
    }
    return {name:full}
  }
  function dmTitleMatches(label,current) {
    if (!label || !current) return false
    const match=text=>comparableTitle(titleKey(text))===comparableTitle(current)
    if (match(label.textContent) || match(peerTitle(label,current).name)) return true
    const primary=label.querySelector('.text-ellipsis,.nickname,.contact-name')
    return !!primary && match(primary.textContent)
  }
  function renderedKind(row) {
    const api=window.ForgeQQThemeMessages
    return chatKind(api?.getMessageChatType ? api.getMessageChatType(row) : mountedMessageInfo(row)?.chatType)
  }
  function receiptFor(row) {
    const api=window.ForgeQQThemeMessages
    const status=api?.getMessageSendState?.(row)
    if (status || api?.getMessageChatType) return status
    return mountedMessageInfo(row)?.sendState
  }

  function privateChat(list, rows) {
    const area=list.closest(AREA)
    // The viewing window is read-only. Keep the original senders visible,
    // even when a forwarded message carries private-conversation metadata.
    if (area?.hasAttribute('data-tqq-record-area')) return false
    const owner=list.closest(TYPE) || rows.find(info=>info.typeHint)?.el
    const explicit=elementKind(owner) || elementKind(list) || elementKind(area)
    if (explicit) return explicit==='dm'
    const panel=panelOf(list),view=panel && sessionViews.get(panel)
    const label=panel && currentLabel(panel,list)
    const heading=groupTitle(label)
    const selectedRow=view?.active
    const matches=selectedRow?.row.isConnected && dmTitleMatches(label,selectedRow.title)
    if (selectedRow?.kind && (matches || comparableTitle(selectedRow.title)===comparableTitle(heading.name)))
      return selectedRow.kind==='dm'
    if (heading.count || (heading.amount && heading.name && !matches)) return false
    for (const info of rows) {
      if (!info.current) continue
      const bound=renderedKind(info.el)
      if (bound) return bound==='dm'
      const message=info.el.getElementsByClassName('message')[0]
      try {
        const props=message?.$props || message?.__vueParentComponent?.props || message?.__vnode?.props
        const record=props?.msgRecord || props?.messageRecord || message?.msgRecord
        const kind=chatKind(record?.chatType)
        const id=record?.msgId ?? record?.messageId
        if (kind && (!id || !info.id || String(id)===info.id)) return kind==='dm'
      } catch { /* The next rendered message may carry the type. */ }
      break
    }
    if (rows.some(info=>info.current?.label?.badge || info.current?.label?.title)) return false
    const pane=list.closest('.aio,.message-panel') || panel
    const sidebar=pane?.querySelector('.group-panel,.group-info,.group-member-list,.group-announcement,.chat-header__group-member-count')
    if (sidebar && !sidebar.closest('[hidden],[aria-hidden="true"],[style*="display: none"],[style*="display:none"]')) return false
    if (matches && !selectedRow.name) return true
    if (rows.some(info=>info.current && !info.current.own && info.current.sender.nick)) return false
    return rows.some(info=>info.current && !info.current.own)
  }

  // Header and selection can change after the virtual list is already mounted.
  function syncChatKind(chat) {
    const state=chat && lists.get(chat)
    if (state?.rows) mark(chat,'data-tqq-private',privateChat(chat,state.rows) ? '' : null)
  }

  // QQ can present one day as "昨天", "12-15" and a full timestamp.
  // A date-only marker must never invent a time for a message.
  function calendarDay(stamp) {
    const relative=['今天','昨天','前天'].indexOf(stamp.day)
    let d
    if (relative!==-1) {
      d=new Date()
      d.setDate(d.getDate()-relative)
    } else if (stamp.timestampMs!=null) {
      d=new Date(stamp.timestampMs)
    } else {
      const m=stamp.day.match(/^(?:(\d{4})[-/年])?(\d{1,2})[-/月](\d{1,2})日?$/)
      if (!m) return null
      const year=m[1] ? Number(m[1]) : null
      return {year,month:Number(m[2]),day:Number(m[3])}
    }
    return {year:d.getFullYear(),month:d.getMonth()+1,day:d.getDate()}
  }
  function sameDay(a,b) {
    return a && b && a.month===b.month && a.day===b.day && (!a.year || !b.year || a.year===b.year)
  }
  function dateTitle(day,now=new Date()) {
    const year=now.getFullYear()
    if (day.year===year && day.month===now.getMonth()+1 && day.day===now.getDate()) return '今天'
    return (day.year && day.year!==year ? day.year+'年' : '')+day.month+'月'+day.day+'日'
  }
  function readDivider(node,segment) {
    if (!node?.matches(SEPARATOR)) return null
    const label=node.textContent.trim()
    const clock=readTime(label)
    const day=calendarDay(segment?.day ? segment : clock?.day ? clock : {day:label})
    return {node, day, minute:timeOnly(node) ? clock?.label : null}
  }
  // Only the first mounted separator for the day needs a pill. Recompute
  // this choice on prepend/removal without re-reading cached message DOM.
  function paintDivider(marker,stamp,lastDay,dates) {
    if (!marker) return lastDay
    const {node,minute}=marker
    const redundant=minute && minute===stamp?.label
    let day=visibleDivider(node) && (marker.day || (redundant && stamp.day && calendarDay(stamp)))
    if (day && !day.year && stamp?.day) {
      const dated=calendarDay(stamp)
      if (dated?.year && sameDay(day,dated)) day=dated
    }
    const repeat=!!sameDay(day,lastDay)
    const label=day && !repeat ? dateTitle(day) : null
    if (label) dates.push({node,day})
    const inline=!!(!day && redundant)
    if (marker.repeat!==repeat || marker.label!==label || marker.inline!==inline) {
      mark(node,'data-tqq-day',label)
      mark(node,'data-tqq-day-repeat',repeat ? '' : null)
      mark(node,'data-tqq-inline',inline ? '' : null)
      marker.repeat=repeat
      marker.label=label
      marker.inline=inline
    }
    return day || lastDay
  }
  // A time-only label is not a date boundary. Keep real calendar, system
  // and unread boundaries even if the same person posts a forwarded card.
  function timeOnly(node) {
    return node?.matches(SEPARATOR) && /^\d{1,2}[:：]\d{2}(?:[:：]\d{2})?$/.test(node.textContent.trim())
  }
  function consecutive(a, b) {
    if (!a || !b || a.hostRun || b.hostRun || a.own !== b.own) return false
    if (a.clock && b.clock) {
      if (a.clock.day && b.clock.day && a.clock.day!==b.clock.day) {
        const x=calendarDay(a.clock),y=calendarDay(b.clock)
        if (!sameDay(x,y)) return false
      }
      // A minute-only divider has no second component. It cannot prove
      // reversed ordering within that minute.
      const gap=b.clock.time-a.clock.time
      if (gap<0 && a.clock.label!==b.clock.label && !(a.clock.day && b.clock.day)) return false
    }
    if (a.own) return true
    const x = a.sender, y = b.sender
    if (x.key || y.key) return x.key === y.key && x.key !== '0'
    const name = x.nick || x.alt
    if (!name || name !== (y.nick || y.alt)) return false
    // Compare the displayed avatar, never a quoted user's picture or text.
    if (x.src || y.src) return x.src === y.src && x.src !== 'none'
    return !!x.nick && !!y.nick && !!x.alt && x.alt === y.alt && !/^(?:头像|用户头像|avatar)$/i.test(x.alt)
  }

  function visibleDivider(el) {
    // A DOM boundary does not need a synchronous layout of the transcript.
    return !el.hidden && el.getAttribute('aria-hidden')!=='true' && el.style.display!=='none' && el.style.visibility!=='hidden'
  }

  // A published QQ state is evidence. Core 0.3's elapsed-time fallback,
  // message text, an image load and the disappearance of a spinner are not.
  const sendProgress = '.msg-send-loading,.send-loading,.message-sending,.message-status--sending,.message-container__sending,.send-progress,.q-loading,.q-spinner,.loading-icon,.loading-spinner,.loading,.sending,.uploading,[class*="send-loading"],[class*="status__loading"],[class*="--sending"],[aria-label="发送中"],[title="发送中"],[role="progressbar"],[data-fq-part="send-progress"]'
  const sendFailure = '.message-container--failed,.msg-send-fail,.send-fail,.message-status--failed,.msg-status--failed,.message-send-failed,.send-error,.send-retry,.resend,[title="重发"],[aria-label="重发"],[title="重新发送"],[aria-label="重新发送"],[title="发送失败"],[aria-label="发送失败"]'
  const sendSuccess = '.message-container--sent,.message-status--sent,.msg-status--sent,.msg-send-success,.send-success,[title="已发送"],[aria-label="已发送"],[title="发送成功"],[aria-label="发送成功"]'
  const sendMeta = '[data-send-state],[data-send-status],[data-message-send-state],[data-fq-send-source]'
  const ignoreStatus = '.user-name,.avatar-native,.avatar-span,.msg-content-container,.message-content,.reply-element,.reply-message__inner,.message-tips,.file-element,.normal-file,.pic-element,[data-fq-part="quote"],[data-fq-part="card"],[data-fq-part="content"]'
  const statusSignals = [sendProgress,sendFailure,sendSuccess,sendMeta].join(',')
  function delivery(row,box) {
    const slot=box?.querySelector(':scope > .message-content__wrapper > [data-fq-part="send-status"]')
    const spinners=[]
    let state=null, failed=false, sending=false, sent=false
    const outgoing=slot && row.dataset.fqDirection==='out' && box.dataset.fqDirection!=='in' &&
      !box.classList.contains('message-container--others') && slot.dataset.fqSendState!=='received'
    if (outgoing) {
      for (const node of [row,...row.querySelectorAll(statusSignals)]) {
        if (node.closest(ROW)!==row || node.closest(ignoreStatus) || node.closest('[hidden]') ||
            node.style.display==='none' || node.style.visibility==='hidden') continue
        // Native status widgets are siblings of the payload. Do not inspect
        // titles on the message, filename, sender or a quoted message.
        const meta=node.dataset
        const evidence=[meta.sendState,meta.sendStatus,meta.messageSendState]
        if (node===row || node===box || node===slot || node.contains(box)) {
          if (meta.sendStatus==='2' && (!meta.msgSeq || /^[1-9]\d*$/.test(meta.msgSeq))) sent=true
          if (meta.sendStatus==='1') sending=true
          if (meta.sendStatus==='0') failed=true
        }
        if (meta.fqSendSource==='native' || meta.fqSendSource==='ack') evidence.push(meta.fqSendState)
        for(const token of evidence) {
          if (token==='failed' || token==='error') failed=true
          if (token==='sending' || token==='pending' || token==='uploading') sending=true
          if (token==='sent' || token==='success') sent=true
        }
        if (node===row || node===box || node===slot || node.contains(slot)) {
          if (node.matches('.message-container--sending,.msg-status--sending,.message-status--sending')) sending=true
          if (node.matches('.message-container--sent,.msg-status--sent,.message-status--sent')) sent=true
          if (node.matches('.message-container--failed,.msg-status--failed,.message-status--failed')) failed=true
          continue
        }
        if (getComputedStyle(node).display==='none') continue
        if (node.matches(sendFailure)) failed=true
        if (node.matches(sendSuccess)) sent=true
        if (node.matches(sendProgress)) {
          sending=true
          if (!node.matches('button,[role="button"],a,[tabindex]') &&
              !node.querySelector('button,[role="button"],a,[tabindex]') &&
              !node.contains(box) && !node.closest('button,[role="button"],a')) spinners.push(node)
        }
      }
      const ack=!failed && !sending && receiptFor(row)
      state=failed || ack==='failed' ? 'failed' : sending || ack==='sending' ? 'sending' :
        sent || ack==='sent' ? 'sent' : null
    }
    if (slot) mark(slot,'data-tqq-delivery',state)
    const hide=state==='sending'?spinners:[]
    for (const previous of row.querySelectorAll('[data-tqq-send-spinner]')) {
      if (!hide.includes(previous)) previous.removeAttribute('data-tqq-send-spinner')
    }
    for (const spinner of hide) mark(spinner,'data-tqq-send-spinner','')
    return state
  }


  // A single, uncaptioned media payload can have non-image siblings
  // (loading layer, menu, status). Never treat a reply thumbnail as a photo.
  const photoState = new WeakMap()
  const imageNode = '.pic-element,[data-fq-part="image"]'
  const notPhoto = '.reply-element,.reply-message__inner,.file-element,.normal-file,.ark-msg-content-container,.forward-msg,.rich-ui-app-container,.face-element,video,[data-fq-part="quote"],[data-fq-part="card"],.text-normal:not(:empty),.text-element:not(:empty),[data-fq-part="text"]:not(:empty),[data-fq-part="text-normal"]:not(:empty)'
  function videoOnly(root) {
    if (!root || root.querySelector('.reply-element,.reply-message__inner,.normal-file,.forward-msg,[data-fq-part="quote"]')) return false
    const clips=root.querySelectorAll('.video-element,.short-video-element,.video-thumb,.video-thumb-placeholder,[data-fq-part="video"],video')
    const first=clips[0]
    if (!first && !root.classList.contains('mix-message__container--video')) return false
    for (const clip of clips) if (!first.contains(clip)) return false
    // Duration and poster labels belong to the video. Only a separate image
    // or text run makes this a mixed message.
    for (const part of root.querySelectorAll(imageNode+',.text-element--at,.text-normal:not(:empty),[data-fq-part="text"]:not(:empty)')) {
      if (!first?.contains(part)) return false
    }
    return true
  }
  function singlePhoto(body) {
    if (!body || !body.querySelector(imageNode) || body.querySelector(notPhoto)) return null
    const pics = [...body.querySelectorAll(imageNode)].filter(e => !e.parentElement.closest(imageNode))
    if (pics.length !== 1) return null
    return pics[0]
  }

  // macOS window captures may include a translucent shadow on all four sides.
  // Only consider large, rectangular, opaque-in-the-middle windows. The
  // decoded image stays unchanged. A tainted canvas simply skips the trim.
  function windowInsets(image) {
    const w = 192, h = Math.round(w * image.naturalHeight / image.naturalWidth)
    if (image.naturalWidth < 420 || h < 44 || h > 250 || image.closest('.pic-element--gif')) return
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    let pixels
    try {
      const ctx = canvas.getContext('2d', {willReadFrequently:true})
      ctx.drawImage(image,0,0,w,h)
      pixels = ctx.getImageData(0,0,w,h).data
    } catch { return }
    finally { canvas.width = canvas.height = 0 }
    const alpha = (x,y) => pixels[4*(w*y+x)+3]
    if (alpha(0,h>>1)>80 || alpha(w-1,h>>1)>80 || alpha(w>>1,0)>80 || alpha(w>>1,h-1)>80) return
    let l=w,r=-1,t=h,b=-1,opaque=0
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      if(alpha(x,y)<222) continue
      l=Math.min(l,x); r=Math.max(r,x); t=Math.min(t,y); b=Math.max(b,y)
      opaque++
    }
    const right=w-r-1,bottom=h-b-1
    if (l<3 || l>16 || Math.abs(l-right)>2 || t<1 || bottom<2 ||
        t+bottom>h*.235 || t+bottom<4 || opaque < (r-l+1)*(b-t+1)*.975) return
    return [t/h,right/w,bottom/h,l/w]
  }

  // A batch of history can contain dozens of decoded images. Do not force
  // geometry and canvas readback in the mutation observer or for small icons.
  const photoQueue = new Map()
  let trimPending = false
  function scheduleTrims() {
    if (trimPending || !photoQueue.size) return
    trimPending = true
    if (typeof requestIdleCallback==='function') requestIdleCallback(trimNext)
    else requestAnimationFrame(()=>trimNext())
  }
  function trimNext() {
    trimPending=false
    for (const [box,job] of photoQueue) {
      photoQueue.delete(box)
      const {img,src}=job
      if (!box.isConnected || !box.contains(img) || photoState.get(box)!==job || (img.getAttribute('src') || img.currentSrc)!==src) continue
      if (!img.clientWidth) { photoState.delete(box); continue }
      const trim=windowInsets(img)
      if (trim) {
        job.trim=trim
        const width=img.clientWidth, height=img.clientHeight
        const values=trim.map((d,i)=> -Math.round(d*(i%2?width:height))+'px')
        box.style.setProperty('--tqq-trim',values.join(' '))
        box.style.setProperty('--tqq-trim-x',Math.round((trim[1]+trim[3])*width)+'px')
      }
      break
    }
    scheduleTrims()
  }

  // QQ also sends small stickers as ordinary pictures. Use rendered CSS
  // pixels, never the dimensions of the original file or a Retina canvas.
  const mediaTargets=new WeakMap()
  const compactMedia=(w,h)=>w>0 && h>0 && Math.max(w,h)<=128
  const mediaSizes=typeof ResizeObserver==='function' ? new ResizeObserver(entries=>{
    for (const {target,contentRect} of entries) {
      const box=target.closest(boxSelector)
      const entry=box && mediaTargets.get(box)
      if (entry?.target!==target || !contentRect.width || !contentRect.height) continue
      entry.compact=compactMedia(contentRect.width,contentRect.height)
      mark(box,'data-tqq-emoji',entry.compact?entry.kind:null)
    }
  }) : null
  function fitPhoto(box, pic, payload, video) {
    if (!box) return
    const face = '.market-face-element,.face-element,.market-face,.face-element--big,.face-element--large,.big-face-element,.big-emoji,[data-fq-part="sticker"]'
    const plain=!pic && !video && payload &&
      !payload.querySelector('.text-element--at,.reply-element,.reply-message__inner,.normal-file,.file-element,.pic-element,[data-fq-part="quote"],[data-fq-part="card"]')
    const text=plain ? payload.textContent.trim() : ''
    const glyph=plain && text.length<=128 && emojiOnly.test(text)
    const faces=plain ? payload.getElementsByClassName('face-element').length : 0
    const sticker=plain && (glyph || (
      (payload.matches('.mix-message__container--market-face,.mix-message__container--lottie-face,.mix-message__container--face') || payload.querySelector(face)) &&
      ![...payload.querySelectorAll('.text-normal,.text-element')].some(node=>!node.closest(face) && node.textContent.trim())))
    const small=sticker && !payload.matches('.mix-message__container--market-face,.mix-message__container--lottie-face') &&
      !payload.querySelector('.market-face-element,.market-face,.face-element--big,.face-element--large,.big-face-element,.big-emoji') &&
      (glyph || faces || payload.classList.contains('mix-message__container--face'))
    const sequence=small && (faces>1 || glyph && !soloEmoji.test(text))
    // An inline .pic-element span has no ResizeObserver content box.
    // Observe the actual bitmap, including canvas-backed animated stickers.
    const media=pic ? (pic.matches('img,canvas') ? pic : pic.querySelector('img,canvas') || pic) :
      sticker && !small ? payload.querySelector('img,canvas') || payload.querySelector(face) : null
    const img=pic && media.tagName==='IMG' ? media : null
    const src=img?.getAttribute('src') || img?.currentSrc
    const gif=pic && (pic.matches('.pic-element--gif,[data-type="gif"]') ||
      /(?:^data:image\/gif[;,]|\.gif(?:[?#]|$))/i.test(src) || img?.alt?.toLowerCase()==='gif')
    let entry=mediaTargets.get(box)
    if (entry && entry.target!==media) {
      mediaSizes?.unobserve?.(entry.target)
      mediaTargets.delete(box)
      entry=null
    }
    if (media) {
      if (!entry) {
        entry={target:media,compact:compactMedia(+media.getAttribute('width'),+media.getAttribute('height'))}
        mediaTargets.set(box,entry)
        mediaSizes?.observe(media)
      }
      entry.kind=gif?'gif':'compact'
    }
    mark(box,'data-tqq-emoji',sequence?'sequence':small?'':entry?.compact?entry.kind:null)
    mark(box,'data-tqq-video',video?'':null)
    mark(box,'data-tqq-photo',pic || video?'single':sticker?'sticker':null)
    const last=photoState.get(box)
    if (last && last.src===src && last.img===img) return
    if (last) {
      photoState.delete(box)
      photoQueue.delete(box)
      if (last.trim) {
        box.style.removeProperty('--tqq-trim')
        box.style.removeProperty('--tqq-trim-x')
      }
    }
    if (!img || gif || !img.complete || img.naturalWidth<420) return
    const job={img,src}
    photoState.set(box,job)
    photoQueue.set(box,job)
    scheduleTrims()
  }

  // Retain descriptions only for mounted elements. QQ recycles rows, so
  // invalidate changed rows and rebuild the order on structural edits.
  const lists = new WeakMap()
  const boxSelector = '.message-container,[data-fq-region="message-container"]'
  function nameTint(person) {
    const id = person?.key || person?.nick
    if (!id) return null
    let hash = 0
    for (const ch of id) hash = (hash * 31 + ch.codePointAt(0)) >>> 0
    return String(hash % 7)
  }

  // Quote authors get a separate accent and cannot determine message metadata.
  function inspectReply(info,title) {
    const payload=info.payload
    if (title) {
      const nick=clean((title.querySelector('.nickname,.text-ellipsis,span') || title).textContent).replace(/[↑↖]\s*$/,'')
      info.tint=nameTint({key:title.dataset.fqSenderKey,nick})
      info.reply='block'
      if (!info.own && (info.stamp || info.minute!=null) && !info.tips?.querySelector('.reaction-item,.reaction-item-bg')) {
        const body=payload.getElementsByClassName('message-content')[0]
        let tail=body?.lastElementChild
        if (tail?.classList.contains('reply-message__inner')) tail=tail.lastElementChild
        if (tail?.matches('.text-normal,.text-element,.text-element--at,[data-fq-part="text"]') && !tail.contains(title)) {
          info.tail=tail.lastElementChild?.classList.contains('text-normal') ? tail.lastElementChild : tail
          info.reply='inline'
        }
      }
    }
  }

  // Resolve the nested bubble selector once per changed row. Keep the CSS
  // structural fallback for pre-script paint and unsupported message types.
  function textBubble(box,wrapper,payload) {
    return payload && payload.parentElement===wrapper && wrapper.classList.contains('message-content__wrapper') &&
      payload.querySelector('.text-normal:not(:empty),.text-element:not(:empty),.reply-element,.pic-element ~ .pic-element') &&
      !box.querySelector('.normal-file, .forward-msg, .ark-msg-content-container, .mix-message__container--market-face, .rich-ui-app-container, .file-element, [data-fq-part="card"]')
  }

  // QQ can split plain text into several runs or attach a +1 button.
  // Neither changes the text measure. Reserve time only on the last run.
  function inlineTextTail(info) {
    const {payload,wrapper,tips,repeat,reply}=info
    if (!payload || reply || info.sticker || info.video || info.file ||
        payload.parentElement!==wrapper || !wrapper.classList.contains('message-content__wrapper') ||
        tips?.querySelector('.reaction-item,.reaction-item-bg,.more-reaction-item')) return
    let body,tail
    for (let child=payload.firstElementChild;child;child=child.nextElementSibling) {
      if (child===repeat) continue
      if (child.classList.contains('personalization-bubble') &&
          !child.querySelector('.text-normal,.text-element,.message-content,.pic-element,[data-fq-part="content"],button,[role="button"]')) continue
      if (body || !child.classList.contains('message-content')) return
      body=child
    }
    const interactive='a,.text-link,.text-element--at,[role="button"]'
    for (let part=body?.firstElementChild;part;part=part.nextElementSibling) {
      if (part===repeat) continue
      if (part.matches(interactive)) return
      const text=part.classList.contains('text-element') && !part.classList.contains('text-normal') &&
        part.childElementCount===1 ? part.firstElementChild : part
      if (!text.classList.contains('text-normal') || text.childElementCount || text.firstChild?.nodeType!==3 ||
          text.matches(interactive)) return
      if (tail) mark(tail,'data-tqq-reserve-clock',null)
      tail=text
    }
    return tail
  }

  function inspect(el, state, previous) {
    if (!el.classList.contains('ml-item') && el.dataset.fqRegion!=='message-item')
      return {el,break:!timeOnly(el) && visibleDivider(el),
        segment:el.matches(SEPARATOR) ? timeOf(el) || timeOf(el.querySelector('.babble,time,[title]')) : null}
    const box = el.getElementsByClassName('message-container')[0] || el.querySelector(boxSelector)
    let wrapper, avatar, name, payload, tips
    for (let node=box?.firstElementChild;node;node=node.nextElementSibling) {
      const c=node.classList,p=node.getAttribute('data-fq-part')
      if (c.contains('message-content__wrapper') || p==='content-wrapper') wrapper=node
      else if (c.contains('user-name') || c.contains('message-container__sender-name') || p==='sender-name') name=node
      else if (c.contains('message-tips') || p==='message-actions') tips=node
      else if (c.contains('avatar-span') || c.contains('avatar-native') || c.contains('message-container__avatar') || p==='avatar') avatar=node
    }
    const {divider,notice,times,quote,media,sticker,video,voice,repeat,plain,app,file}=rowHints(el)
    if (previous?.repeat && previous.repeat!==repeat) mark(previous.repeat,'data-tqq-repeat',null)
    if (repeat && box?.contains(repeat)) mark(repeat,'data-tqq-repeat','')
    if (!wrapper && !notice && divider?.matches(SEPARATOR))
      return {el,break:!timeOnly(divider) && visibleDivider(divider),standalone:divider,
        segment:timeOf(divider) || timeOf(divider.querySelector('.babble,time,[title]'))}
    if (!wrapper || notice || el.matches(NOTICE)) return {el,box,wrapper,divider}
    payload=wrapper.getElementsByClassName('msg-content-container')[0]
    const own = box.classList.contains('message-container--self') || box.classList.contains('message-container--align-right') ||
      payload?.classList.contains('container--self') || Boolean(!box.classList.contains('message-container--others') &&
      !payload?.classList.contains('container--others') && (box.dataset.fqDirection==='out' || el.dataset.fqDirection==='out'))
    const forward=wrapper.firstElementChild?.classList.contains('forward-msg') ||
      (payload && (payload.classList.contains('forward-msg') || payload.firstElementChild?.classList.contains('forward-msg')))
    const clip=video && !forward && !app && !quote && videoOnly(payload || wrapper)
    const incomingFile=!clip && !own && file && wrapper.contains(file) && !file.closest('.reply-element,.reply-message__inner,.forward-msg,[data-fq-part="quote"]')
    const card=(app || incomingFile) && !forward && !quote
    const info={el,box,wrapper,divider,own,payload,name,tips,forward,sticker,repeat,plain,card,video:clip,pic:media && !forward && !card && !clip ? singlePhoto(payload) : null,typeHint:el.hasAttribute('data-fq-chat-type') || el.hasAttribute('data-chat-type') || el.hasAttribute('data-fq-conversation-type')}
    info.voice=voice && !forward && !card && !quote && !clip && wrapper.contains(voice) && !voice.closest(INSIDE_QUOTE)
    info.stamp=clock(info,previous,state,times)
    info.file=!!file
    info.incomingFile=incomingFile
    if (previous && previous.id===info.id && previous.payload===payload) {
      info.clockChecked=previous.clockChecked
    }
    info.minute=candidateMinute(info)
    if (quote) inspectReply(info,quote)
    else if (!card && !forward && !info.pic && !info.voice) info.tail=inlineTextTail(info)
    if (previous?.tail && previous.tail!==info.tail) mark(previous.tail,'data-tqq-reserve-clock',null)
    const sending=own || previous?.own ? delivery(el,box) : null
    info.sendState=sending
    if (el.hidden || el.matches('.lz-duplicate,[aria-hidden="true"]') || sending==='failed') return info
    const person=sender(box,el,{name,avatar,clockNode:info.clockNode})
    info.current={own, sender:person, clock:info.groupClock,
      divider:divider && !timeOnly(divider) && visibleDivider(divider),
      hostRun:el.hasAttribute('data-fq-run'),label:own ? null : labelFor(el,box,person,state.roles,name)}
    return info
  }

  // Telegram macOS 13.3.0: ChatTextSendFlight, ChatInputSendButton and
  // TGUIKit.makeSpringBounceAnimation. Sample the damped unit step at 120 Hz.
  // The settling times come from CASpringAnimation on this Mac.
  function springCurve(mass,stiffness,damping,seconds) {
    // CASpringAnimation(keyPath:) leaves allowsOverdamping off.
    const natural=Math.sqrt(stiffness/mass),decay=Math.min(damping/(2*mass),natural)
    const w=Math.sqrt(natural*natural-decay*decay),n=Math.ceil(seconds*120),samples=[0]
    for (let i=1;i<n;i++) {
      const t=seconds*i/n
      const v=w ? Math.cos(w*t)+decay*Math.sin(w*t)/w : 1+decay*t
      samples.push(+(1-Math.exp(-decay*t)*v).toFixed(6))
    }
    samples.push(1)
    return 'linear('+samples.join(',')+')'
  }
  const flightCurve=springCurve(1,272,33,.6)
  const fieldCurve=springCurve(1,555.027,47.118,.587887)
  const badgeCurve=springCurve(5,900,88,.856038)
  const searchCurve=springCurve(3,1000,500,.5)
  const horizontal={duration:185,easing:'ease-in-out'}
  const vertical={duration:600,delay:70,easing:flightCurve,fill:'backwards'}
  const motionAllowed=()=>!document.hidden && !reduceMotion?.matches && typeof Element.prototype.animate==='function'
  const fx=new Set()
  function motion(node,frames,timing) {
    const a=node.animate(frames,timing)
    fx.add(a)
    a.oncancel=a.onfinish=()=>fx.delete(a)
    return a
  }
  function reveal(node,duration,pseudoElement=null) {
    if (!motionAllowed()) return
    motion(node,{opacity:[0,1]},{duration:200,easing:'ease-out',pseudoElement})
    motion(node,{scale:[.1,1]},{duration,easing:duration===200?'ease-in-out':badgeCurve,pseudoElement})
  }

  // AppMenuController.MenuBubbleSpring.open and animateBubbleAppearance.
  function openAttachmentMenu(menu,button,event) {
    if (!menu || !motionAllowed()) return
    const rect=menu.getBoundingClientRect(),source=button.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x=(event.detail ? event.clientX : source.left+source.width/2)-rect.left
    const y=(event.detail ? event.clientY : source.top+source.height/2)-rect.top
    const origin=x+'px '+y+'px'
    const radius=parseFloat(getComputedStyle(menu).borderRadius)||0
    const pill=Math.max(radius,Math.floor(Math.min(rect.width,rect.height)/2))
    const w=20*Math.sqrt(1-.84*.84)
    const remaining=t=>Math.exp(-16.8*t)*(Math.cos(w*t)+16.8/w*Math.sin(w*t))
    let time=.7
    while (time>0 && Math.abs(remaining(time))<=.002) time-=1/120
    time=Math.min(.7,Math.max(.2,time+1/120))
    const n=Math.ceil(time*120)
    const frames=Array.from({length:n+1},(_,i)=>{
      const p=i===n ? 1 : 1-remaining(i*time/n)
      const alpha=Math.min(1,Math.max(0,p/.35))
      return {transformOrigin:origin,scale:.42+.58*p,opacity:alpha*alpha*(3-2*alpha),
        borderRadius:pill+(radius-pill)*p+'px'}
    })
    return motion(menu,frames,{duration:time*1000})
  }

  // ChatInputSendButton.update only runs the plane on a change into send
  // mode. Animate the painted layers, keeping the original hit area intact.
  function changeSendTool(shell,previous) {
    const next=shell.dataset.tqqEnd
    if (!previous || !next || next===previous || shell.hasAttribute('data-tqq-tray') || !motionAllowed()) return
    const button=shell.querySelector('[data-tqq-tool="'+next+'"]')
    if (!button || button.matches(':disabled,[aria-disabled="true"],.is-disabled,.q-button--disabled')) return
    motion(button,{opacity:[0,1]},{duration:80,easing:'ease-out'})
    if (next!=='send') return
    const spring={duration:587.887,easing:fieldCurve}
    for (const pseudoElement of ['::before','::after']) {
      motion(button,{scale:[.1,1]},{...spring,pseudoElement})
      motion(button,{filter:['blur(6px)','blur(0px)']},{duration:150,easing:'ease-out',pseudoElement})
    }
    if (!shell.matches('[data-editing="true"],.is-editing')) {
      motion(button,{translate:['-22px 18px','0 0']},{...spring,pseudoElement:'::before'})
    }
  }

  // A count edit keeps its chip. Match by the reaction's own identifier or
  // the same mounted button, never by the chat text or its changing count.
  const reactionChip='.reaction-item,.reaction-item-bg:not(.reaction-item *,.more-reaction-item *)'
  const selectedChip='[aria-pressed="true"],.reaction-item--clicked,.reaction-item--selected,.reaction-item-bg--clicked,:has(.reaction-item-bg--clicked,[aria-pressed="true"])'
  function reactionChanges(info,old) {
    if (!info.current || !info.tips?.firstElementChild) return
    const animate=old?.current && old.id===info.id && old.box===info.box && motionAllowed()
    for (const chip of info.tips.querySelectorAll(reactionChip)) {
      const key=chip.dataset.reactionId || chip.dataset.emojiId || chip
      const on=chip.matches(selectedChip)
      info.chips ||= new Map()
      info.chips.set(key,on)
      if (!animate) continue
      const was=old.chips?.get(key)
      if (was==null) reveal(chip,300)
      else if (was!==on) {
        if (on) reveal(chip,300,'::before')
        else motion(chip,{opacity:[1,0],scale:[1,.01]},{duration:200,easing:'ease-out',pseudoElement:'::before'})
      }
    }
    if (info.chips && (!old?.chips || info.tips!==old.tips)) info.tips.style.setProperty('--tqq-press-curve',badgeCurve)
  }

  // Launch is a passive observation, never a send or a receipt. Keep input
  // geometry only. The transient drawing uses QQ's newly rendered message.
  let pendingSend,flight
  const draftOrigins=new WeakMap()
  const editorSelector='.ProseMirror,.ExEditor-qq-msg-editor,[data-fq-part="editor"][contenteditable]'
  const draftDecoration='.exeditor-placeholder-container,.placeholder,.editor-decoration,.ProseMirror-separator,[hidden],[aria-hidden="true"]'
  const draftGlyph=/[^\s\u200b-\u200f\u2060\ufeff]/
  function firstGlyph(root) {
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node=walker.currentNode
      if (!node.length || node.parentElement.closest(draftDecoration)) continue
      const at=node.data.search(draftGlyph)
      if (at<0) continue
      const range=document.createRange()
      range.setStart(node,at)
      range.setEnd(node,at+1)
      const rect=range.getBoundingClientRect()
      if (rect.height) return rect
    }
  }
  function sendRoom(list) {
    const area=list.closest(AREA)
    const active=sessionViews.get(panelOf(list))?.active
    // A new group summary may resolve a previously unknown sender/peer ID.
    // Use the conversation itself, not an ID inferred from the latest row.
    return chatKey(list) || chatKey(area) || chatKey(area?.closest('.aio,.message-panel')) ||
      chatKey(active?.row) || active?.title || ''
  }

  // Local diagnostics contain only fixed stage names, never draft data,
  // contacts, chat identifiers or message bodies.
  let motionPanel,sendStep='等待发送',receiveStep='等待新消息'
  function noteMotion(out,step) {
    if (out) sendStep=step
    else receiveStep=step
    if (motionPanel) motionPanel.textContent='telegraphium 0.4.54 · Ctrl + Option + Shift + F\n发送  '+sendStep+'\n接收  '+receiveStep
  }
  window.addEventListener('keydown',event=>{
    if (event.code!=='KeyF' || !event.ctrlKey || !event.altKey || !event.shiftKey || event.metaKey ||
        event.repeat || !document.querySelector(AREA)) return
    if (motionPanel) {motionPanel.remove();motionPanel=null;return}
    motionPanel=document.createElement('pre')
    motionPanel.id='tqq-motion-check'
    motionPanel.setAttribute('aria-hidden','true')
    motionPanel.style.cssText='position:fixed;inset:70px 16px auto auto;z-index:2147483000;pointer-events:none;padding:12px 16px;border-radius:12px;color:#fff;background:#152434f5;font:12px/1.65 system-ui;white-space:pre-wrap'
    document.body.append(motionPanel)
    noteMotion(true,reduceMotion?.matches?'系统已开启减少动态效果':sendStep)
  },true)

  function atLiveEnd(port,tail,editor) {
    if (!port.clientHeight) return false
    if (port.scrollHeight-port.clientHeight-port.scrollTop<20) return true
    // QQ can keep a trailing virtual spacer below the visible final row.
    if (!tail?.box?.isConnected) return false
    const last=textFlights.get(tail.box)?.rect || tail.box.getBoundingClientRect(),clip=port.getBoundingClientRect()
    const floor=editor?.getBoundingClientRect().top || clip.bottom
    return last.height>0 && last.bottom>clip.top && last.bottom<=Math.min(clip.bottom,floor+20)
  }
  const mediaSelector='img:not(.emoji,.q-emoji,[data-emoji],.ProseMirror-separator),video'
  function visibleMedia(editor) {
    return Array.from(editor.querySelectorAll(mediaSelector)).filter(el=>
      !el.closest(draftDecoration) &&
      el.getClientRects().length && el.offsetWidth>1 && el.offsetHeight>1)
  }
  function sendSource(shell,editor) {
    const column=shell.closest('[data-tqq-conversation],.aio,.message-panel')
    const area=column?.querySelector(AREA),list=area && currentList(area,area.querySelector(LIST))
    const state=lists.get(list)
    if (!editor || !state?.rows) return noteMotion(true,'未找到当前消息列表')
    const port=viewportOf(list,area)
    if (readingHistory(list) || !atLiveEnd(port,state.rows.findLast(r=>r.current),editor))
      return noteMotion(true,'正在阅读历史或未到底部')
    const media=visibleMedia(editor)
    if (media.length>1 || editor.querySelector('.file-element,[data-type="file"]')) return noteMotion(true,'多图或文件')
    const glyph=media.length ? null : firstGlyph(editor)
    if (!glyph && !media.length) return noteMotion(true,'输入区已清空')
    const field=(media[0] || editor).getBoundingClientRect()
    if (!field.width || !field.height) return noteMotion(true,'输入区不可见')
    // ChatInputView's textFieldContainer includes the in-field send slot.
    const end=glyph && (editor.closest('[data-tqq-dock]') || shell).getBoundingClientRect().right
    const known=new Set(),mounted=new WeakMap()
    for (const row of state.rows) {
      if (row.id) known.add(row.id)
      mounted.set(row.el,{id:row.id,box:row.box,own:row.own})
    }
    // Measure QQ's rows, not the animated bubbles inside them. Virtual lists
    // can retire rows at the top without advancing scrollTop by the new height.
    const positions=new Map(),clip=port.getBoundingClientRect()
    for (let i=state.rows.length-1;i>=0;i--) {
      const row=state.rows[i]
      if (!row.current) continue
      const rect=row.el.getBoundingClientRect()
      if (!rect.height) continue
      if (rect.bottom<=clip.top) break
      if (rect.top<clip.bottom) positions.set(row.id || row.el,rect.top)
    }
    return {area,list,editor,room:sendRoom(list),account:state.account,known,mounted,glyph,positions,
      left:field.left,bottom:field.bottom,width:Math.max(field.right,end || 0)-field.left,height:field.height}
  }
  function armSend(source) {
    if (!source) return
    noteMotion(true,'等待本会话新外发气泡')
    source.expires=performance.now()+1000
    pendingSend=source
    AbortSignal.timeout(1000).addEventListener('abort',()=>{
      if (pendingSend!==source) return
      pendingSend=null
      noteMotion(true,source.waiting || '未匹配到新外发气泡')
    },{once:true})
    matchSend(source.list,lists.get(source.list))
  }
  function captureSend(event) {
    const key=event.type==='keydown' || event.type==='keyup'
    if (key && (event.key!=='Enter' || event.isComposing || event.keyCode===229 || event.shiftKey || event.repeat)) return
    if (!key && event.button!==0) return
    const node=event.target.closest?.(key ? editorSelector : '[data-tqq-tool="send"],'+sendSelector) ||
      (key ? document.activeElement?.closest(editorSelector) : null)
    const shell=node?.closest('.chat-input-area')
    if (!shell || node.matches(':disabled,[aria-disabled="true"],.is-disabled,.q-button--disabled') ||
        shell.matches('[data-tqq-compose="muted"],[data-tqq-tray]')) return
    if (!motionAllowed()) return noteMotion(true,'当前窗口已停用动效')
    const editor=shell.querySelector('[data-tqq-editor]') || shell.querySelector(editorSelector)
    const saved=draftOrigins.get(shell)
    if (event.type==='keyup') {
      // A QQ hotkey may consume keydown before it reaches the editor.
      if (!pendingSend && !flight && saved && saved.cleared && performance.now()-saved.cleared<1000) {
        draftOrigins.delete(shell)
        armSend(saved)
      }
      return
    }
    if (!event.isTrusted && pendingSend?.editor===editor) return
    const source=sendSource(shell,editor)
    if (source) {
      draftOrigins.delete(shell)
      armSend(source)
    } else if (saved && !saved.cleared && saved.editor===editor && !firstGlyph(editor)) {
      draftOrigins.delete(shell)
      armSend(saved)
    }
  }
  for (const type of ['keydown','keyup','pointerdown','click']) window.addEventListener(type,captureSend,{capture:true,passive:true})

  // ChatTextSendFlight lifts the real row above the composer. The top layer
  // escapes QQ's clipped virtual list without cloning or reparenting the DOM.
  const textFlights=new Map()
  function liftTextBubble(box,rect,f) {
    if (!box.showPopover || box.hasAttribute('popover')) return
    const host=box.parentElement,slot=host.getBoundingClientRect()
    if (!slot.height) return
    // Percentages would otherwise resolve against the window. Keep the row's
    // width constraint, allowing a late timestamp to take its natural space.
    const limit=getComputedStyle(box).maxWidth.replace(/([\d.]+)%/g,(_,pc)=>slot.width*pc/100+'px')
    f.host=host
    f.slotBottom=slot.bottom
    host.style.setProperty('--tqq-flight-slot',slot.height+'px')
    host.setAttribute('data-tqq-flight-slot','')
    box.style.setProperty('--tqq-flight-right',(innerWidth-rect.right)+'px')
    box.style.setProperty('--tqq-flight-bottom',(innerHeight-rect.bottom)+'px')
    box.style.setProperty('--tqq-flight-limit',limit)
    box.setAttribute('popover','manual')
    try { box.showPopover() } catch {}
    if (!box.matches(':popover-open')) lowerTextBubble(box,f)
  }
  function lowerTextBubble(box,f) {
    if (!f.host) return
    box.removeAttribute('popover')
    for (const k of ['right','bottom','limit']) box.style.removeProperty('--tqq-flight-'+k)
    f.host.removeAttribute('data-tqq-flight-slot')
    f.host.style.removeProperty('--tqq-flight-slot')
    // Commit QQ's normal padding before restoring the native transitions.
    if (box.isConnected) void box.offsetWidth
    f.host=null
  }
  function releaseHandoff(f) {
    const editor=f.editor
    if (!editor) return
    f.editor=null
    for (const other of textFlights.values()) if (other.editor===editor) return
    editor.removeAttribute('data-tqq-handoff')
  }
  function stopTextFlight(box,reason) {
    const f=textFlights.get(box)
    if (!f) return
    textFlights.delete(box)
    lowerTextBubble(box,f)
    box.removeAttribute('data-tqq-flight')
    releaseHandoff(f)
    for (const a of f.effects) a.cancel()
    if (reason) noteMotion(true,reason)
  }
  function startTextFlight(source,row,rect) {
    const {box,payload,wrapper}=row
    const glyph=payload && firstGlyph(payload.querySelector('.message-content') || payload)
    if (!glyph) return false
    // Express the field-to-bubble animation from the bottom-right corner.
    // This is the container offset plus Telegram's (field.width-bubble.width)
    // counter-translation on the time and receipt. Only the paper resizes.
    const x=source.left+source.width-rect.right,y=source.bottom-rect.bottom
    const tx=source.glyph.left-glyph.left-x,ty=source.glyph.top-glyph.top-y
    const body=payload.getBoundingClientRect()
    const cutTop=Math.max(0,source.bottom-source.height-body.top-ty-y)
    const cutBottom=Math.max(0,body.bottom+ty+y-source.bottom)
    const effects=[]
    const play=(node,frames,timing)=>{
      const a=node.animate(frames,timing)
      effects.push(a)
      return a
    }
    const f={effects,editor:source.editor,area:source.area,list:row.el.closest(LIST),room:source.room,rect}
    textFlights.set(box,f)
    box.dataset.tqqFlight='text'
    liftTextBubble(box,rect,f)
    source.editor.setAttribute('data-tqq-handoff','')
    play(box,{transform:['translateX('+x+'px)','translateX(0px)']},{...horizontal,composite:'add'})
    const rise=play(box,{translate:['0 '+y+'px','0 0']},{...vertical,composite:'add'})
    play(box,{left:[(rect.width-source.width)+'px','0px']},{...horizontal,pseudoElement:'::before'})
    play(box,{top:[(rect.height-source.height)+'px','0px']},{...vertical,pseudoElement:'::before'})
    play(box,{opacity:[0,1]},{duration:100,easing:'ease-in-out',pseudoElement:'::before'})
    play(box,{opacity:[0,1]},{duration:100,easing:'ease-in-out',pseudoElement:'::after'})
    play(payload,{transform:['translateX('+tx+'px)','translateX(0px)']},{...horizontal,composite:'add'})
    play(payload,{translate:['0 '+ty+'px','0 0']},{...vertical,composite:'add'})
    if (cutTop || cutBottom)
      play(payload,{clipPath:['inset('+cutTop+'px 0 '+cutBottom+'px)','inset(0px)']},vertical)
    // Composite the two matching ink layers on one glyph run. No draft copy.
    play(payload,{'--tqq-draft-alpha':[1,0]},{duration:100,easing:'ease-in-out'})
    const ink=play(payload,{'--tqq-text-alpha':[0,1]},{duration:80,easing:'ease-in-out'})
    const stamp={duration:250,easing:'ease-in-out'}
    if (wrapper.hasAttribute('data-tqq-clock'))
      play(wrapper,{filter:['opacity(0)','opacity(1)']},{...stamp,pseudoElement:'::after'})
    const slot=wrapper.querySelector(':scope > [data-tqq-delivery]')
    if (slot) play(slot,{opacity:[0,1]},stamp)
    ink.onfinish=()=>releaseHandoff(f)
    rise.onfinish=rise.oncancel=()=>{
      if (textFlights.get(box)===f) stopTextFlight(box,'已完成')
    }
    noteMotion(true,'动画播放中')
    return true
  }

  function stopFlight(reason='已停止，恢复原气泡') {
    if (!flight) return
    noteMotion(true,reason)
    const {stage,hide}=flight
    flight=null
    stage.remove()
    hide.cancel()
  }
  // Only media uses a detached drawing. End it if the target moves.
  function syncFlight() {
    const f=flight
    if (!f || f.frame) return
    f.frame=true
    requestAnimationFrame(()=>{
      f.frame=false
      if (f!==flight) return
      if (!f.box.isConnected || currentList(f.area,f.list)!==f.list || sendRoom(f.list)!==f.room) return stopFlight('会话或消息节点已更换')
      const rect=f.box.getBoundingClientRect(),old=f.rect
      if (rect.width!==old.width || rect.height!==old.height || rect.left!==old.left || rect.top!==old.top) stopFlight()
    })
  }
  function cancelSend() {
    for (const box of textFlights.keys()) stopTextFlight(box,'已停止，恢复原气泡')
    for (const animation of rowAnimations) animation.cancel()
    pendingSend=null
    stopFlight()
  }
  document.addEventListener('visibilitychange',cancelSend)
  window.addEventListener('resize',cancelSend)
  document.addEventListener('wheel',event=>{
    if ((flight || pendingSend || textFlights.size || rowAnimations.size) && event.target.closest?.(AREA)) cancelSend()
  },{passive:true,capture:true})

  function startMediaFlight(source,row,rect) {
    const {box,payload}=row
    const stage=document.createElement('div')
    stage.setAttribute('aria-hidden','true')
    stage.inert=true
    stage.dataset.tqqFlight='media'
    const px=value=>value+'px'
    const x=(a,b)=>['translateX('+px(a)+')','translateX('+px(b)+')']
    const y=(a,b)=>['0 '+px(a),'0 '+px(b)]
    const dx=source.left-rect.left,dy=source.bottom-rect.bottom
    Object.assign(stage.style,{left:px(rect.left),bottom:px(innerHeight-rect.bottom),width:px(rect.width),height:px(rect.height)})
    const image=payload?.querySelector('.pic-element img,video,img[data-fq-part="image"]')
    if (!image || !(image.naturalWidth || image.videoWidth)) return false
    const tile=document.createElement('canvas')
    tile.width=Math.ceil(rect.width*devicePixelRatio)
    tile.height=Math.ceil(rect.height*devicePixelRatio)
    try { tile.getContext('2d').drawImage(image,0,0,tile.width,tile.height) } catch { return false }
    stage.style.borderRadius=getComputedStyle(image).borderRadius
    stage.append(tile)
    document.body.append(stage)
    const sx=source.width/rect.width,sy=source.height/rect.height
    stage.animate({transform:x(dx+(source.width-rect.width)/2,0),scale:[sx+' '+sy,'1 1']},horizontal)
    stage.animate({translate:y(dy-(source.height-rect.height)/2,0)},vertical)
    const hide=box.animate({opacity:[0,0]},vertical.duration+vertical.delay)
    const current=flight={stage,hide,box,rect,list:row.el.closest(LIST),area:source.area,room:source.room}
    noteMotion(true,'动画播放中')
    hide.onfinish=()=>{if (flight===current) stopFlight('已完成')}
    hide.oncancel=()=>{if (flight===current) stopFlight('消息节点取消了动画')}
    return true
  }

  // The list can be empty, remounted or recycled. Match the newest fresh
  // outgoing row after QQ's layout, never a particular DOM insertion shape.
  function matchSend(list,state) {
    const source=pendingSend
    if (!source || source.frame || list.closest(AREA)!==source.area) return
    source.frame=true
    requestAnimationFrame(()=>{
      source.frame=false
      if (source!==pendingSend) return
      const active=currentList(source.area,list)
      if (active!==list || !list.isConnected) {
        if (active && lists.get(active)?.rows) matchSend(active,lists.get(active))
        return
      }
      if (!motionAllowed() || performance.now()>=source.expires || source.account!==state.account ||
          source.room!==sendRoom(list) || (source.list!==list && !source.room) || readingHistory(list)) {
        pendingSend=null
        noteMotion(true,'会话、阅读位置或等待时间已变化')
        return
      }
      const row=state.rows.findLast(r=>{
        if (!r.own || !r.current || source.known.has(r.id)) return false
        const old=source.mounted.get(r.el)
        return !old || (r.id ? old.id!==r.id : old.box!==r.box || !old.own)
      })
      if (!row) return
      if (row.forward || row.card || row.file || row.reply || row.sendState==='failed') {
        source.waiting='非普通文字或单图'
        return
      }
      // QQ can confirm a local message before its first paint. In that
      // case the submit gesture and the consumed editor must both agree.
      if (row.sendState!=='sending' && (firstGlyph(source.editor) || visibleMedia(source.editor).length)) {
        source.waiting='输入内容未清空'
        return
      }
      // ResizeObserver runs after rAF. Settle the collapsed composer inset
      // before measuring either the old rows or the new flight's endpoint.
      const footer=jumpFooters.get(source.area)
      if (footer?.list===list) footer.arrange()
      const port=viewportOf(list,source.area),clip=port.getBoundingClientRect()
      // The container may include QQ's right-hand gutter. Its content grid
      // is the painted bubble's actual landing frame, as in ChatTextSendFlight.
      const target=source.glyph && row.box.dataset.tqqText==='inline' ? row.wrapper : row.box
      const rect=target.getBoundingClientRect()
      if (!rect.width || !rect.height || rect.top<clip.top-1 || rect.bottom>clip.bottom+1 ||
          rect.left<clip.left-1 || rect.right>clip.right+1 ||
          source.editor.isConnected && rect.bottom>source.editor.getBoundingClientRect().top+1) {
        source.waiting='等待气泡进入可见区域'
        if (rect.height<=clip.height && rect.width<=clip.width+2) matchSend(list,state)
        return
      }
      if (source.glyph && !row.box.hasAttribute('data-tqq-text') && !row.payload?.querySelector('.text-normal,.text-element')) {
        source.waiting='消息正文尚未就绪'
        return
      }
      stopFlight()
      // In ordinary chats tableDidUpdate reattaches the last flight before
      // launching the next one. Concurrent flights are for readingSpace only.
      for (const [box,f] of textFlights) if (f.area===source.area) stopTextFlight(box)
      const started=source.glyph ? startTextFlight(source,row,rect) : startMediaFlight(source,row,rect)
      if (started) {
        pendingSend=null
        followSentRows(source.positions,state.rows,row.box,clip)
        const active=textFlights.get(row.box)
        if (active?.host) trackLanding(row.box,active,source.positions,clip)
      } else source.waiting='目标文字或图片不可绘制'
    })
  }

  // Telegram macOS TableAnimationInterface.animate. The difference between
  // old and new row positions includes insertions, removals and input insets.
  // QQ owns the scroll offset and the virtual row transforms.
  function followSentRows(positions,rows,sent,clip) {
    const moves=[]
    for (const row of rows) {
      const key=row.id || row.el,before=positions.get(key)
      if (before==null || !row.current || row.box===sent) continue
      const top=row.el.getBoundingClientRect().top
      positions.set(key,top)
      const distance=before-top
      if (Math.abs(distance)>.5 && Math.abs(distance)<clip.height) moves.push([row.box,distance])
    }
    for (const [box,distance] of moves) slideMessage(box,distance,false)
  }
  // tableDidUpdate follows the actual row even when the native list changes
  // height without inserting a new message. A top-layer popover cannot inherit
  // that movement. Read just its slot while airborne, stopping on handoff.
  function trackLanding(box,f,positions,clip) {
    function update() {
      if (textFlights.get(box)!==f || !f.host?.isConnected) return
      if (pendingSend?.area!==f.area) {
        const bottom=f.host.getBoundingClientRect().bottom
        const distance=f.slotBottom-bottom
        if (Math.abs(distance)>=clip.height) return stopTextFlight(box)
        if (Math.abs(distance)>.5) {
          f.slotBottom=bottom
          f.rect.y-=distance
          followSentRows(positions,lists.get(f.list)?.rows || [],box,clip)
          box.style.setProperty('--tqq-flight-bottom',(innerHeight-f.rect.bottom)+'px')
          slideMessage(box,distance,false)
        }
      }
      requestAnimationFrame(update)
    }
    requestAnimationFrame(update)
  }
  const rowAnimations=new Set()
  const rowShifts=new WeakMap()
  const selectionFades=new Map()
  reduceMotion?.addEventListener?.('change',()=>{
    if (!reduceMotion.matches) return
    cancelSend()
    for (const animation of fx) animation.cancel()
    for (const animation of selectionFades.values()) animation.cancel()
  })
  function slideMessage(box,distance,enter) {
    // ChatTextSendFlight.follow adds a zero-delay spring to a text bubble
    // already in flight. Ordinary rows restart from the presentation layer.
    const flying=!enter && textFlights.has(box)
    const previous=rowShifts.get(box)
    if (previous && !previous.flying) {
      const progress=previous.animation.effect.getComputedTiming().progress
      if (!enter && progress!=null) distance+=previous.distance*(1-progress)
      previous.animation.cancel()
    }
    const frames={translate:['0 '+distance+'px','0 0']}
    if (enter) frames.opacity=[0,1]
    const timing=flying ? {...vertical,delay:0} : {duration:200,easing:'ease-out'}
    const animation=box.animate(frames,{...timing,composite:enter?'replace':'add'})
    if (!enter) {
      rowShifts.set(box,{animation,distance,flying})
      box.dataset.tqqShift=''
    }
    rowAnimations.add(animation)
    animation.onfinish=animation.oncancel=()=>{
      rowAnimations.delete(animation)
      if (rowShifts.get(box)?.animation===animation) {
        rowShifts.delete(box)
        box.removeAttribute('data-tqq-shift')
      }
    }
  }
  function enterMessages(list,state,tail,fresh) {
    if (!motionAllowed() || !tail) return
    const area=list.closest(AREA)
    if (!area || area.hasAttribute('data-tqq-record-area')) return
    if (state.entering) {
      for (const el of fresh) state.entering.add(el)
      return
    }
    const history=jumpHistory.get(area)
    const from=history?.list===list ? history.top : null
    const origin=history?.list===list ? history.tailPosition : null
    const {cache}=state
    const room=sendRoom(list),expires=performance.now()+1000
    state.entering=fresh
    function paint() {
      if (state.entering!==fresh) return
      state.entering=null
      if (state.cache!==cache || !list.isConnected || !motionAllowed() || readingHistory(list) ||
          currentList(area,list)!==list || room!==sendRoom(list)) return
      // QQ can re-create the tail or insert its shell a frame before the
      // actual message. Preserve the old identity across both operations.
      const {rows}=state
      let anchor=cache.get(tail.el)
      if (anchor?.id!==tail.id || rows[anchor?.index]!==anchor || !anchor?.current)
        anchor=tail.id && rows.find(r=>r.id===tail.id && r.current)
      if (!anchor) return
      const start=anchor.index+1
      const batch=rows.slice(start).filter(r=>r.current && fresh.has(r.el) && r.box.isConnected &&
        (!r.id || r.id!==anchor.id))
      if (!batch.length || batch.length>4 || batch.at(-1)!==rows.findLast(r=>r.current)) return
      const port=viewportOf(list,area),clip=port.getBoundingClientRect()
      const latest=batch.at(-1),last=textFlights.get(latest.box)?.rect || latest.box.getBoundingClientRect()
      const editor=area.closest('[data-tqq-conversation],.aio,.message-panel')?.querySelector('[data-tqq-editor]')
      if (!last.height || last.bottom<=clip.top || last.top>=clip.bottom || !atLiveEnd(port,latest,editor)) {
        if (performance.now()<expires && !history?.far && last.top<clip.bottom+last.height) {
          state.entering=fresh
          requestAnimationFrame(paint)
        } else noteMotion(false,'消息不在当前底部')
        return
      }
      // The overlay leaves room for a rise. Never extend scrollHeight in
      // compact windows, even when the bubble is taller than the viewport.
      const bottom=clip.top+port.clientTop+port.clientHeight-(parseFloat(getComputedStyle(port).paddingBottom)||0)
      const space=Math.max(0,Math.floor(bottom-last.bottom))
      const first=batch.length===1 ? last : batch[0].box.getBoundingClientRect()
      const height=last.bottom-first.top
      // A local send already follows the pre-send geometry in matchSend.
      // Only the entering bubble needs to fit in the free space below it.
      const local=batch.some(({box,own})=>own && (textFlights.has(box) || box===flight?.box || pendingSend?.area===area))
      const tracked=origin && (anchor.id ? origin.id===anchor.id : origin.el===anchor.el)
      const delta=local || history?.port!==port ? 0 : tracked ? origin.top-anchor.el.getBoundingClientRect().top :
        from!=null ? port.scrollTop-from : 0
      const shift=delta>0 && delta<clip.height && (tracked || delta<=height+12) ? delta : 0
      const follow=[]
      if (shift) {
        for (let i=start-1;i>=0;i--) {
          const row=rows[i]
          // The landing tracker moves this row and all its predecessors.
          if (textFlights.get(row.box)?.host) break
          if (row.el.getBoundingClientRect().bottom+shift<=clip.top) break
          if (row.current) follow.push(row.box)
        }
      }
      for (const box of follow) if (box!==flight?.box) slideMessage(box,shift,false)
      for (const {box,own} of batch) {
        if (textFlights.has(box) || box===flight?.box || own && pendingSend?.area===area) continue
        slideMessage(box,Math.min(space,Math.max(shift,height)+(own ? 48 : 0)),true)
        if (!own) noteMotion(false,'已播放入场')
      }
    }
    requestAnimationFrame(paint)
  }

  function group(list, dirty, reorder=false, append=false) {
    const area=list.closest(AREA)
    if (!list.isConnected || !area) return
    const state = lists.get(list)
    if (!state) return
    if (!state.roles) state.roles = new Map()
    const room=chatKey(list) || chatKey(area) || chatKey(list.closest('.message-panel,.aio'))
    const account=list.closest('[data-account-id]')?.dataset.accountId
    if (state.room!==room || state.account!==account) {
      if (flight?.area===area) stopFlight()
      for (const [box,f] of textFlights) if (f.area===area) stopTextFlight(box,'会话已更换')
      if (pendingSend?.list===list) pendingSend=null
      for (const animation of rowAnimations) if (list.contains(animation.effect.target)) animation.cancel()
      if (jumpHistory.get(area)?.list===list) clearHistoryJump(area)
      state.account=account
      state.room=room
      state.clockObserver?.disconnect()
      state.unseen?.clear()
      state.waiting.clear()
      state.late?.clear()
      if (state.lateTask!=null) window.cancelIdleCallback?.(state.lateTask)
      state.lateTask=null
      state.times.clear()
      state.roles=new Map()
      state.members=[]
      state.cache=new WeakMap()
      dirty=null
      append=false
    }
    const previousTail=dirty && state.rows?.findLast(row=>row.current)
    let fresh
    if (append) {
      state.order.push(...dirty)
    } else if (reorder || !dirty) {
      if (state.unseen) for (const row of state.unseen) {
        if (!row.isConnected || !list.contains(row)) {
          state.clockObserver.unobserve(row)
          state.unseen.delete(row)
        }
      }
      // A long scroll can recycle loaded images before the next idle slot.
      for (const box of photoQueue.keys()) if (!box.isConnected) photoQueue.delete(box)
      // Never search inside every old bubble just to find its outer row.
      // Wrapper nodes are allowed, as are standalone date/unread separators.
      const order = []
      function visit(parent) {
        for (let node=parent.firstElementChild;node;node=node.nextElementSibling) {
          if (node.classList.contains('ml-item') || node.getAttribute('data-fq-region')==='message-item' || node.matches(BREAK)) order.push(node)
          else if (node.firstElementChild && !node.matches(LIST)) visit(node)
        }
      }
      visit(list)
      state.order = order
    }
    let needFaces=!dirty || reorder
    function refresh(el,old) {
      const before=old?.current?.sender
      const info=inspect(el,state,old)
      if (previousTail && info.current && (!old?.current || (info.id && old.id!==info.id))) {
        fresh ||= new Set()
        fresh.add(el)
      }
      reactionChanges(info,old)
      if (old?.box && (old.box===flight?.box || textFlights.has(old.box))) {
        const ack=old.payload===info.payload && old.sendState==='sending' && info.sendState==='sent'
        if (old.box!==info.box || old.id!==info.id && !ack || !info.current || !info.own) {
          if (old.box===flight?.box) stopFlight()
          else stopTextFlight(old.box,'消息节点已更换')
        }
      }
      if (old?.own && info.own && info.box!==flight?.box && info.sendState && info.sendState!==old.sendState &&
          old.id===info.id && old.box===info.box && info.wrapper && motionAllowed()) {
        const slot=info.wrapper.querySelector(':scope > [data-tqq-delivery]')
        if (slot) reveal(slot,200)
      }
      if (old?.box && (old.box!==info.box || old.id!==info.id || !info.current)) {
        for (const animation of rowAnimations) if (animation.effect.target===old.box) animation.cancel()
      }
      info.marker=readDivider(info.divider || info.standalone || (info.break!=null ? el : null),info.segment)
      // A hover label can refine the time but must never create a day break.
      info.date=info.current?.clock?.day ? calendarDay(info.current.clock) : null
      if (old?.dayStart && !info.current) mark(el,'data-tqq-day-start',null)
      if (old?.marker && old.marker.node!==info.marker?.node) {
        for (const key of ['data-tqq-day','data-tqq-day-repeat','data-tqq-inline']) mark(old.marker.node,key,null)
      }
      const after=info.current?.sender
      if (old?.own!==info.own || before?.nick!==after?.nick || before?.alt!==after?.alt ||
          before?.key!==after?.key || before?.src!==after?.src || before?.image!==after?.image) needFaces=true
      state.cache.set(el,info)
      info.fresh=true
      return info
    }

    // When a mounted message changes, only the two pairs touching it can
    // change their join state. Date pills and estimates need the ordered pass.
    let patch=dirty && (!reorder || append) && !state.hasCandidates && dirty.size<=16 ? new Set() : null
    if (patch) for (const el of dirty) {
      const old=state.cache.get(el)
      if (!append && (!old?.current || old.divider || old.leadingClock || state.rows[old.index]!==old)) {
        patch=null
        break
      }
      const info=refresh(el,old)
      dirty.delete(el)
      const dayChanged=old?.dayStart || (append ? info.date && !sameDay(info.date,state.lastDay) :
        info.current?.clock?.day!==old.current.clock?.day)
      if (!info.current || info.divider || dayChanged || (!info.stamp && info.minute!=null)) {
        patch=null
        break
      }
      info.index=append ? state.rows.length : old.index
      info.previous=append ? state.rows.at(-1)?.el : old.previous
      info.split=false
      info.boundary=append ? !state.rows.at(-1)?.current : old.boundary
      state.rows[info.index]=info
      patch.add(info.index)
    }
    const rows=patch ? state.rows : []
    let paint=rows
    if (patch) {
      const affected=new Set()
      for (const i of patch) {
        for (const at of [i,i+1]) {
          const curr=rows[at],prev=rows[at-1]
          if (!curr) continue
          const adjacent=prev && curr.previous===prev.el
          curr.joins=!!adjacent && !curr.split && consecutive(prev.current,curr.current)
          if (adjacent) {
            prev.continues=curr.joins
            affected.add(prev)
          }
          affected.add(curr)
        }
      }
      paint=affected
    } else {
      let prev = null, separator = null, leadingClock, lastDay, hasCandidates=false
      const dates=[]
      for (const el of state.order) {
        let info = state.cache.get(el)
        if (!dirty || !info || dirty.has(el)) info=refresh(el,info)
        if (info.break != null) {
          if (separator) lastDay=paintDivider(separator,null,lastDay,dates)
          if (info.break && !sameDay(info.marker?.day,lastDay)) prev=null
          if (info.break || info.segment) leadingClock=info.segment
          separator = info.marker
          continue
        }
        // A dated divider loses its HH:mm when rendered as a date pill.
        // Keep that minute only on the immediately following bubble.
        const leadingLabel=info.current && !info.marker && separator?.day && visibleDivider(separator.node)
          ? leadingClock?.label : null
        info.leadingChanged=info.leadingLabel!==leadingLabel
        info.leadingLabel=leadingLabel
        if (separator) {
          lastDay=paintDivider(separator,info.stamp,lastDay,dates)
          separator = null
        }
        if (info.marker) lastDay=paintDivider(info.marker,info.stamp,lastDay,dates)
        // A virtual slice may start after QQ's separator, or cross midnight
        // without one. Only a dated message record can supply a missing day.
        const start=info.date && !info.marker && !leadingClock?.day && !sameDay(info.date,lastDay)
        if (start) {
          dates.push({node:el,day:info.date})
          lastDay=info.date
        }
        const dayStart=start && (dates.length>1 || !rows.length) ? dateTitle(info.date) : null
        if (info.dayStart!==dayStart && (dayStart || info.dayStart || info.fresh))
          mark(el,'data-tqq-day-start',dayStart)
        info.dayStart=dayStart
        // A collapsed same-day separator still bounds clock estimates, but
        // must not split the sender's avatar, name and tail into two runs.
        const split=!!(start && dates.length>1 || info.current?.divider && !info.marker?.repeat)
        info.boundary=split || !prev?.current || !!info.current?.divider || !!leadingClock?.day
        info.leadingClock=leadingClock
        leadingClock=null
        if (!info.stamp && info.minute!=null) hasCandidates=true
        if (info.fresh || info.previous !== prev?.el || prev?.fresh || info.split!==split) {
          info.split=split
          info.joins = !split && consecutive(prev?.current, info.current)
          info.previous = prev?.el
        }
        info.continues = false
        if (info.joins && prev) prev.continues = true
        info.index=rows.length
        rows.push(info)
        prev = info
      }
      if (separator) paintDivider(separator,null,lastDay,dates)
      state.dates=dates
      state.lastDay=lastDay
      state.hasCandidates=hasCandidates
      if (hasCandidates) estimateClocks(rows)
    }
    const outgoing=rows.at(-1)?.own
    if (state.outgoing!==outgoing && jumpOwners.size) placeJumps()
    state.outgoing=outgoing
    state.rows=rows
    const history=jumpHistory.get(area)
    if (history?.list===list && (reorder && history.far || !patch && history.date)) checkDistance(area,history.port)
    if (reorder && reading && readingHistory(list)) sampleHistory(reading)
    const isPrivate=privateChat(list,rows)
    const changedKind=isPrivate!==list.hasAttribute('data-tqq-private')
    mark(list, 'data-tqq-private', isPrivate ? '' : null)
    if (changedKind || !state.headReady && rows.some(r=>r.current)) {
      state.headReady=!!rows.length
      scheduleHeading(panelOf(list))
    }
    if (needFaces) {
      state.facesDirty=true
      if (!isPrivate) updateFace(list)
    }
    for (const info of paint) {
      const {el, current, joins, continues} = info
      const run = joins ? (continues ? 'middle' : 'last') : (continues ? 'first' : null)
      if (info.fresh || info.run !== run) mark(el,'data-tqq-run',run)
      info.run = run
      if (info.fresh || info.clockChanged || info.leadingChanged) {
        // The minute can stay identical when its source changes.
        const label=info.stamp?.label || info.leadingLabel || info.estimate
        if (info.box) mark(info.box,'data-tqq-estimated',info.estimate && !info.leadingLabel ? '' : null)
        if (info.wrapper) mark(info.wrapper,'data-tqq-clock',label)
        if (info.tips) {
          const reaction=!info.own && !info.pic && !info.video && label && info.tips.querySelector('.reaction-item,.reaction-item-bg')
          mark(info.tips,'data-tqq-reaction-time',reaction ? label : null)
        }
        info.clockChanged=false
      }
      if (!info.fresh) continue
      info.fresh = false
      retryClocks(list,state,info)
      if (info.box) {
        mark(info.box,'data-tqq-forward',info.forward ? '' : null)
        mark(info.box,'data-tqq-card',info.card ? (info.incomingFile ? 'file' : '') : null)
        mark(info.box,'data-tqq-audio',info.voice?'':null)
        const body=current && !info.card && !info.forward && !info.pic && !info.voice && !info.video
        const inline=body && info.tail && !info.reply
        const text=body && (inline || info.plain || textBubble(info.box,info.wrapper,info.payload))
        mark(info.box,'data-tqq-text',text ? (inline ? 'inline' : '') : null)
        mark(info.box,'data-tqq-out',info.own ? '' : null)
        mark(info.box,'data-tqq-reply',info.reply || null)
        mark(info.box,'data-tqq-quote-color',info.tint || null)
      }
      if (info.tail) mark(info.tail,'data-tqq-reserve-clock','')
      if (info.clockNode) mark(info.clockNode,'data-tqq-native-clock','')
      if (info.pic || info.sticker || info.video || info.box?.hasAttribute('data-tqq-photo')) fitPhoto(info.box,info.pic,info.payload,info.video)
      mark(el,'data-tqq-name-color',current?.own ? null : nameTint(current?.sender))
      paintLabel(el,current?.label)
    }
    if (flight?.list===list) syncFlight()
    if (pendingSend) matchSend(list,state)
    if (fresh && fresh.has(state.rows.findLast(row=>row.current)?.el)) enterMessages(list,state,previousTail,fresh)
  }

  // Metadata is ready in the mutation checkpoint, before the next paint.
  // Ignore virtual scrolling that only moves an existing row.
  function changedRows(list, records) {
    const dirty = new Set()
    const state=lists.get(list)
    let reorder = false, moved, tailInsert
    for (const event of records) {
      const node = event.target.nodeType===1 ? event.target : event.target.parentElement
      if (!node) continue
      // The 0.3 bridge repeats the same hints every 900ms. Ignore them even
      // when this theme is installed without the newer ForgeQQ view code.
      const attr=event.attributeName
      if (attr==='style' && state.cache.has(node)) continue
      if (attr && dirty.has(node)) continue
      if (attr && event.oldValue===node.getAttribute(attr)) continue
      if (attr==='data-fq-direction' || attr==='data-fq-send-state') {
        if (attr==='data-fq-send-state' && !node.hasAttribute('data-fq-send-source')) continue
        if (attr==='data-fq-direction') {
          const row=node.closest(ROW)
          const info=lists.get(list).cache.get(row)
          if (info && node.getAttribute(attr)===(info.own ? 'out' : 'in')) continue
        }
      }
      if (event.attributeName==='style' && (node.matches(ROW) || (!node.matches(statusSignals) &&
          !node.closest('.avatar-native,.avatar-span,.message-container__avatar,[data-fq-part="avatar"]')))) continue
      const row = node===list ? null : node.closest(ROW)
      if (row) {
        dirty.add(row)
        if (event.attributeName==='class' && !lists.get(list).cache.has(row)) reorder = true
      } else if (event.type==='childList' || event.attributeName==='class') {
        // The host also reports direction and delivery attributes on each
        // inserted message. Count structural changes, not mutation records.
        tailInsert=!reorder && node===list && !event.removedNodes.length && !event.nextSibling ? event : null
        reorder = true
        // Moving an existing row generates a removal and an insertion in
        // the same batch. Keep its parsed contents, but still recompute its
        // neighbours. Independent edits remain in dirty, including new IDs.
        for (const removed of event.removedNodes) {
          const old=state.cache.get(removed)
          if (!old?.id || !removed.isConnected || !list.contains(removed) || !removed.contains(old.wrapper)) continue
          const id=removed.getAttribute('data-msg-id') || removed.getAttribute('data-message-id') ||
            removed.getAttribute('data-msgid') || removed.id
          if (old.id!==id) continue
          if (!moved) moved=new Set()
          moved.add(removed)
        }
        for (const added of event.addedNodes) {
          if (added.nodeType!==1 || moved?.has(added)) continue
          if (added.classList.contains('ml-item') || added.matches(ROW+', '+BREAK)) dirty.add(added)
          else added.querySelectorAll(ROW+', '+BREAK).forEach(el=>dirty.add(el))
        }
      }
      const boundary = !row && node!==list && node.closest(BREAK)
      if (boundary) dirty.add(boundary)
    }
    if (reorder || dirty.size) {
      // Only a clean append after the last known message can extend the
      // previous order. Moves, wrappers and trailing separators use discovery.
      const tail=state.rows?.at(-1)
      const append=tailInsert && tail?.current && tail.el===state.order.at(-1) &&
        tail.el===tailInsert.previousSibling && dirty.size===tailInsert.addedNodes.length &&
        dirty.size<=16 && Array.from(tailInsert.addedNodes).every(node=>
          node.classList?.contains('ml-item') && dirty.has(node))
      group(list,dirty,reorder,append)
    }
  }

  const pending = new WeakSet()
  function schedule(list) {
    if (pending.has(list)) return
    pending.add(list)
    queueMicrotask(() => { pending.delete(list); group(list) })
  }
  // Merge a burst of member updates into one pass. Repaint only names whose
  // confirmed role changed. Message grouping and media do not depend on it.
  const rosterQueue=new WeakSet()
  function refreshPanel(panel) {
    if (!panel || rosterQueue.has(panel)) return
    rosterQueue.add(panel)
    requestAnimationFrame(()=>{
      rosterQueue.delete(panel)
      const native=panel.getElementsByClassName('ml-list')
      for (const list of native.length ? native : panel.querySelectorAll(LIST)) {
        const state=lists.get(list)
        if (!state?.rows || !list.isConnected) continue
        const roles=visibleRoles(list,state)
        for (const info of state.rows) {
          if (!info.current || info.current.own) continue
          const person=info.current.sender
          if (rosterRole(person,state.roles)===rosterRole(person,roles)) continue
          const label=labelFor(info.el,info.box,info.current.sender,roles,info.name)
          info.current.label=label
          paintLabel(info.el,label)
        }
        state.roles=roles
        updateFace(list)
      }
    })
  }
  function watch(list) {
    const roster = list.matches(MEMBERS)
    if (!roster && !list.closest(AREA)) return
    if (!observed.has(list)) {
      installLens()
      observed.add(list)
      if (!roster) lists.set(list,{cache:new WeakMap(),order:[],members:[],times:new Map(),waiting:new Set()})
      const changes = new MutationObserver(records => {
        if (!roster) changedRows(list,records)
        else changedMembers(list,records)
      })
      changes.observe(list, {
        childList: true, subtree: true, characterData: true, attributes: true, attributeOldValue: true,
        attributeFilter: ['style','class','hidden','aria-hidden','aria-label','aria-pressed','src','srcset','id','data-msg-id','data-message-id','data-msgid',...CLOCK_ATTRS,'datetime','data-fq-chat-type','data-chat-type',
          'title','data-send-state','data-send-status','data-msg-seq','data-message-send-state','data-fq-send-source','data-fq-role','data-fq-role-title','data-member-role','data-group-role','data-fq-sender-key','data-sender-id','data-sender-uid','data-sender-uin','data-uid','data-uin','data-fq-run','data-fq-direction','data-fq-send-state']
      })
      list.addEventListener('load',event => {
        if (roster) {
          const view=sessionViews.get(panelOf(list))
          if (view?.list && !view.pending) updateFace(view.list)
          return
        }
        const row = event.target.closest(ROW)
        const info = lists.get(list).cache.get(row)
        if (info?.pic && (info.pic===event.target || info.pic.contains(event.target))) fitPhoto(info.box,info.pic,info.payload)
        if (pendingSend && info?.own) matchSend(list,lists.get(list))
        if (info?.current?.sender?.image===event.target) {
          lists.get(list).facesDirty=true
          updateFace(list)
        }
      },true)
    }
    if (roster) refreshPanel(panelOf(list))
    else {
      group(list)
      const parent=panelOf(list)
      if (parent && (parent.getElementsByClassName('group-member-list').length || parent.getElementsByClassName('group-members').length)) refreshPanel(parent)
    }
  }


  // A session's group icon is never a substitute for its last sender.
  const SESSIONS = '.recent-contact,[data-fq-region="session-list"]'
  const SESSION = '.recent-contact-item,[data-fq-region="session-item"]:not([data-fq-part])'
  const selected = '[data-fq-selected="true"],[aria-selected="true"],.recent-contact-item--selected,.recent-contact-item--active,.active'
  const panelOf = node => node.closest('.two-col-layout,[data-fq-region="main-layout"]') || node.closest(PANEL) || node.closest(SESSIONS)
  const chatKey = node => node?.dataset.fqGroupKey || node?.dataset.peerUid || node?.dataset.chatId || node?.dataset.groupId
  const clean = text => text?.replace(/[\u200b\u200e\u200f\ufeff]/g,'').trim() || ''
  function sessionName(row) {
    // The outer [name] often contains both the group name and its time.
    const title=previewTitle(row)
    const info=row.querySelector('.item__info')
    if (info && (!title || row.matches(selected))) {
      const primary=info.querySelector('.item__title')
      const visible=primary ? titleText(primary) : Array.from(info.childNodes,n=>
        n.nodeType===3 || n.matches?.('img,.main-info,.rc-name,[role="img"],.text-ellipsis:not(.secondary-info)') ? titleText(n) : '').join('')
      const key=comparableTitle(titleKey(visible))
      if (key && (!title || onlyEmoji(key))) return key
    }
    return comparableTitle(titleKey(title))
  }
  const sessionViews = new WeakMap()
  const faces = new WeakMap()

  function clearFace(row) {
    const old=faces.get(row)
    if (!old) return
    faces.delete(row)
    if (!old.thumb.isConnected || row.contains(old.thumb)) old.thumb.remove()
  }

  function showFace(meta,source,thumb) {
    if (!thumb) return
    clearFace(meta.row)
    thumb.setAttribute('aria-hidden','true')
    thumb.setAttribute('data-tqq-speaker-face','')
    faces.set(meta.row,{source,thumb})
    // Only memoize decoded, identified speakers. A nickname alone may be
    // ambiguous. The cache owns no source image, chat row or message text.
    if (meta.tileKey && thumb.tagName==='CANVAS' && (source==='host' || source==='tencent')) {
      const tiles=sessionViews.get(panelOf(meta.row))?.tiles
      if (tiles) {
        const saved=tiles.get(meta.tileKey)
        tiles.delete(meta.tileKey)
        tiles.set(meta.tileKey,saved?.thumb===thumb ? saved : {source,thumb,expires:Date.now()+1800000})
        if (tiles.size>128) tiles.delete(tiles.keys().next().value)
      }
    }
    mark(meta.line,'data-tqq-avatar-state',source==='tencent' ? 'tencent' : 'local')
    meta.line.append(thumb)
    if (hoveredRow===meta.row && avatarHint) explainAvatar(meta.row)
  }

  function thumbnail(source,size=32) {
    // Snapshot only the tiny displayed avatar, never retain its original row.
    if (source.tile && !source.tile.isConnected) return source.tile
    const original=source.image?.deref()
    const img=original && (original.getAttribute('src')===source.src || original.currentSrc===source.src) ? original : source.tile
    if (img && (img===source.tile || (img.complete && img.naturalWidth && img.naturalHeight))) {
      const w=img.naturalWidth || img.width,h=img.naturalHeight || img.height
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=size
      const side=Math.min(w,h)
      try {
        canvas.getContext('2d').drawImage(img,(w-side)/2,(h-side)/2,side,side,0,0,size,size)
        source.tile=canvas
        return canvas
      } catch { return null }
    }
    const src=source.src
    if (typeof src!=='string') return null
    const url=src.match(/^url\((?:"([^"]+)"|'([^']+)')\)$/)
    const local=url ? url[1] || url[2] : src
    if (!/^(?:blob:|local:|file:|qqnt:|appimg:|data:image\/(?:png|jpeg|webp|gif);base64,)/i.test(local)) return null
    if (source.image && !source.ready) return null
    const tile=document.createElement('span')
    tile.style.backgroundImage='url('+JSON.stringify(local)+')'
    return tile
  }

  // A virtual row may have no data-* ID. Its own bound session and the
  // enclosing list can still supply the peer and the latest sender.
  const previewBatches=new WeakMap()
  // Only consume QQ's leading notification tokens. The same text in the
  // message body, in a private chat, or in a draft must survive verbatim.
  const noticePrefix=/^(?:[\[【](?:[@＠](?:全体成员|全體成員|我)|有新文件|有新檔案)[\]】]\s*)+/
  // Production Vue does not attach component instances to each DOM node.
  // Index only the mounted sidebar. Never use a virtual row's array position.
  const sidebarIndexes=new WeakMap()
  function sidebarOwners(row) {
    const list=row.closest('.recent-contact,[data-fq-region="session-list"]')
    if (!list) return []
    const live=entry=>!entry.vm.isUnmounted && entry.vm.vnode?.el===entry.el && row.contains(entry.el)
    const old=sidebarIndexes.get(list)
    const cached=old?.rows.get(row)
    if (old?.building || cached?.every(live)) return cached?.filter(live) || []
    const index={rows:new WeakMap(),building:true}
    sidebarIndexes.set(list,index)
    queueMicrotask(()=>{index.building=false})
    let root=list
    while (root && !root._vnode) root=root.parentElement
    if (!root) return []
    const stack=[root._vnode],seen=new Set()
    while (stack.length) {
      const v=stack.pop()
      if (!v || typeof v!=='object' || seen.has(v)) continue
      seen.add(v)
      const el=v.el
      if (el?.nodeType===1 && !el.contains(list) && !list.contains(el)) continue
      const vm=v.component
      if (vm && !vm.isUnmounted) {
        const host=vm.vnode?.el
        if (host?.nodeType===1 && list.contains(host)) {
          const item=host.closest('.recent-contact-item,[data-fq-region="session-item"]:not([data-fq-part])')
          const cover=item && host.matches('.item__avatar,.item__avatar .avatar,.item__avatar .avatar-native')
          if (item && (host===item || cover || host.matches('.item__content,.item__summary,.summary-main'))) {
            let owners=index.rows.get(item)
            if (!owners) index.rows.set(item,owners=[])
            owners.push({vm,el:host,cover})
          }
        }
        stack.push(vm.subTree)
      }
      if (Array.isArray(v.children)) for (const child of v.children) stack.push(child)
      if (Array.isArray(v.dynamicChildren)) for (const child of v.dynamicChildren) stack.push(child)
      if (v.suspense?.activeBranch) stack.push(v.suspense.activeBranch)
    }
    return index.rows.get(row) || []
  }

  function boundRecent(row,visit) {
    const views=new Set([row.__vueParentComponent,row.__vnode?.component])
    if (Array.isArray(row.__VUE__)) for (const view of row.__VUE__) views.add(view)
    // Some row models omit chatType. The conversation icon can establish
    // the type only. Neither its UID nor the picture identifies the sender.
    let coverType=''
    for (const {vm,cover} of sidebarOwners(row)) {
      if (!cover) views.add(vm)
      else if (vm.props?.uid && [1,2].includes(vm.props.type)) {
        const type=String(vm.props.type)
        coverType=coverType && coverType!==type ? 'ambiguous' : type
      }
    }
    const checked=new Set()
    function read(source,kind) {
      if (!source || checked.has(source)) return
      checked.add(source)
      for (const key of ['rCItemData','rcItemData','contactItemData','recentContactInfo','recentContact','recentContactItem','contact','session','item']) {
        const field=source[key]
        const value=field?.__v_isRef ? field.value : field
        if (!value || typeof value!=='object' || checked.has(value)) continue
        checked.add(value)
        visit(value,source,kind)
        if (value.recentContact) visit(value.recentContact,value,kind)
        if (value.data?.chatType) visit(value.data,value,kind)
      }
      if (source.senderUin || source.senderUid || source.lastMsg) visit(source,source,kind)
    }
    read(row.$props,coverType)
    for (const vm of views) {
      if (!vm || vm.isUnmounted) continue
      const el=vm.vnode?.el
      if (el && !row.contains(el)) continue
      for (const src of [vm.props,vm.setupState,vm.ctx,vm.proxy]) {
        try { read(src,vm.props?.chatType || coverType) } catch { /* Recycled or unmounted owner. */ }
      }
    }
    return [...views].some(vm=>vm && !vm.isUnmounted)
  }

  function previewProps(node) {
    if (!node) return []
    const vue=node.__vueParentComponent
    const sources=[node.$props,vue?.props,vue?.proxy?.$props,node.__vue__?.$props,node.__vnode?.props,vue?.vnode?.props]
    if (Array.isArray(node.__VUE__)) for (const item of node.__VUE__) sources.push(item?.props)
    return new Set(sources.filter(Boolean))
  }
  const cleanPreview=s=>typeof s==='string' ? s.replace(/[\u200b\u200e\u200f\u2060\ufeff]/g,'').trim() : ''
  // QQ may draw the same emoji as text in one title and an image in the other.
  function titleText(node) {
    if (!node) return ''
    if (node.nodeType===3) return node.nodeValue
    if (node.nodeType!==1 || node.matches('[data-tqq-group-icon],.secondary-info,.time,.q-badge,.unread-count,[data-fq-part="time"]')) return ''
    if (node.matches('img,[role="img"],.emoji,.q-emoji')) {
      for (const attr of ['alt','aria-label','data-emoji','title']) {
        const token=node.getAttribute(attr)
        if (token && /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u.test(token)) return token
      }
      if (node.tagName==='IMG') return ''
    }
    if (!node.childElementCount) return node.textContent
    return Array.from(node.childNodes,titleText).join('')
  }
  const comparableTitle=text=>cleanPreview(text).normalize('NFC').replace(/[\ufe0e\ufe0f]/g,'')
  function previewTitle(row) {
    const title=row.querySelector('.main-info,.rc-name,.item__info > .text-ellipsis') || row.querySelector('[data-fq-part="name"]')
    const candidate=title?.querySelector('.text-ellipsis,.nickname,.name') || title
    if (!candidate) return ''
    const text=cleanPreview(titleText(candidate))
    const full=cleanPreview(candidate.getAttribute('title') || candidate.getAttribute('aria-label') || title.getAttribute('title'))
    return !text || (text.endsWith('…') && full.startsWith(text.slice(0,-1))) ? full : text
  }
  // QQ can paint the first emoji in a nickname as an image. Read only
  // its accessible emoji label. A photo or thumbnail stays in native layout.
  function summaryText(node) {
    if (!node) return ''
    if (!node.getElementsByTagName('img').length) return cleanPreview(node.textContent)
    let text='',unsupported=false
    const walk=document.createTreeWalker(node,NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
    while (walk.nextNode()) {
      const el=walk.currentNode
      if (el.nodeType===3) text+=el.nodeValue
      else if (el.tagName==='IMG' && !el.matches('.sender-avatar,.summary-avatar,[data-fq-part="preview-avatar"]')) {
        const glyph=titleText(el) || el.getAttribute('alt') || ''
        if (!/^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\ufe0f?\u20e3|\[[^\[\]\n]{1,15}\]$)/u.test(glyph)) unsupported=true
        else text+=glyph
      }
    }
    return unsupported ? null : cleanPreview(text)
  }
  function senderNames(item) {
    const last=item.lastMsg || item.lastMessage || item.lastMsgRecord || item
    return [last.sendMemberName,last.sendNickName,last.sendRemarkName,last.senderName,
      last.senderDisplayName,last.senderRemark,item.lastSenderName,item.sendMemberName,
      item.sendRemarkName,item.senderDisplayName].map(cleanPreview).filter(Boolean)
  }
  // A member card can contain either colon. Match the longest complete
  // sender label with a real delimiter. Never guess using the last colon.
  function fullSender(names,raw) {
    let best=''
    for (const label of names) {
      if (label.length>best.length && raw.startsWith(label) && /^[：:]\s*\S/s.test(raw.slice(label.length))) best=label
    }
    return best
  }

  function recentFor(row,line,author,keys) {
    const group=keys.groupId || row.dataset.groupId
    const peer=keys.peerUid || row.dataset.peerUid
    const msg=keys.message
    const account=row.closest('[data-account-id]')?.dataset.accountId
    const title=group || peer || msg ? '' : comparableTitle(previewTitle(row))
    const name=cleanPreview(summaryText(author) || line.querySelector('[data-tqq-author]')?.getAttribute('data-tqq-author')).replace(/[：:]$/,'')
    if (!group && !peer && !msg && !(title && name)) return null
    for (let list=row.parentElement;list;list=list.parentElement) {
      const top=list.matches('.recent-contact,[data-fq-region="session-list"]')
      if (top || list.matches('.recent-contact-list,.viewport-list,.viewport-list__inner,.rc-pin-list')) {
        for (const p of previewProps(list)) {
          if (account && p.accountId && String(p.accountId)!==account) continue
          const items=p.recentContactList || p.recentContacts || p.recentList || p.recentContactItems || p.contactList
          if (!Array.isArray(items) || !items.length) continue
          let batch=previewBatches.get(items)
          if (!batch || batch.size!==items.length || batch.account!==account) {
            batch={size:items.length,account,indices:new Map()}
            previewBatches.set(items,batch)
            queueMicrotask(()=>{if (previewBatches.get(items)===batch) previewBatches.delete(items)})
            const index=(prefix,value,i)=>{
              if (!value || value==='0') return
              const key=prefix+value
              batch.indices.set(key,batch.indices.has(key)?null:i)
            }
            for (let i=0;i<items.length;i++) {
              const entry=items[i]?.recentContact || items[i]
              if (!entry || !['group','2'].includes(String(entry.chatType).toLowerCase())) continue
              if (account && entry.accountId && String(entry.accountId)!==account) continue
              index('g:',entry.groupId || entry.peerUin,i)
              index('p:',entry.peerUid,i)
              index('m:',entry.lastMsgId || entry.lastMsg?.msgId || entry.lastMessage?.msgId || entry.msgId,i)
              index('n:',comparableTitle(entry.groupName || entry.peerName),i)
            }
          }
          const key=group ? 'g:'+group : peer ? 'p:'+peer : msg ? 'm:'+msg : 'n:'+title
          const i=batch.indices.get(key)
          if (i===null) return null
          if (i===undefined) continue
          const item=items[i]?.recentContact || items[i]
          if (group && (item.groupId || item.peerUin) && String(item.groupId || item.peerUin)!==String(group)) return null
          if (peer && item.peerUid && String(item.peerUid)!==String(peer)) return null
          const last=item.lastMsg || item.lastMessage || item.lastMsgRecord || item
          if (msg && last.msgId && String(last.msgId)!==msg) return null
          const speakers=senderNames(item)
          const verified=keys.fullName || (!author && fullSender(speakers,keys.raw || '')) || name
          if (verified && speakers.length && !speakers.includes(verified)) return null
          // A title by itself does not identify a sender.
          if (!group && !peer && !msg && (!(item.groupId || item.peerUin || item.peerUid) || !speakers.includes(verified))) return null
          return item
        }
      }
      if (top || list===document.body) break
    }
    return null
  }

  // Shared with the standalone theme. Only use this summary's explicit
  // sender fields. A peer, the group icon or free text never identifies a user.
  function summarySender(row,line,preview,author) {
    const d=row.dataset
    const type=String(d.fqChatType || d.chatType || d.fqConversationType || '').toLowerCase()
    if (type && type!=='group' && type!=='2') return null
    let group=!!(type || d.groupId || d.fqGroupKey || row.matches('.recent-contact-item--group,[data-fq-group="true"]'))
    const out={uid:'',uin:'',id:'',groupId:d.groupId || '',peerUid:d.peerUid || ''}
    if (!author && preview) {
      const raw=(summaryText(preview) || '').replace(noticePrefix,'')
      if (/^[\[【\]】]|[：:].*[：:]/s.test(raw)) out.raw=raw
    }
    let conflict=false
    function take(kind,value) {
      if (typeof value!=='string' && !Number.isSafeInteger(value)) return
      const token=String(value).trim()
      if (!token || token==='0' || token==='unknown') return
      if (kind==='uin' && !/^[1-9]\d{4,9}$/.test(token)) return
      if (out[kind] && out[kind]!==token) conflict=true
      else out[kind]=token
    }
    function sameRoom(obj) {
      if (!obj || typeof obj!=='object') return false
      const kind=String(obj.chatType || '').toLowerCase()
      if (kind && kind!=='group' && kind!=='2') return false
      if (d.groupId && (obj.groupId || obj.peerUin) && String(obj.groupId || obj.peerUin)!==d.groupId) return false
      if (d.peerUid && obj.peerUid && String(obj.peerUid)!==d.peerUid) return false
      if (kind || obj.groupId) {
        group=true
        take('groupId',obj.groupId || obj.peerUin)
        take('peerUid',obj.peerUid)
      }
      return true
    }
    function fields(obj) {
      take('uid',obj.lastSenderUid)
      take('uin',obj.lastSenderUin)
      take('uid',obj.lastMsgSenderUid)
      take('uin',obj.lastMsgSenderUin)
      take('id',obj.lastSenderId)
      take('message',obj.lastMsgId)
      take('message',obj.lastMessageId)
      take('uid',obj.senderUid)
      take('uin',obj.senderUin)
      take('id',obj.senderId)
      const face=obj.lastSenderAvatar || obj.senderAvatar || obj.senderAvatarUrl
      if (typeof face==='string' && /^(?:blob:|local:|appimg:|qqnt:|data:image\/(?:png|jpeg|webp|gif);base64,)/i.test(face))
        out.local=face
    }
    function record(obj) {
      if (!sameRoom(obj)) return
      if (out.raw) {
        const full=fullSender(senderNames(obj),out.raw)
        if (full && full.length>(out.fullName?.length || 0)) out.fullName=full
      }
      fields(obj)
      for (const msg of [obj,obj.lastMsg,obj.lastMessage,obj.lastMsgRecord,obj.msgRecord]) {
        if (!sameRoom(msg)) continue
        if (msg!==obj) {
          take('message',msg.msgId ?? msg.messageId)
          fields(msg)
        }
        const actor=msg.lastSender || msg.senderInfo || (msg!==obj && msg.sender)
        if (!actor || typeof actor!=='object') continue
        take('uid',actor.uid)
        take('uin',actor.uin)
        const image=actor.avatarUrl || actor.avatar
        if (image && !out.local) fields({senderAvatarUrl:image})
      }
    }
    for (const node of [row,row.querySelector('.item__content'),line,preview,author]) {
      if (!node) continue
      const data=node.dataset
      take('uid',data.fqLastSenderUid)
      take('uin',data.fqLastSenderUin)
      fields(data)
      if (node===author) {
        take('uid',data.uid)
        take('uin',data.uin)
        take('id',data.userId)
      }
      try {
        record(node)
        for (const p of previewProps(node)) {
          if (!sameRoom(p)) continue
          record(p)
          for (const item of [p.recentContact,p.recentContactItem,p.contact,p.session,p.item]) record(item)
        }
      } catch { /* A recycled view may have lost its props. */ }
    }
    if (!conflict && !out.local && (!out.uin || !group)) {
      const account=row.closest('[data-account-id]')?.dataset.accountId
      const name=cleanPreview(summaryText(author) || line.querySelector('[data-tqq-author]')?.getAttribute('data-tqq-author')).replace(/[：:]$/,'')
      try {
        out.mounted=boundRecent(row,(item,owner,viewType)=>{
          const kind=String(item.chatType || item.peer?.chatType || owner.chatType || viewType || '').toLowerCase()
          if (kind && !['2','group'].includes(kind)) return
          if (!group && !kind && !item.groupId) return
          if (account && (item.accountId || owner.accountId) && String(item.accountId || owner.accountId)!==account) return
          if (!sameRoom(item)) return
          out.bound=true
          const last=item.lastMsg || item.lastMessage || item.lastMsgRecord || item
          const labels=senderNames(item)
          const verified=(out.raw && fullSender(labels,out.raw)) || name
          if (verified && labels.length && !labels.includes(verified)) { conflict=true;return }
          if (kind) group=true
          take('message',last.msgId)
          record(item)
        })
      } catch { /* A plain DOM or a list being replaced has no binding. */ }
    }
    if (!out.uin && !out.local && !conflict) {
      try {
        const recent=recentFor(row,line,author,out)
        if (recent && sameRoom(recent)) {
          take('message',recent.lastMsgId || recent.lastMsg?.msgId || recent.lastMessage?.msgId || recent.msgId)
          record(recent)
        }
      } catch { /* Optional list binding lost during a virtual-list update. */ }
    }
    if (conflict) return null
    delete out.raw
    out.group=group
    return out
  }


  function previewUin(row,line,summary,author) {
    const sender=summarySender(row,line,summary,author)
    return sender?.group ? sender.uin : ''
  }

  // Keep diagnostics on the whole session hit target. Some QQ builds
  // disable pointer events on the summary itself or already set its title.
  let avatarHint,hoveredRow
  function hideAvatarHint() {
    avatarHint?.remove()
    avatarHint=null
  }
  function explainAvatar(row) {
    if (!row?.isConnected) return hideAvatarHint()
    const line=row.querySelector('.item__summary')
    if (!line) return hideAvatarHint()
    const state=line.dataset.tqqAvatarState
    let hint=({
      waiting:'正在等待发言人头像。',
      unavailable:'腾讯头像暂时无法加载，已保留昵称。',
      native:'QQ 原生发言人头像。',
      local:'已从本地匹配到发言人头像。',
      tencent:'已从腾讯加载发言人头像。'
    })[state] || '摘要中没有可确认的发言人。'
    if (state==='no-sender-uin') {
      const meta=sessionViews.get(panelOf(row))?.rows.get(row)
      const data=meta && summarySender(row,line,meta.summary,meta.author)
      if (!data) hint='会话类型或发言人信息不一致，未请求头像。'
      else if (!data.group) hint=data.mounted ? '已找到会话组件，无法核实群聊类型或发言人 QQ 号。' : '未找到会话组件或可用的发言人 QQ 号。'
      else if (data.uid || data.id) hint='已找到发言人标识，但没有本地头像或可用的发言人 QQ 号。'
      else if (data.bound || data.message) hint='已找到会话记录，缺少发言人 QQ 号。'
      else hint='未找到可用的会话记录或发言人 QQ 号。'
    }
    if (!avatarHint) {
      avatarHint=document.createElement('div')
      avatarHint.setAttribute('data-tqq-avatar-hint','')
      avatarHint.setAttribute('role','status')
      document.body.append(avatarHint)
    }
    avatarHint.textContent=hint
    const rect=row.getBoundingClientRect()
    avatarHint.style.left=Math.max(8,Math.min(innerWidth-288,rect.left+36))+'px'
    avatarHint.style.top=Math.max(8,rect.bottom+72<innerHeight ? rect.bottom+4 : rect.top-60)+'px'
  }
  document.addEventListener('keydown',event=>{
    if (event.key==='Alt' && !event.repeat) explainAvatar(hoveredRow)
  })
  document.addEventListener('keyup',event=>{if (event.key==='Alt') hideAvatarHint()})
  window.addEventListener('blur',hideAvatarHint)
  function attachAvatarHints(list) {
    list.addEventListener('pointerover',event=>{
      const row=event.target.closest?.(SESSION)
      if (!row || row===hoveredRow && !event.altKey) return
      hoveredRow=row
      if (event.altKey) explainAvatar(row)
    })
    list.addEventListener('pointerout',event=>{
      if (!hoveredRow || (event.relatedTarget?.nodeType && hoveredRow.contains(event.relatedTarget))) return
      hoveredRow=null
      hideAvatarHint()
    })
    list.addEventListener('scroll',hideAvatarHint,{capture:true,passive:true})
  }


  // The only remote image path in this theme. Batches start after the
  // current chat and roster have had a frame to provide a local match.
  function missingAvatars(view,panel) {
    if (!allowTencentAvatars || typeof IntersectionObserver!=='function') return
    const visible=new Set(), queued=new Set(), cache=new Map(), running=new Map()
    let scheduled=false, lateTask
    const late=new Set()
    function retryAfterPaint(meta) {
      if (meta.retried || typeof requestIdleCallback!=='function') return
      meta.retried=true
      late.add(meta.row)
      if (lateTask!=null) return
      lateTask=requestIdleCallback(()=>{
        lateTask=null
        for (const row of late) {
          if (visible.has(row) && view.rows.has(row) && !faces.has(row)) queued.add(row)
        }
        late.clear()
        scheduleWork()
      },{timeout:800})
    }
    function applicable(meta) {
      return meta?.uin && visible.has(meta.row) && view.rows.get(meta.row)===meta &&
        sessionViews.get(panel)===view && view.sessions.contains(meta.row) &&
        meta.row.contains(meta.line) && !meta.native && !faces.has(meta.row) &&
        !meta.row.closest('[hidden],[aria-hidden="true"]') &&
        view.account===(panel.dataset.accountId || document.body.dataset.accountId) &&
        previewUin(meta.row,meta.line,meta.summary,meta.author)===meta.uin
    }
    function place(meta,img) {
      if (!applicable(meta)) return
      if (!img) {
        mark(meta.line,'data-tqq-avatar-state','unavailable')
        if (hoveredRow===meta.row && avatarHint) explainAvatar(meta.row)
        return
      }
      const tile=thumbnail({image:new WeakRef(img),src:img.getAttribute('src')})
      if (tile) showFace(meta,'tencent',tile)
      else mark(meta.line,'data-tqq-avatar-state','unavailable')
    }
    function launch(uin,meta) {
      const img=new Image()
      const job={img,rows:new Set([meta.row])}
      running.set(uin,job)
      const timeout=window.AbortSignal?.timeout?.(10000)
      const expire=()=>{finish(false);img.removeAttribute('src')}
      job.cleanup=()=>{
        img.onload=img.onerror=null
        timeout?.removeEventListener('abort',expire)
      }
      // Render as a normal image; no page URL or chat text is sent.
      img.referrerPolicy='no-referrer'
      img.decoding='async'
      img.fetchPriority='low'
      const finish=ok=>{
        if (running.get(uin)!==job) return
        running.delete(uin)
        job.cleanup()
        const value=ok && img.naturalWidth && img.naturalHeight ? img : null
        if (cache.size>=128) cache.delete(cache.keys().next().value)
        cache.set(uin,{img:value,expires:Date.now()+(value?1800000:120000)})
        for (const row of job.rows) {
          const target=view.rows.get(row)
          if (target?.uin===uin) place(target,value)
        }
        scheduleWork()
      }
      timeout?.addEventListener('abort',expire,{once:true})
      img.onload=()=>finish(true)
      img.onerror=()=>finish(false)
      try { img.src='https://q1.qlogo.cn/g?b=qq&nk='+uin+'&s=40' }
      catch { finish(false) }
    }
    function drain() {
      scheduled=false
      if (view.pending) { scheduleWork();return }
      for (const row of queued) {
        const meta=view.rows.get(row)
        // Row props can arrive after the DOM node was mounted.
        if (meta && !faces.has(row) && meta.name && !meta.native) {
          const hint=summarySender(row,meta.line,meta.summary,meta.author)
          if (hint?.local) {
            const tile=thumbnail({src:hint.local})
            if (tile) {showFace(meta,'summary',tile); queued.delete(row); continue}
          }
          meta.uin=hint?.group ? hint.uin : ''
          const key=hint?.uid || hint?.uin || hint?.id || hint?.message
          if (key && (key!==meta.authorKey || meta.retried)) {
            const thumb=window.ForgeQQThemeAvatars?.getLastSenderAvatar(row)
            if (thumb) {showFace(meta,'host',thumb); queued.delete(row); continue}
          }
          if (!meta.uin) retryAfterPaint(meta)
          mark(meta.line,'data-tqq-avatar-state',meta.uin?'waiting':'no-sender-uin')
        }
        if (!applicable(meta)) { queued.delete(row);continue }
        const {uin}=meta,hit=cache.get(uin)
        if (hit && hit.expires>Date.now()) {
          queued.delete(row)
          place(meta,hit.img)
          continue
        }
        if (hit) cache.delete(uin)
        if (running.has(uin)) running.get(uin).rows.add(row)
        else if (running.size<3) launch(uin,meta)
        else continue
        queued.delete(row)
      }
    }
    function scheduleWork() {
      if (scheduled || !queued.size) return
      scheduled=true
      requestAnimationFrame(drain)
    }
    const observer=new IntersectionObserver(entries=>{
      for (const entry of entries) {
        const row=entry.target
        if (entry.isIntersecting && view.rows.has(row)) { visible.add(row);queued.add(row) }
        else { visible.delete(row);queued.delete(row) }
      }
      scheduleWork()
    })
    function remove(row) {
      observer.unobserve(row)
      visible.delete(row)
      queued.delete(row)
      late.delete(row)
      for (const job of running.values()) job.rows.delete(row)
    }
    return {
      change(meta,old) {
        if (!meta.name || meta.native || faces.has(meta.row)) {
          if (old) remove(meta.row)
          return
        }
        observer.observe(meta.row)
        if (visible.has(meta.row)) { queued.add(meta.row);scheduleWork() }
      },
      remove,
      reset() {
        for (const job of running.values()) {
          job.cleanup()
          job.img.removeAttribute('src')
        }
        observer.disconnect()
        late.clear()
        running.clear();cache.clear();visible.clear();queued.clear()
      }
    }
  }


  function paintPreview(view,meta) {
    if (!meta?.line?.isConnected || meta.native || !meta.name) return
    const {row,group,authorKey,name}=meta
    const old=faces.get(row)
    if (old?.source==='host' || old?.source==='summary') return
    const byGroup=view.cache.get(group)
    const match=(authorKey && byGroup?.get('k:'+authorKey)) || (meta.uin && byGroup?.get('k:'+meta.uin)) ||
      (!authorKey && !meta.uin && byGroup?.get('n:'+name))
    if (!match) { if (old?.source!=='tencent') clearFace(row); return }
    if (old?.source===match && old.thumb.parentElement===meta.line) return
    const thumb=thumbnail(match)
    if (thumb) showFace(meta,match,thumb)
    else if (old?.source!=='tencent') clearFace(row)
  }

  // Merge observations from the same group only. A name collision suppresses
  // the name entry but leaves the two distinct keyed identities usable.
  function rememberGroup(view,meta,state) {
    const {group}=meta
    const known=view.cache.get(group) || new Map()
    // Repainting an inbox summary need not revisit every mounted avatar.
    // Rebuild on a changed sender/image, membership, group or cache eviction.
    if (!state.facesDirty && state.indexedBook===known && state.indexedMembers===state.members) return
    state.facesDirty=false
    const seen=new Map()
    function add(person,own) {
      if (!person?.src || person.src==='none') return
      const name=clean(own ? '我' : person.nick || person.alt)
      const key=person.key && person.key!=='0' ? person.key : ''
      const candidate={key,src:person.src,image:person.image && new WeakRef(person.image),ready:!!person.image?.naturalWidth}
      if (key && (candidate.ready || !seen.get('k:'+key)?.ready)) seen.set('k:'+key,candidate)
      if (!name) return
      const n='n:'+name,old=seen.get(n)
      if (old===null) return
      if (old && (old.key && key ? old.key!==key : old.src!==person.src)) seen.set(n,null)
      else if (!old || candidate.ready || !old.ready) seen.set(n,candidate)
    }
    for (const item of state.rows) {
      if (!item.current || (item.group && item.group!==group)) continue
      item.group=group
      add(item.current.sender,item.own)
    }
    // A history splice does not change a settled roster. Merge the roster
    // again only on a new group or a freshly parsed member list.
    if (state.indexedMembers!==state.members || state.indexedBook!==known) {
      for (const member of state.members) {
        if (member.group && member.group!==group) continue
        member.group=group
        add(member,false)
      }
      state.indexedMembers=state.members
      state.indexedBook=known
    }
    for (const [key,source] of seen) {
      const old=known.get(key)
      // Conflicting sender IDs stay ambiguous after virtual scrolling removes
      // one participant. Explicit identities can still use their own entries.
      if (key.startsWith('n:') && (old===null || (old?.key && source?.key && old.key!==source.key))) {
        known.set(key,null)
        continue
      }
      if (old && source && old.src===source.src && old.key===source.key) {
        old.image=source.image
        old.ready=old.ready || source.ready
        continue
      }
      known.delete(key)
      known.set(key,source)
    }
    // Bounds apply to this window only. Never cache a transcript or profile.
    const wanted=meta.authorKey ? 'k:'+meta.authorKey : 'n:'+meta.name
    if (known.has(wanted)) {
      const item=known.get(wanted)
      known.delete(wanted)
      known.set(wanted,item)
    }
    while (known.size>256) known.delete(known.keys().next().value)
    view.cache.delete(group)
    view.cache.set(group,known)
    if (view.cache.size>24) view.cache.delete(view.cache.keys().next().value)
  }

  // A chat can keep a hidden virtual list while it switches. Match the
  // visible article and heading without ever selecting a conversation.
  function currentList(panel,preferred) {
    const lists=panel.getElementsByClassName('ml-list')
    if (lists.length<=1) {
      const list=lists[0] || preferred
      return list?.isConnected && list.closest(AREA) && !list.closest('[hidden],[aria-hidden="true"]') ? list : null
    }
    const candidates=[...lists].filter(el=>el.closest(AREA) && !el.closest('[hidden],[aria-hidden="true"]'))
    if (candidates.length===1) return candidates[0]
    const visible=candidates.filter(el=>el.getClientRects().length)
    return visible.length===1 ? visible[0] : null
  }
  function currentLabel(panel,list) {
    const scope=list?.closest('.aio,.message-panel')
    const head=scope?.querySelector('.chat-header') || panel.querySelector('.chat-header')
    return head?.querySelector('.chat-header__contact-name') || head?.querySelector(headerName) ||
      scope?.querySelector('.chat-header__contact-name') || panel.querySelector('.chat-header__contact-name')
  }
  const titleKey=text=>clean(text).normalize('NFC').replace(/[\u2060\u202a-\u202e\u2066-\u2069]/g,'').replace(/\s+/g,' ')
  function groupTitle(label) {
    const head=label?.closest('.chat-header')
    const count=head?.querySelector('.chat-header__group-member-count,.panel-header__member-count,[data-fq-part="member-count"]')
    const text=titleKey(titleText(label))
    const match=text.match(groupCount)
    const separated=titleKey(count?.textContent).match(/^[(（]?\s*([\d, ]+)\s*[)）]?$/)
    const amount=Number((separated?.[1] || match?.[1] || '').replace(/[,\s]/g,''))
    const name=match ? text.slice(0,match.index).trim() : text
    return {name,count,amount}
  }
  const onlyEmoji=text=>/^[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\s]+$/u.test(text)
  function sessionForChat(view,list,name) {
    const area=list.closest(AREA)
    const scopes=[list,area,area?.closest('.message-panel,.aio')]
    const title=comparableTitle(titleKey(name))
    // Only use a selected row's own group names, never its summary or
    // the first visible image. A timestamp can be the only ellipsis node.
    const active=view.active
    let alias=false
    if (active?.row.isConnected && active.kind!=='dm' && title && active.title!==title) {
      try {
        boundRecent(active.row,item=>{
          if (chatKind(item.chatType)==='dm') return
          if ([item.peerName,item.groupName,item.remark].some(n=>typeof n==='string' && comparableTitle(titleKey(n))===title)) alias=true
        })
      } catch { /* Header may arrive before the session record. */ }
      // A group remark in the sidebar may differ from the header's full
      // name. Match the selected row without renaming its cached identity.
      if (alias && !active.title) {
        active.title=title
        if (!active.id) active.group='title:'+title
      }
    }
    if (active?.imageTitle && active.row.isConnected && !active.title && onlyEmoji(title)) {
      view.active.title=title
      if (!view.active.group) view.active.group='title:'+title
    }
    const key=scopes.map(el=>el && [el.dataset.fqGroupKey,el.dataset.peerUid,el.dataset.chatId,el.dataset.groupId].join('/')).join('|')
    if (view.current?.list===list && view.current.key===key && view.current.title===title &&
        view.current.row?.isConnected && !view.current.row.closest('[hidden],[aria-hidden="true"]'))
      return view.rows.get(view.current.row)
    let byId,byTitle
    for (const item of view.rows.values()) {
      if (!item.row.isConnected || item.row.closest('[hidden],[aria-hidden="true"]')) continue
      let matched=false,conflict=false
      for (const key of ['fqGroupKey','groupId','peerUid','chatId']) {
        const id=item.row.dataset[key] || (key==='groupId' ? item.groupId : key==='peerUid' ? item.peerUid : '')
        if (!id) continue
        const other=scopes.find(el=>el?.dataset[key])?.dataset[key]
        if (!other) continue
        if (id!==other) conflict=true
        else matched=true
      }
      if (conflict) continue
      if (matched) byId=byId===undefined ? item : null
      if (title && (titleKey(item.title)===title || (alias && item===active))) byTitle=byTitle===undefined ? item : null
    }
    if (byId!==undefined) {
      if (byId) view.current={list,key,title,row:byId.row}
      return byId
    }
    // During a switch, do not attach the old room's messages to a new title.
    if (view.active?.row.isConnected && byTitle!==view.active && !view.active.row.closest('[hidden],[aria-hidden="true"]')) return null
    if (byTitle) view.current={list,key,title,row:byTitle.row}
    return byTitle || null
  }

  function updateFace(list) {
    const panel=panelOf(list),view=panel && sessionViews.get(panel)
    if (!view) return
    if (view.list!==list) {
      view.list=list
      scheduleHeading(panel)
    }
    if (view.pending) return
    view.pending=true
    requestAnimationFrame(()=>{
      view.pending=false
      const list=currentList(panel,view.list),state=lists.get(list)
      if (!state?.rows || list.hasAttribute('data-tqq-private')) return
      const {name}=groupTitle(currentLabel(panel,list))
      const meta=sessionForChat(view,list,name)
      if (!meta?.group) return
      rememberGroup(view,meta,state)
      paintPreview(view,meta)
    })
  }

  // Keep QQ's actual title button, menu and text. The extra icon is drawn
  // from the selected conversation's own picture, never the last sender.
  const headings=new WeakMap()
  let groupLetters
  const peerLines=new WeakMap()
  // Accept only text supplied for this status. Numeric status IDs, device
  // flags, the conversation preview and user signatures are not captions.
  function statusText(source) {
    if (!source) return ''
    const text=value=>typeof value==='string' && !/^\s*\d+\s*$/.test(value) ? titleKey(value) : ''
    const direct=text(source.statusDesc) || text(source.statusText) || text(source.statusDescription)
    if (direct) return direct
    for (const key of ['customStatus','statusInfo','onlineStatus','userStatus','extOnlineStatus','extStatus','status']) {
      const field=source[key],value=field?.__v_isRef ? field.value : field
      if (key==='customStatus' && text(value)) return text(value)
      if (!value || typeof value!=='object') continue
      const result=text(value.description) || text(value.desc) || text(value.statusDesc) ||
        text(value.statusText) || text(value.text) || text(value.wording) || text(value.name)
      if (result) return result
    }
    return text(source.statusName)
  }
  // On QQ for macOS the status icon owns a separate Vue root. Consult
  // only the selected DM's record, and only while both icon IDs agree.
  function selectedStatusText(icon,active) {
    const map=icon.ctx?.onlineStatusStore?.contactOnlineStatusMap
    const {statusId,extStatusId}=icon.props || {}
    if (!map?.get || statusId==null || extStatusId==null || active?.kind!=='dm' ||
        !active.row.matches(selected)) return ''
    const owner=sidebarOwners(active.row).find(item=>item.el===active.row && item.vm.ctx?.rCItemData)?.vm
    const contact=owner?.ctx.rCItemData
    if (!contact?.peerUid || chatKind(contact.chatType)!=='dm' ||
        (active.id && active.id!==String(contact.peerUid)) ||
        (owner.ctx.peerUid && owner.ctx.peerUid!==contact.peerUid) ||
        (owner.props?.contactId && owner.props.contactId!==contact.contactId)) return ''
    const record=map.get(contact.peerUid)
    if (record?.status!==statusId || record.extStatus!==extStatusId || !record.customStatus) return ''
    return statusText({customStatus:record.customStatus})
  }
  // Production QQ may only expose the rendered component through the app
  // root. Prune sibling branches before reading their children. Only the
  // status and title components may supply a caption, never a message row.
  function mountedStatusText(target,box,active) {
    let root=target
    while (root && !root._vnode) root=root.parentElement
    if (!root) return ''
    const nodes=new Set([root._vnode])
    for (const v of nodes) {
      if (!v || typeof v!=='object') continue
      const el=v.el
      if (el?.nodeType===1 && !el.contains(target) && !target.contains(el)) continue
      const vm=v.component
      if (vm && !vm.isUnmounted) {
        const host=vm.vnode?.el
        if (host?.nodeType===1 && (host===box || target.contains(host))) {
          const text=statusText(vm.props) || statusText(vm.setupState) || selectedStatusText(vm,active)
          if (text) return text
          if (host===target && /tooltip/i.test(vm.type?.name || '') && typeof vm.props?.content==='string')
            return vm.props.content
        }
        nodes.add(vm.subTree)
      }
      if (Array.isArray(v.children)) for (const child of v.children) nodes.add(child)
      if (Array.isArray(v.dynamicChildren)) for (const child of v.dynamicChildren) nodes.add(child)
    }
    return ''
  }
  function statusDescription(parts,active) {
    const {status,box,note}=parts
    const shown=titleKey(status?.textContent || note)
    if (shown && !emojiOnly.test(shown)) return '' // QQ already paints the text.
    const target=status || box
    const child=status?.querySelector('[data-status-desc],[data-status-text],[aria-description],[title],[aria-label],img[alt]')
    const nodes=[status,child].filter(Boolean)
    let text=''
    for (const el of nodes) {
      const ref=el.getAttribute('aria-describedby')
      const tip=ref && document.getElementById(ref)
      text=el.dataset?.statusDesc || el.dataset?.statusText || el.getAttribute('aria-description') ||
        (tip && tip.matches('[role="tooltip"]') && tip.textContent) || el.getAttribute('data-tooltip') || el.getAttribute('title')
      if (text) break
    }
    try {
      for (const el of new Set([target,child,box])) {
        if (text || !el) continue
        for (const props of previewProps(el)) {
          text=statusText(props)
          if (text) break
        }
      }
      if (!text) text=mountedStatusText(target,box,active)
      // The selected contact can supply wording even when the title has
      // just an image. Never borrow it from a different or recycled row.
      if (!text && active) boundRecent(active.row,item=>{
        if (!text && (!item.peerUid || !active.id || String(item.peerUid)===active.id)) text=statusText(item)
      })
    } catch { /* Component replaced between the title and selection updates. */ }
    for (const el of nodes) {
      if (!text) text=el.getAttribute('aria-label') || el.getAttribute('alt')
    }
    // QQ prefixes the accessible button label with its role. Leave the
    // accessible name intact and use only its value as the visible caption.
    text=titleKey(text)
    if (text && text===titleKey(status?.getAttribute('aria-label'))) text=text.replace(/^在线状态(?:[\s:：,，]+|$)/,'')
    const glyph=shown || titleKey(titleText(status))
    if (glyph && emojiOnly.test(glyph) && text.startsWith(glyph)) text=text.slice(glyph.length).trim()
    return emojiOnly.test(text) ? '' : text
  }
  function syncPeerLines(panel,parts,active) {
    const caption=parts?.box && !parts.detail && [parts.note,statusDescription(parts,active)].filter(Boolean).join(' ')
    const node=parts?.status
    if (node && !caption && !parts.detail && !node.textContent.trim() && !node.childElementCount &&
        !node.matches('img,svg,[role="img"]')) parts=null
    const old=peerLines.get(panel)
    if (old?.status && old.status!==parts?.status) old.status.removeAttribute('data-tqq-dm-status')
    if (old?.detail && old.detail!==parts?.detail) old.detail.removeAttribute('data-tqq-dm-detail')
    if (old?.box && old.box!==parts?.box) {
      for (const key of ['data-tqq-dm-lines','data-tqq-dm-name','data-tqq-dm-note']) old.box.removeAttribute(key)
    }
    if (!parts?.box) return peerLines.delete(panel)
    const {box,status,name,note,detail}=parts
    if (status) mark(status,'data-tqq-dm-status','')
    if (detail) mark(detail,'data-tqq-dm-detail','')
    mark(box,'data-tqq-dm-lines','')
    mark(box,'data-tqq-dm-name',note ? name : null)
    mark(box,'data-tqq-dm-note',caption || null)
    peerLines.set(panel,{box,status,detail})
  }
  const groupCount=/\s*[(（]\s*([1-9]\d{0,6}|[1-9]\d{0,2}(?:,\d{3}){1,2})\s*[)）]\s*$/
  const headerName='.chat-header__contact-name,.chat-header__title,[data-fq-part="chat-title"]'
  function clearHeading(panel) {
    const old=headings.get(panel)
    if (!old) return
    old.icon?.remove()
    old.fallback?.remove()
    old.avatarObserver?.disconnect()
    old.count?.removeAttribute('data-tqq-count-inline')
    old.label.removeAttribute('data-tqq-group-name')
    old.label.removeAttribute('data-tqq-members')
    headings.delete(panel)
  }
  function syncHeading(panel,view) {
    const chat=currentList(panel,view.list),label=chat && currentLabel(panel,chat)
    if (chat) syncChatKind(chat)
    const direct=chat?.hasAttribute('data-tqq-private')
    const peer=label && direct ? peerTitle(label,view.active?.title) : null
    const room=chatKey(chat) || chatKey(chat?.closest(AREA)) || chatKey(chat?.closest('.aio,.message-panel'))
    const selectedPeer=peer && view.active?.kind!=='group' && view.active?.row.isConnected &&
      (!room || !view.active.id || room===view.active.id) &&
      (comparableTitle(peer.name)===comparableTitle(view.active.title) || dmTitleMatches(label,view.active.title))
    syncPeerLines(panel,peer,selectedPeer ? view.active : null)
    if (!label) return clearHeading(panel)
    if (direct && !desktop?.aside.contains(view.sessions)) return clearHeading(panel)
    const {name,count,amount}=peer || groupTitle(label)
    const meta=direct ? (selectedPeer ? view.active : null) : sessionForChat(view,chat,name)
    const type=(chat.closest(TYPE) || meta?.row)?.dataset
    const kind=chatKind(type?.fqChatType || type?.chatType || type?.fqConversationType)
    const prev=headings.get(panel)
    const account=panel.dataset.accountId || document.body.dataset.accountId
    const title=comparableTitle(name)
    // Keep one rendered icon for the open conversation even after its
    // virtual row is unmounted. Do not retain its row or the full image.
    const keep=prev?.icon && prev.direct===direct && prev.account===account && prev.title===title &&
      (room ? room===prev.room : !prev.room && prev.chat===chat) &&
      (meta ? meta.group===prev.group : !view.active && !view.titles?.has(title))
    const groupMarkers=!!chat.getElementsByClassName('group-member-label').length ||
      !!chat.getElementsByClassName('group-title').length
    if (direct) {
      if (!name || (!meta && !keep) || kind==='group' ||
          (meta?.id && room && meta.id!==room)) return clearHeading(panel)
    } else if (!name || !Number.isSafeInteger(amount) || amount<1 ||
        (kind && kind!=='group') || (!kind && !count && !groupMarkers && !meta && !keep)) {
      return clearHeading(panel)
    }
    if (prev && (prev.direct!==direct || prev.label!==label || prev.count!==count)) clearHeading(panel)
    mark(label,'data-tqq-group-name',direct ? null : name)
    mark(label,'data-tqq-members',direct ? null : amount.toLocaleString('en-US')+' 位成员')
    if (count && !label.contains(count)) mark(count,'data-tqq-count-inline','')
    const src=meta?.row.querySelector('.item__avatar,.item__content > .avatar,.item__content > .avatar-span,.item__content > .avatar-native,.item__content > .group-icon,.item__content > [data-fq-part="avatar"]')
    // Watch only the open conversation's avatar. QQ can switch a CSS
    // background or finish a lazy image after the row's selection event.
    let avatarObserver=prev?.avatarObserver
    if (!src || prev?.avatarSource?.deref()!==src || headings.get(panel)!==prev) {
      avatarObserver?.disconnect()
      avatarObserver=null
      if (src) {
        avatarObserver=new MutationObserver(()=>scheduleHeading(panel))
        avatarObserver.observe(src,{subtree:true,attributes:true,attributeFilter:['style','src','srcset','hidden']})
      }
    }
    const avatarSource=src ? new WeakRef(src) : null
    const pictures=src && (src.matches('img,canvas') ? [src] :
      Array.from(src.querySelectorAll('img:not([hidden],.avatar-pendant,.avatar-decoration),canvas:not([hidden])')))
    // Lazy avatars can keep a transparent 1px image next to the real one.
    const image=pictures?.find(pic=>pic.tagName==='CANVAS' ? pic.width>1 && pic.height>1 :
      pic.complete && pic.naturalWidth>1 && pic.naturalHeight>1)
    const avatar=src && (src.querySelector('.avatar') || src)
    const url=image?.currentSrc || image?.getAttribute?.('src') ||
      (avatar && !image && (avatar.style.backgroundImage || src.style.backgroundImage || getComputedStyle(avatar).backgroundImage))
    const unchanged=keep && ((url && url===prev.url) || (image && image===prev.canvas?.deref()))
    let icon
    if (!unchanged && image?.tagName==='CANVAS') {
      icon=document.createElement('canvas')
      icon.width=icon.height=64
      try {icon.getContext('2d').drawImage(image,0,0,64,64)} catch {icon=null}
    } else if (!unchanged && url && url!=='none') {
      icon=thumbnail({src:url,image:image ? new WeakRef(image) : null,ready:!!image?.naturalWidth},64)
    }
    if (!icon && keep) {
      if (prev.icon.parentElement!==label) {
        if (direct) label.prepend(prev.icon)
        else label.append(prev.icon)
      }
      if (prev.label!==label || prev.count!==count || prev.chat!==chat || prev.avatarObserver!==avatarObserver)
        headings.set(panel,{...prev,label,count,chat,avatarSource,avatarObserver})
      return
    }
    prev?.icon?.remove()
    let fallback
    if (icon) {
      prev?.fallback?.remove()
      icon.setAttribute('aria-hidden','true')
      icon.setAttribute(direct ? 'data-tqq-peer-icon' : 'data-tqq-group-icon','')
      if (direct) label.prepend(icon)
      else label.append(icon)
    } else if (!direct) {
      // Preserve the title inset during image decode or list recycling.
      // An initial never borrows the last sender's or another group's face.
      fallback=prev?.fallback || document.createElement('span')
      if (!prev?.fallback || prev.title!==title) {
        groupLetters ||= new Intl.Segmenter(undefined,{granularity:'grapheme'})
        mark(fallback,'aria-hidden','true')
        mark(fallback,'data-tqq-group-initial',groupLetters.segment(name).containing(0).segment)
      }
      if (fallback.parentElement!==label) label.append(fallback)
    }
    const canvas=image?.tagName==='CANVAS' ? new WeakRef(image) : null
    headings.set(panel,{label,count,account,room,chat,group:meta?.group,title,url,icon,canvas,direct,
      fallback,avatarSource,avatarObserver})
  }
  function scheduleHeading(panel) {
    const view=panel && sessionViews.get(panel)
    if (!panel) return
    if (!view) {
      const current=currentList(panel)
      if (current) syncHeading(panel,{list:current,rows:new Map()})
      return
    }
    if (view.headingPending) return
    view.headingPending=true
    queueMicrotask(()=>{
      view.headingPending=false
      if (window.document && panel.isConnected && view===sessionViews.get(panel)) syncHeading(panel,view)
    })
  }


  function checkSessionAccount(panel,view) {
    const account=panel.dataset.accountId || document.body.dataset.accountId
    if (view.account===account) return
    cancelSend()
    clearHeading(panel)
    for (const row of view.rows.keys()) clearFace(row)
    view.remote?.reset()
    view.cache.clear()
    view.tiles.clear()
    view.rows.clear()
    view.titles.clear()
    view.current=view.active=null
    view.account=account
  }

  function syncFace(row,line,name,native,author,summary,resolved) {
    const panel=panelOf(row)
    const view=panel && sessionViews.get(panel)
    if (!view) return
    const active=row.matches(selected)
    const title=sessionName(row)
    const imageTitle=active && !title && !!row.querySelector('.main-info img,.rc-name img,.item__info .text-ellipsis img,.main-info [role="img"]')
    const hint=name && line && !native ?
      (resolved===undefined ? summarySender(row,line,summary,author) : resolved) : null
    if (hint?.fullName && hint.fullName!==name) {
      const slot=summarySlots.get(line)
      name=hint.fullName
      mark(slot,'data-tqq-author',name)
      mark(slot,'data-tqq-excerpt',(summaryText(summary) || '').replace(noticePrefix,'').slice(name.length+1).trimStart())
    }
    const id=chatKey(row) || (hint?.group && (hint.groupId || hint.peerUid)) || ''
    const authorKey=line?.dataset.fqSenderKey || hint?.uid || hint?.uin || hint?.id || row.dataset.fqSenderKey
    const group=id ? 'id:'+id : title ? 'title:'+title : ''
    checkSessionAccount(panel,view)
    const old=view.rows.get(row)
    // Telegram macOS 13.3 ChatListRowView.updateColors: each row owns its
    // plate. Losing selection clears its fill. Only a stable row fades in.
    if (!old || old.active!==active || old.group!==group) {
      selectionFades.get(row)?.cancel()
      if (active && group && old?.group===group && row.animate && !document.hidden &&
          !reduceMotion?.matches && !view.sessions.hasAttribute('data-tqq-search-open')) {
        const cell=row.getElementsByClassName('item__content')[0] || row
        const fade=cell.animate({opacity:[0,1]},{pseudoElement:'::before',duration:200,easing:'ease-out'})
        selectionFades.set(row,fade)
        fade.onfinish=fade.oncancel=()=>{
          if (selectionFades.get(row)===fade) selectionFades.delete(row)
        }
      }
    }
    const preview=summary?.dataset
    const uin=view.remote && hint?.group ? hint.uin : ''
    const marker=[uin,authorKey,hint?.message,line?.dataset.lastSenderUid,line?.dataset.lastSenderUin,line?.dataset.lastSenderId,
      author?.dataset.senderUid,author?.dataset.senderUin,author?.dataset.senderId,
      preview?.senderUid,preview?.senderUin,preview?.senderId,row.dataset.fqPreviewRevision].join('|')
    if (old && (old.line!==line || !!native || old.name!==clean(name) || old.marker!==marker ||
        old.group!==group || old.title!==title || old.local!==hint?.local || faces.get(row)?.thumb.parentElement!==line)) clearFace(row)
    const tileKey=hint && group && authorKey && JSON.stringify([group,authorKey,uin || '',hint?.uid || ''])
    const kind=active ? selectedKind(row) : ''
    const meta={row,line,name:clean(name),authorKey,group,id,title,imageTitle,native,active,marker,uin,summary,author,
      local:hint?.local,tileKey,kind,groupId:hint?.groupId,peerUid:hint?.peerUid}
    const badge=line?.querySelector('.q-badge-num:not(:empty),.unread-count:not(:empty),.q-badge-dot')
    meta.hasBadge=!!badge
    meta.mention=line?.hasAttribute('data-tqq-mention')
    if (group && old?.group===group && old.line===line) {
      if (badge && !old.hasBadge) reveal(badge,400)
      if (meta.mention && !old.mention) reveal(line,400,'::before')
    }
    view.rows.set(row,meta)
    if (!old || old.group!==group || old.title!==title || old.active!==active || old.peerUid!==meta.peerUid) view.reindex=true
    if (active && (view.active?.row===row || view.reindex)) view.active=meta
    if (active || old?.active) scheduleHeading(panel)
    if (line && name && !native && !faces.has(row)) {
      const local=meta.local && thumbnail({src:meta.local})
      // With no sender or room key, the host has nothing it can subscribe
      // to. Skip a second pass over the same mounted QQ components.
      const keyed=hint && (hint.uid || hint.uin || hint.id || hint.group && id)
      const thumb=local || (keyed && window.ForgeQQThemeAvatars?.getLastSenderAvatar(row))
      if (thumb) showFace(meta,local?'summary':'host',thumb)
      else {
        if (id || view.titles.get(title)===1) paintPreview(view,meta)
        const saved=tileKey && view.tiles.get(tileKey)
        if (!faces.has(row) && saved && !saved.thumb.isConnected && saved.expires>Date.now())
          showFace(meta,saved.source,saved.thumb)
      }
    }
    if (line && !faces.has(row)) mark(line,'data-tqq-avatar-state',native?'native':!name?null:uin?'waiting':'no-sender-uin')
    if (hoveredRow===row && avatarHint) explainAvatar(row)
    view.remote?.change(meta,old)
    if (active && view.list && (!old?.active || old.title!==title || old.name!==name || old.group!==group || old.marker!==marker))
      updateFace(view.list)
  }

  function numericSender(row,name,body,knownGroup) {
    if (!/^\d{1,2}$/.test(name)) return true
    knownGroup=knownGroup || selectedKind(row)==='group'
    if (knownGroup && !/^\d{2}(?:\D|$)/.test(body)) return true
    let verified=false
    try {
      boundRecent(row,(item,owner,cover)=>{
        const type=chatKind(item.chatType || item.peer?.chatType || owner.chatType || cover)
        if ((type==='group' || (!type && knownGroup)) && senderNames(item).includes(name)) verified=true
      })
    } catch { /* No usable summary on this mounted row. */ }
    return verified
  }
  const summarySlots=new WeakMap()
  function sessionPreview(row) {
    const line = row.querySelector('.item__summary')
    if (!line) { clearFace(row); syncFace(row,null,null,null,null); return }
    const preview = line.querySelector('.summary-main,.summary-text,.summary-content,.summary__text,[data-fq-part="preview"],:scope > .text-ellipsis')
    const slot = preview && branch(line,preview)
    const oldSlot=summarySlots.get(line)
    if (oldSlot && oldSlot!==slot) {
      mark(oldSlot,'data-tqq-author',null)
      mark(oldSlot,'data-tqq-excerpt',null)
      mark(oldSlot,'data-tqq-plain-preview',null)
    }
    summarySlots.set(line,slot)
    const author = line.querySelector('.summary-sender,.sender-name,.group-nick,[data-fq-part="preview-sender"]')
    const face = line.querySelector('.summary-avatar,.sender-avatar,[data-fq-part="preview-avatar"]')
    const type = (row.dataset.fqChatType || row.dataset.chatType || row.dataset.fqConversationType || '').toLowerCase()
    const group = elementKind(row)==='group' || row.matches('.recent-contact-item--group,[data-fq-group="true"]')
    let name=null, summary=null, plain=null, mention=false, resolved
    if (line.childElementCount>1 || line.firstElementChild?.hasAttribute('data-tqq-prefix')) {
      for (const el of line.children) if (el.hasAttribute('data-tqq-prefix')) mark(el,'data-tqq-prefix',null)
    }
    if (preview && (!type || group) && !row.matches('.is-draft,[data-fq-draft="true"]') && !line.querySelector('button,[contenteditable],.draft,.summary-draft,[data-fq-part="draft"]')) {
      let label=(summaryText(author) || '').replace(/[：:]$/,'')
      let raw=summaryText(preview) || ''
      const prefix=raw.match(noticePrefix)?.[0]
      if (prefix && (group || selectedKind(row)!=='dm')) {
        mention=/[@＠]/.test(prefix)
        raw=raw.slice(prefix.length).trimStart()
        plain=raw
      }
      // Some builds render the red tag as a sibling of the summary.
      if (slot && slot!==line.firstElementChild) {
        for (const el of line.children) {
          if (el===slot) break
          const token=el.textContent.trim()
          if (!token || token.match(noticePrefix)?.[0]!==token || el.matches('button,a,[role="button"]')) continue
          mention=mention || /[@＠]/.test(token)
          mark(el,'data-tqq-prefix','')
        }
      }
      // A structured sender is preferred. Older QQ renders “昵称： 消息”.
      // Without group evidence accept only the full-width QQ separator.
      const special=/^[\[【\]】:：]/.test(raw)
      if (!label && special) {
        // Resolve a leading colon, bracketed card or embedded colon
        // against the same mounted group before splitting its preview.
        resolved=summarySender(row,line,preview,author)
        if (resolved?.group && resolved.fullName) label=resolved.fullName
      }
      const parts = raw.match(/^([^\s:：][^:：\n]{0,63}?)([：:])\s*(.+)$/s)
      const namePrefix = parts && parts[1].trim()
      if (label && label!==raw) {
        name=label
        summary=fullSender([name],raw) ? raw.slice(name.length+1).trimStart() : raw
        if (author && preview.contains(author) && summary===raw && raw.startsWith(label))
          summary=raw.slice(label.length).replace(/^[：:\s]+/,'')
      } else if (parts && (group || parts[2]==='：' || selectedKind(row)==='group') &&
          (!special || (group || resolved?.group) && !/^[\[【](?:图片|视频|文件|语音|动画表情|聊天记录|草稿|系统消息|群公告)[\]】]/.test(namePrefix)) &&
          !/^(?:https?|ftp|草稿|文件|通知|系统消息|群公告)$/i.test(namePrefix) && numericSender(row,namePrefix,parts[3],group)) {
        name=namePrefix
        summary=parts[3]
      }
      if (!summary || !slot || slot.matches('a,button,[role="button"],.q-badge') || slot.querySelector('a,video,button,[role="button"],.unread-count,.q-badge,.summary-bubble') ||
          (slot!==preview && summaryText(slot)===null) ||
          (face && ![line,preview].includes(face.parentElement))) name=null
    }
    mark(line,'data-tqq-mention',mention ? '' : null)
    mark(line,'data-tqq-speaker',name ? '' : null)
    if (slot) {
      mark(slot,'data-tqq-plain-preview',!name && !slot.querySelector('button,a,[role="button"],.q-badge,.unread-count') ? plain : null)
      mark(slot,'data-tqq-author',name)
      mark(slot,'data-tqq-excerpt',name ? summary : null)
    }
    syncFace(row,line,name,face,author,preview,resolved)
  }
  function watchSessions(list) {
    const panel=panelOf(list) || list
    if (sessionViews.get(panel)?.sessions===list) return
    const view={sessions:list,rows:new Map(),cache:new Map(),tiles:new Map(),titles:new Map(),list:currentList(panel)}
    sessionViews.get(panel)?.remote?.reset()
    sessionViews.set(panel,view)
    attachAvatarHints(list)
    view.remote=missingAvatars(view,panel)
    function reindex(){
      if (!view.reindex) return
      view.reindex=false
      view.current=null
      view.titles.clear()
      let active=null,count=0
      for (const [row,meta] of view.rows) {
        if (!list.contains(row)) { view.remote?.remove(row); clearFace(row); view.rows.delete(row); continue }
        if (meta.title) view.titles.set(meta.title,(view.titles.get(meta.title) || 0)+1)
        if (meta.active) { active=meta; count++ }
      }
      view.active=count===1 ? active : null
      for (const [box,f] of textFlights) if (panelOf(f.list)===panel && f.room!==sendRoom(f.list)) stopTextFlight(box,'会话已更换')
      if (flight && panelOf(flight.list)===panel && flight.room!==sendRoom(flight.list)) stopFlight()
      scheduleHeading(panel)
      for (const meta of view.rows.values()) {
        if (!meta.id && meta.title && view.titles.get(meta.title)>1) {
          view.cache.delete(meta.group)
          if (!['host','tencent','summary'].includes(faces.get(meta.row)?.source)) clearFace(meta.row)
        } else if (!faces.has(meta.row)) paintPreview(view,meta)
      }
      if (view.list) updateFace(view.list)
    }
    list.querySelectorAll(SESSION).forEach(sessionPreview)
    reindex()
    scheduleHeading(panel)
    list.addEventListener('load',event=>{
      if ((view.active?.row.contains(event.target) || headings.get(panel)?.avatarSource?.deref()?.contains(event.target)) &&
          !event.target.closest('.item__summary')) scheduleHeading(panel)
    },true)
    new MutationObserver(records=>{
      const changed = new Set()
      // A keyed reorder generates remove/add pairs without changing the
      // preview. Any real row mutation in this batch still wins.
      const inserted=row=>{
        if (!view.rows.has(row)) changed.add(row)
      }
      for (const event of records) {
        if (event.type==='attributes' && event.oldValue===event.target.getAttribute(event.attributeName)) continue
        if (event.type==='childList' && [...event.addedNodes,...event.removedNodes].every(n=>n.hasAttribute?.('data-tqq-speaker-face'))) continue
        const target = event.target.nodeType===1 ? event.target : event.target.parentElement
        if (!target?.isConnected || target.closest('.main-search')) continue
        const row=target===list || target.classList.contains('recent-contact-list') ? null : target.closest(SESSION)
        if (row) changed.add(row)
        else if (event.type==='childList') {
          for (const node of event.removedNodes) {
            if (node.nodeType!==1 || list.contains(node)) continue
            if (node.matches('.main-search,.top-bar,.contact-top-bar')) mark(list,'data-tqq-search-open',null)
            else view.reindex=true
          }
          for (const node of event.addedNodes) {
            if (node.nodeType!==1 || !node.isConnected) continue
            if (node.classList.contains('recent-contact-item') || node.matches(SESSION)) inserted(node)
            else if (node.classList.contains('main-search')) watchSearch(node)
            else if (node.childElementCount) {
              node.querySelectorAll(SESSION).forEach(inserted)
              if (target===list || node.matches('.top-bar,.contact-top-bar')) node.querySelectorAll('.main-search').forEach(watchSearch)
            }
          }
        }
      }
      for (const row of changed) if (list.contains(row)) sessionPreview(row)
      reindex()
    }).observe(list,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true,
      attributeFilter:['data-fq-chat-type','data-chat-type','data-fq-conversation-type','data-peer-type','data-fq-group','data-fq-draft','data-fq-selected','aria-selected','data-fq-sender-key','data-sender-id','data-peer-uid','data-chat-id','data-group-id','data-fq-group-key','class',
        'data-sender-uid','data-sender-uin','data-last-sender-id','data-last-sender-uid','data-last-sender-uin','data-fq-last-sender-uid','data-fq-last-sender-uin','alt','data-emoji','data-fq-preview-revision','data-last-msg-id','data-last-message-id','data-uid','data-uin']})
  }



  // Map fixed navigation labels only. Do not replace native controls, move
  // virtual rows or look at contact names, previews or request messages.
  const DIR = '.contact-layout,.contact-layout__left-area,.contact-layout__content-area,.contact-list,.friend-list,.sys-notify,.contact .tab-header,[data-fq-region="contact-list"]'
  const directories = new WeakSet()
  const entries = new Map([['新朋友','friend'],['好友通知','friend'],['好友申请','friend'],
    ['新群聊','group'],['群通知','group'],['群聊通知','group']])
  const directoryNames = {friend:'好友申请',group:'群聊通知',manager:'列表管理'}
  function directoryCaption(leaf, row, kind) {
    const title=directoryNames[kind]
    const previous=leaf.nodeValue.trim()
    if (previous===title) return
    // Keep the existing buttons and any unread badges. Only rename the
    // literal fixed label and the corresponding accessible control name.
    leaf.nodeValue=leaf.nodeValue.replace(previous,title)
    for (let el=leaf.parentElement;el;el=el.parentElement) {
      for (const attr of ['aria-label','title']) {
        if (el.getAttribute(attr)===previous) el.setAttribute(attr,title)
      }
      if (el===row) break
    }
  }
  const profileRoots = '.contact-profile,.profile__body,.profile--body,.buddy-profile,.group-profile,.group-profile-card,.user-profile,.user-profile-card,[data-fq-region="profile"]'
  const excludes = '.contact-item,.contact-list .list-item,.friend-list .list-item,.q-collapse,.q-collapse-item,.sys-notify-card,.notification-item,.friend-item,.chat-msg-area,[contenteditable],input,textarea,[data-fq-part="name"],'+profileRoots
  const profileActions=new Map([
    ['发消息','message'],['发送消息','message'],['进入群聊','message'],['进入聊天','message'],
    ['发送群聊消息','message'],['分享群聊资料卡','share'],['音视频通话','call'],
    ['编辑资料','edit'],['编辑个人资料','edit'],['修改资料','edit'],
    ['语音通话','call'],['语音电话','call'],['呼叫','call'],['视频通话','video'],['视频电话','video'],
    ['静音','mute'],['开启消息免打扰','mute'],['取消静音','unmute'],['关闭消息免打扰','unmute'],
    ['搜索','search'],['搜索聊天记录','search'],['查找聊天记录','search'],['返回','back'],
    ['邀请加群','invite'],['邀请成员','invite'],['添加成员','invite'],
    ['分享','share'],['分享名片','share'],['更多','more'],['更多操作','more']
  ])
  // QQ exposes two distinct photo walls. Filter those same panels and keep
  // their native photo, red-dot and open-space targets intact.
  function profileAlbums(card) {
    const content=card.querySelector('.buddy-profile__details .main-content')
    const zone=content?.querySelector(':scope > .qq-zone')
    const photos=content?.querySelector(':scope > .photo_wall')
    const old=card.querySelector('[data-tqq-album-tabs]')
    if (!zone?.querySelector('.photo-wall-item') || !photos?.querySelector('.photo-wall-item')) {
      old?.remove()
      content?.removeAttribute('data-tqq-album')
      return
    }
    if (old?.parentElement===content) return
    old?.remove()
    const tabs=document.createElement('div')
    tabs.setAttribute('data-tqq-album-tabs','')
    tabs.setAttribute('role','group')
    tabs.setAttribute('aria-label','资料照片')
    function select(key) {
      mark(content,'data-tqq-album',key)
      for (const item of tabs.children) mark(item,'aria-pressed',String(item.dataset.album===key))
    }
    for (const [key,label] of [['zone','空间动态'],['photos','精选照片']]) {
      const button=document.createElement('button')
      button.type='button'
      button.dataset.album=key
      button.textContent=label
      button.addEventListener('click',e=>{ e.stopPropagation(); select(key) })
      tabs.append(button)
    }
    select('zone')
    content.insertBefore(tabs,zone)
  }
  function profilePlaceholders(card) {
    const empty=/^(?:未填(?:写)?|未设置|暂无(?:签名|简介|介绍)?|[-—]{1,2})?$/
    for (const row of card.querySelectorAll('.main-content > .title-bar')) {
      const label=row.querySelector('.title-bar__header')?.textContent?.trim()
      const value=row.querySelector('.title-bar__item')
      if (!value) continue
      const field=/^(?:备注|签名|个性签名|群介绍|群公告|群分类|我的本群昵称|个人简介|生日|所在地|年龄|性别)$/.test(label)
      mark(value,'data-tqq-unknown',field && !value.childElementCount && empty.test(value.textContent.trim())?'':null)
    }
    for (const el of card.querySelectorAll('.main-content > .title-bar :is(.remark__content,.nick__content,.title-bar__content),.buddy-profile__tag')) {
      const hasContent=el.querySelector('img,svg,video,canvas,input,textarea,[contenteditable],.icon,.emoji')
      const missing=!hasContent && (el.classList.contains('placeholder-text') || empty.test(el.textContent.trim()))
      mark(el,'data-tqq-unknown',missing?'':null)
    }
  }
  function paintProfile(right) {
    const profile=Array.from(right.querySelectorAll(profileRoots)).find(el=>
      !el.closest('[hidden],[aria-hidden="true"],[role="dialog"],.sys-notify,.notification-list,.q-popover,[style*="display: none"],[style*="display:none"]'))
    // The contact header and footer can be siblings of the body in QQ.
    const body=profile?.querySelector('.profile__body,.profile--body')
    const card=body && !profile.querySelector(':scope > :is(.profile__header,.profile__head,.profile__actions,.profile__footer)') ? body : profile
    const previous=right.querySelector('[data-tqq-profile-body]')
    if (previous && previous!==card) {
      previous.removeAttribute('data-tqq-profile-body')
      previous.querySelector('[data-tqq-album-tabs]')?.remove()
      previous.querySelector('[data-tqq-album]')?.removeAttribute('data-tqq-album')
      for (const button of previous.querySelectorAll('[data-tqq-profile-action]')) button.removeAttribute('data-tqq-profile-action')
    }
    mark(right,'data-tqq-profile-pane',profile ? '' : null)
    if (!profile) return
    const kind=card.querySelector(':scope > .buddy-profile') ? 'buddy' : card.querySelector(':scope > .group-profile') ? 'group' : ''
    mark(card,'data-tqq-profile-body',kind)
    profilePlaceholders(card)
    if (kind==='buddy' || card.querySelector('[data-tqq-album-tabs]')) profileAlbums(card)
    // Only decorate existing QQ actions. Recycled buttons can change intent.
    for (const button of card.querySelectorAll('button,[role="button"],.q-button,[data-tqq-profile-action]')) {
      if (button.closest('[role="dialog"],[role="menu"],[role="tablist"],.list-item,.q-popover,.main-content,.info-wrapper,.buddy-profile__actions,.profile__field,.profile__name,.profile__nickname,.nickname,.profile__status,.profile__settings,.profile__groups,.profile__members') ||
          !button.matches('button,[role="button"],.q-button') || button.querySelector('button,[role="button"],input')) {
        mark(button,'data-tqq-profile-action',null)
        continue
      }
      const label=button.getAttribute('aria-label') || button.title || button.textContent.trim()
      const action=profileActions.get(label) || (button.closest('.buddy-profile__footer,.group-profile__footer') && profileActions.get(button.textContent.trim()))
      mark(button,'data-tqq-profile-action',action || null)
    }
    return profile
  }
  const buttons = 'button,[role="button"],[role="tab"],.q-button,.list-item,.tab-item,.q-tab,.q-segmented__item,.contact-notify-item,.notify-option-wrapper,.radio-tab__item'
  function fixedLabels(zone, visit) {
    if (!zone) return
    const walker = document.createTreeWalker(zone, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === 1) return n.matches(excludes) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP
        return n.length < 24 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
      }
    })
    while (walker.nextNode()) {
      const leaf = walker.currentNode
      const title = leaf.nodeValue.trim()
      if (title) visit(leaf.parentElement, title, leaf)
    }
  }

  function paintDirectory(root) {
    const left = root.querySelector('.two-col-layout__aside,.contact-layout__left-area,.contact,[data-fq-region="contact-list"]')
    const right = root.querySelector('.two-col-layout__main,.contact-layout__right-area,.contact-layout__main') ||
      Array.from(root.querySelectorAll('.contact-layout__content-area,.sys-notify,.notification-list')).find(el=>!left?.contains(el) && !el.contains(left))
    if (!left || (!root.matches(DIR) && !root.querySelector(DIR)) || root.querySelector('.chat-msg-area .ml-list')) {
      mark(root, 'data-tqq-directory', null)
      return false
    }
    installLens()
    mark(root, 'data-tqq-directory', 'on')
    mark(left, 'data-tqq-side', 'contacts')
    const nav = []
    const segments = []
    let selected = null
    fixedLabels(left, (label, text, leaf) => {
      if (!entries.has(text) && !['好友管理器','列表管理','好友','群聊'].includes(text)) return
      const control = label.closest(buttons)
      let row = control && left.contains(control) ? control : label
      if (row === left) return
      if (text === '好友管理器' || text === '列表管理') {
        const shell = row.parentElement
        if (shell && shell !== left && shell.childElementCount === 1 && shell.matches('[class*="manage"],[class*="manager"]')) row = shell
        mark(row, 'data-tqq-manager', '')
        directoryCaption(leaf,row,'manager')
      } else if (entries.has(text)) {
        if (!control && label.matches('span,.title,.label,.text-ellipsis') && label.parentElement !== left && label.parentElement.childElementCount <= 3) row=label.parentElement
        const kind=entries.get(text)
        // QQ sometimes wraps the label and arrow in a second, narrow button.
        // Stretch that path only. Keep counters, native actions and icons.
        const active = '.selected,.active,.is-active,[aria-current="true"],[aria-selected="true"],[aria-checked="true"]'
        const outer = row.closest('.contact-notify-item,.notify-option-wrapper')
        if (outer && left.contains(outer)) row = outer
        mark(row,'data-tqq-entry',kind)
        directoryCaption(leaf,row,kind)
        nav.push([row,kind])
        for (let node=label; node && node!==row; node=node.parentElement) {
          mark(node, 'data-tqq-entry-part', node===label && !node.childElementCount ? 'label' : 'line')
        }
        if (row.matches(active) || row.querySelector(active)) selected=kind
      } else if (label.closest('.tab-header,[role="tablist"],.q-tabs,.q-segmented,.radio-tab')) {
        segments.push(row)
      }
    })
    // Cover the native top surface even when QQ inserts extra black wrappers.
    for (const [row] of nav) {
      for (let parent=row.parentElement; parent && parent!==left; parent=parent.parentElement) {
        mark(parent, 'data-tqq-nav-surface', '')
      }
    }
    if (segments.length===2 && segments[0]!==segments[1] && segments[0].parentElement===segments[1].parentElement) {
      mark(segments[0].parentElement,'data-tqq-segments','pair')
      for (const segment of segments) mark(segment,'data-tqq-segment','tab')
    }
    if (right && right!==left) {
      const profile=paintProfile(right)
      const header = right.querySelector('.sys-notify__header,.sys-notify-header,.notification-header,.panel-header,.new-friend-header,.new-group-header,header')
      let kind = null
      fixedLabels(profile ? null : header || right, (label, text, leaf) => {
        if (kind || !entries.has(text)) return
        const part=header || label.closest('[class*="header"],[class*="top-bar"],.panel-title')
        if (part && right.contains(part)) {
          kind=entries.get(text)
          mark(part,'data-tqq-notice-header',kind)
          directoryCaption(leaf,part,kind)
        }
      })
      const isFeed = !profile && (kind || right.matches('.sys-notify,.notification-list') || right.querySelector('.sys-notify,.sys-notify__container,.sys-notify-card,.new-friend,.new-group,[data-fq-region="notification-list"]'))
      selected=kind || (isFeed ? selected : null)
      mark(right,'data-tqq-notices',isFeed ? selected || 'notice' : null)
      const empty = !isFeed && !profile && !right.querySelector('button,input,textarea,a[href],[contenteditable],[role="button"],[role="dialog"]') &&
        (!right.childElementCount || right.querySelector('.empty-state,.empty-page,.contact-empty,.contact-placeholder,.q-empty,[data-fq-part="empty"]') || !right.textContent.trim())
      mark(right, 'data-tqq-empty-directory', empty ? '' : null)
      mark(right, 'data-tqq-directory-idle',empty && !right.textContent.trim() && !right.querySelector('[role="progressbar"],.loading,.q-loading') ? '' : null)
    }
    for (const [row,kind] of nav) mark(row,'data-tqq-active',selected===kind ? 'true' : null)
    return true
  }

  function findDirectory(node) {
    const anchor = node.matches(DIR) ? node : node.querySelector(DIR)
    if (!anchor) return
    const root = anchor.closest('.two-col-layout') || anchor.closest('.contact-layout') || anchor.closest('[data-fq-region="main-layout"]')
    if (!root || directories.has(root) || !paintDirectory(root)) return
    directories.add(root)
    let pending = false
    const observer = new MutationObserver(changes => {
      if (pending || changes.every(r => !r.target.parentElement?.closest(profileRoots) && r.target.parentElement?.closest(excludes))) return
      pending = true
      requestAnimationFrame(() => {
        pending = false
        if (!paintDirectory(root)) { observer.disconnect(); directories.delete(root) }
      })
    })
    observer.observe(root, {childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-current','aria-selected','aria-pressed','aria-checked','aria-label','aria-hidden','title','hidden','class']})
  }


  // The header floats over the visible message column. Its dimensions never
  // change the scroll container, its clipping ancestors, or the member panel.
  const mountedHeads = new WeakMap()
  function branch(host, el) {
    while (el && el.parentElement !== host) el = el.parentElement
    return el
  }
  function viewportOf(list,area) {
    const native=window.ForgeQQThemeMessages?.messageViewport?.(list)
    if (native) return native
    let virtual
    for (let p=list;p;p=p.parentElement) {
      const overflow=getComputedStyle(p).overflowY
      if (/^(auto|scroll|overlay)$/.test(overflow)) return p
      if (!virtual && p!==list && (p.matches('.chat-msg-area__vlist,.ml-area') ||
          (overflow==='hidden' && p.scrollHeight>p.clientHeight))) virtual=p
      if (p===area) break
    }
    return virtual || area
  }
  // A virtual list can briefly shrink to zero while older rows load.
  // Remember a visible message during an upward gesture only. Never take
  // ownership of the wheel or interfere with explicit navigation.
  // Older installations use the standalone fallback. With ForgeQQ 0.4.27
  // only the shared renderer may correct an involuntary jump.
  const coreHistory=window.ForgeQQThemeMessages?.isReadingHistory
  let reading
  function readingHistory(list) {
    if (coreHistory) return coreHistory(list)
    const s=reading
    if (!s) return false
    if (!s.list.isConnected || performance.now()>s.until || s.state.room!==s.room ||
        s.state.account!==s.account) { reading=null; return false }
    return s.list===list
  }
  function sampleHistory(s) {
    if (s.pending) return
    s.pending=true
    requestAnimationFrame(()=>{
      s.pending=false
      if (s!==reading || !readingHistory(s.list)) return
      const {port,list,state}=s
      const h=port.clientHeight, max=port.scrollHeight-h, top=port.scrollTop
      if (h<100 || max<=2 || !state.rows.length || !port.contains(list)) return
      const rect=port.getBoundingClientRect()
      if (max-top<=2) {
        // A refill can snap back more than once, even after the last DOM
        // splice. Only a surviving message in this room is a safe anchor.
        for (const {id,offset} of s.anchors) {
          const row=state.rows.find(item=>item.current && item.id===id)
          if (!row || !list.contains(row.el)) continue
          const y=row.el.getBoundingClientRect().top-rect.top
          const target=top+y-offset
          if (target>=0 && max-target>Math.min(80,h/4)) port.scrollTop=target
          break
        }
        return
      }
      if (top<0) return
      // Sample two different lines. The center can land in a gap or on
      // the opposite side of an outgoing bubble. Never scan all row rects.
      const anchors=[]
      const inset=Math.min(94,rect.width/3)
      for (const fraction of [.5,.3,.7]) {
        const y=rect.top+h*fraction
        for (const x of [inset,rect.width-inset]) {
          const el=document.elementFromPoint?.(rect.left+x,y)?.closest(ROW)
          const item=el && state.cache.get(el)
          if (!item?.id || !item.current || !list.contains(el)) continue
          if (item.id!==anchors[0]?.id) anchors.push({id:item.id,offset:el.getBoundingClientRect().top-rect.top})
          break
        }
        if (anchors.length===2) break
      }
      if (anchors.length) s.anchors=anchors
    })
  }
  function cancelHistory() { reading=null }
  document.addEventListener('pointerdown',cancelHistory,true)
  document.addEventListener('keydown',cancelHistory,true)
  if (!coreHistory) document.addEventListener('wheel',event=>{
    if (event.deltaY===0) return
    if (event.deltaY>0 || event.ctrlKey || event.metaKey) return cancelHistory()
    const area=event.target.closest?.(AREA)
    if (!area) return cancelHistory()
    const list=event.target.closest(LIST) || currentList(area)
    const state=lists.get(list)
    if (!state?.rows) return cancelHistory()
    if (!readingHistory(list)) {
      reading={list,state,room:state.room,account:state.account,port:viewportOf(list,area),anchors:[]}
    }
    reading.until=performance.now()+12000
    sampleHistory(reading)
  },{capture:true,passive:true})
  document.addEventListener('scroll',event=>{
    const area=event.target.closest?.('.chat-msg-area')
    if (area) checkDistance(area,event.target,true)
    if (reading && event.target===reading.port && readingHistory(reading.list)) sampleHistory(reading)
  },{capture:true,passive:true})
  document.addEventListener('scrollend',event=>{
    const area=event.target.closest?.('.chat-msg-area')
    if (!area) return
    const state=jumpHistory.get(area)
    if (state?.port===event.target && state.far) checkDistance(state.area,state.port)
    // A row can receive its binding silently after the initial idle pass.
    const list=currentList(area),cache=list && lists.get(list)
    if (!cache?.rows || !event.target.contains(list)) return
    for (const row of cache.rows) {
      if (row.current && !row.stamp && !cache.unseen?.has(row.el)) cache.waiting.add(row.el)
    }
    flushClocks(list,cache)
  },{capture:true,passive:true})

  // Match an explicit QQ action, never its order. Only the original icon
  // gets a Telegram mask. The host retains the button, menu and shortcuts.
  const actionIcons={
    phone:'语音通话|语音电话|音频通话|phone|call|audiocall|voicecall',
    video:'视频通话|视频电话|video|videocall',
    screen:'屏幕共享|共享屏幕|screen|screenshare|sharescreen',
    members:'群成员|查看群成员|members|groupmembers',
    invite:'邀请加群|邀请入群|邀请成员|添加成员|personadd|addmember|invite',
    apps:'群应用|群应用中心|应用中心|apps|groupapps|grid',
    more:'更多操作|更多|更多功能|more|dots|ellipsis',
    find:'搜索|搜索消息|搜索聊天记录|查找聊天记录|search|find',
    emoji:'表情|表情包|smile|face|emoji|expression',
    mic:'发送语音|语音消息|录音|mic|microphone|voice|record',
    file:'文件|发送文件|选择文件|file|sendfile',
    folder:'文件夹|发送文件夹|folder',
    photo:'图片|发送图片|相册|照片|picture|image|photo|sendimage',
    crop:'截图|截屏|屏幕截图|crop|capture|screenshot',
    mobile:'手机|发送到手机|我的手机|手机传图|mobile|myphone',
    camera:'拍照|相机|camera',
    gift:'礼物|送礼物|gift',
    location:'位置|发送位置|location',
    poll:'投票|发起投票|poll',
    history:'消息记录|聊天记录|chatrecord|history|chathistory',
    bot:'机器人|群机器人|robot|bot',
    notify:'群公告|公告|announcement|notice'
  }
  const iconNames=new Map(Object.entries(actionIcons).flatMap(([key,names])=>names.split('|').map(name=>[name,key])))
  function updateActionIcons(root) {
    for (const glyph of root.querySelectorAll('svg,.q-icon:not(:has(svg))')) {
      const control=glyph.closest('button,[role="button"],.icon-item,.chat-header-button') ||
        glyph.closest('[aria-label],[title],[data-tooltip],[data-fq-part="chat-header-button"]')
      if (!control || !root.contains(control) || glyph.closest('.panel-header__title,.chat-header__title,.q-badge-sub')) continue
      let match
      if (control===glyph || control.querySelector('svg,.q-icon:not(:has(svg))')===glyph) {
        for (const node of [control,glyph.parentElement,glyph,glyph.querySelector('use')]) {
          if (!node || match) continue
          for (const attr of ['aria-label','title','data-tooltip','data-name','data-icon','href','xlink:href']) {
            const raw=node.getAttribute(attr)
            if (!raw) continue
            const action=raw.replace(/[（(].*$/,'').toLowerCase().replace(/^#?(?:icon[-_])?/,'').replace(/[\s_-]/g,'')
            match=iconNames.get(action)
            if (match) break
          }
        }
      }
      mark(glyph,'data-tqq-symbol',match || null)
    }
  }

  function mountHeader(area) {
    const list=currentList(area)
    const root=area.closest('[data-fq-region="main-layout"],.two-col-layout') ||
      area.closest('.message-panel') || area.closest('.aio')
    if (!list || !root) return
    let host=area.parentElement, head=null
    while (host && root.contains(host)) {
      head=host.querySelector('.chat-header')
      if (head) break
      host=host.parentElement
    }
    if (!head || !host || currentList(host,list)!==list) return
    const cover=branch(host,head)
    if (!cover || cover.contains(area) || !(cover.compareDocumentPosition(area)&4)) return
    const port=viewportOf(list,area)
    const titlePanel=panelOf(area)
    const main=area.closest('.two-col-layout__main')
    scheduleHeading(titlePanel)
    const previous=mountedHeads.get(host)
    if (previous?.head===head && previous.port===port && previous.list===list && previous.area===area) {
      previous.arrange()
      return
    }
    previous?.dispose()
    const px=(el,key)=>parseFloat(getComputedStyle(el)[key])||0
    // A recycled scroll surface can still carry the previous header inset.
    list.removeAttribute('data-tqq-leading')
    const base=px(list,'paddingTop')
    const gap=px(list,'marginTop')
    const relative=host.hasAttribute('data-tqq-floor') || ['','static'].includes(getComputedStyle(host).position)
    let disposed=false
    function clear() {
      host.removeAttribute('data-tqq-anchor')
      cover.removeAttribute('data-tqq-over-chat')
      head.removeAttribute('data-tqq-head-size')
      port.removeAttribute('data-tqq-scroll-inset')
      list.removeAttribute('data-tqq-leading')
      for (const key of ['--tqq-head-top','--tqq-head-left','--tqq-head-width','--tqq-head-gutter']) cover.style.removeProperty(key)
      port.style.removeProperty('--tqq-scroll-start')
      list.style.removeProperty('--tqq-leading-size')
    }
    function set(el,key,value) {
      const next=Math.round(value*2)/2+'px'
      if(el.style.getPropertyValue(key)!==next)el.style.setProperty(key,next)
    }
    function arrange() {
      if(disposed) return
      if (!head.isConnected || !list.isConnected || !host.contains(area)) return dispose()
      const h=head.getBoundingClientRect()
      const a=area.getBoundingClientRect()
      // The member pane can open independently of the window. Only change
      // the CSS limit, never QQ's saved column width or its splitter.
      if (main && a.width && h.height) {
        set(main,'--tqq-trailing-pane',Math.max(0,main.getBoundingClientRect().right-a.right))
      }
      if (h.height<28 || a.height<120 || a.width<230 || getComputedStyle(head).display==='none') return clear()
      if (relative) mark(host,'data-tqq-anchor','')
      mark(cover,'data-tqq-over-chat',cover===head?'bar':'frame')

      // Take a fresh measurement after the old header row has left flow.
      // Leave QQ's virtual top and bottom padding free to change during
      // recycling. Native ml-root lists get our fixed inset as a margin.
      const frame=host.getBoundingClientRect()
      const view=area.getBoundingClientRect()
      const clip=port.getBoundingClientRect()
      const left=Math.max(view.left,clip.left)
      const right=Math.min(view.right,clip.right)
      const top=Math.max(view.top,clip.top)
      if (right-left<230 || clip.height<100) return clear()
      const pad=right-left<420?6:12
      set(cover,'--tqq-head-top',top-frame.top-host.clientTop+9)
      set(cover,'--tqq-head-left',left-frame.left-host.clientLeft+pad)
      const available=right-left-2*pad
      set(cover,'--tqq-head-width',available)
      // Size the toolbar against the conversation, excluding QQ's member pane.
      mark(head,'data-tqq-head-size',available<308?'stacked':available<430?'compact':null)
      set(cover,'--tqq-head-gutter',pad)
      const reserved=Math.ceil(head.getBoundingClientRect().height)+15
      mark(port,'data-tqq-scroll-inset','')
      set(port,'--tqq-scroll-start',reserved)
      const positioned=list!==port && (port.matches('.ml-root,.ml-container') || getComputedStyle(list).position==='absolute' ||
        (list.firstElementChild && getComputedStyle(list.firstElementChild).position==='absolute'))
      mark(list,'data-tqq-leading',positioned?'margin':'padding')
      set(list,'--tqq-leading-size',(positioned?gap:base)+reserved)
    }
    const observer=new ResizeObserver(arrange)
    updateActionIcons(head)
    const titleObserver=new MutationObserver(records=>{
      if (records.some(r=>r.type==='childList' || (r.type==='attributes' && r.attributeName!=='style'))) updateActionIcons(head)
      if (records.every(r=>r.type==='attributes' && !r.target.closest('.panel-header__title,.chat-header__title,.chat-header__contact-name'))) return
      scheduleHeading(titlePanel)
      if (list.isConnected) updateFace(list)
    })
    titleObserver.observe(head,{subtree:true,characterData:true,childList:true,attributes:true,
      attributeFilter:['hidden','aria-hidden','alt','data-emoji','class','style','title','aria-label',
        'aria-description','aria-describedby','data-tooltip','data-name','data-icon','href','xlink:href','data-status-desc','data-status-text']})
    function dispose() {
      if (disposed) return
      disposed=true
      titleObserver.disconnect()
      observer.disconnect()
      main?.style.removeProperty('--tqq-trailing-pane')
      clear()
      mountedHeads.delete(host)
    }
    mountedHeads.set(host,{head,area,port,list,dispose,arrange})
    for (const el of new Set([head,host,area,port])) observer.observe(el)
    arrange()
  }

  // Paint the wallpaper once below both surfaces. Only clear the chains
  // between that column and its chat / input, not the buttons or tray.
  function backgroundPath(shell) {
    let column=shell.parentElement
    while (column && column!==document.body && !column.querySelector('.chat-msg-area')) {
      if (column.matches('.aio,.message-panel,[data-fq-region="main-layout"]')) return []
      column=column.parentElement
    }
    if (!column || column===document.body || column.querySelectorAll('.chat-msg-area').length!==1) return []
    const area=column.querySelector('.chat-msg-area')
    if (area.contains(shell) || column.querySelector('.two-col-layout__aside')) return []
    const next=[[column,'data-tqq-conversation']]
    for(const start of [shell,area]) {
      for(let p=start;p && p!==column;p=p.parentElement) {
        next.push([p,'data-tqq-surface',start===area?'messages':'footer'])
      }
    }
    return next
  }

  // Keep QQ's editor, send and emoji controls. Never reuse its recording button.
  const inputs = new WeakMap()
  const sendSelector='.send-btn-wrap,.send-btn,.send-button,[data-fq-part="send-button"]'
  const toolSelector='button,[role="button"],.icon-item,'+sendSelector
  function nativeTool(node) {
    const inner = node.querySelector('[title],[aria-label],[data-icon],[data-name],use')
    const label=node.textContent.trim()
    const names=(label.length<24 ? label+' ' : '')+[node,inner].filter(Boolean).map(el=>['title','aria-label','data-icon','data-name','href','xlink:href','class']
      .map(k=>el.getAttribute(k)||'').join(' ')).join(' ').toLowerCase()
    // A generic send-button annotation can also label "发送语音" or "发送文件".
    if (/语音转|文字转|语音通话|语音电话|转文字|聊天记录|消息记录|发送文件|发送图片|transcri|translate|(?:voice|audio)[-_ ]?call|(?:speech|voice).to.text|(?:chat|message|msg)[-_ ]?(?:record|history)|send[-_ ]?(?:file|image|pic)/.test(names)) return ''
    if (/语音消息|发(?:送)?语音|录音|(?:^|\s)语音(?:$|\s)|(?:^|[\s_#-])(?:mic|microphone|voice|record)(?:$|[\s_-])/.test(names)) return 'mic'
    if (/表情|(?:^|[\s_#-])(?:emoji|emoticon|smile|face|expression)(?:$|[\s_-])/.test(names)) return 'emoji'
    if (node.matches(sendSelector) || /^(?:发送|send)(?:\s|[（(]|$)/.test(names.trim())) return 'send'
    return ''
  }

  function nativeSend(shell) {
    for (const item of shell.querySelectorAll(toolSelector)) {
      if (item.closest('[data-tqq-enter],[data-tqq-attach],[data-tqq-tool="reserved"],[contenteditable],.expression-panel,.sticker-panel,.reply-element,.file-element,[role="dialog"],[hidden],[aria-hidden="true"]') ||
          item.querySelector(toolSelector) || item.style.display==='none') continue
      if (nativeTool(item)==='send') return item
    }
  }

  // Keep the native unread action, including its accessible text and target.
  // Only the active scroll port can enable the return-to-bottom control.
  const tipHost='.chat-msg-area__tip--top,.chat-msg-area__tip--bottom'
  const tipButton='.chat-msg-area__tip--top-btn,.chat-msg-area__tip--bottom-btn'
  const jumpSelector=tipHost+','+tipButton
  const jumpOwners=new Map()
  let jumpFrame=false
  function badgeNumber(label) {
    const value=clean(label)
      .replace(/\s/g,'').replace(/^[↑↓⌃⌄]+/,'')
    const parts=value.match(/^(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)([kKmM万]?)([+＋]?)(?:条(?:新消息|未读消息|消息|未读|新訊息|未讀訊息)|未读消息|新消息|新訊息)?$/)
    if (!parts || !Number(parts[1].replaceAll(',',''))) return ''
    const n=Number(parts[1].replaceAll(',',''))
    const suffix=parts[3] ? '+' : ''
    if (parts[2]) return parts[1]+parts[2].toUpperCase()+suffix
    const unit=n>=1000000 ? 1000000 : n>=1000 ? 1000 : 1
    return (unit===1 ? String(n) : String(Math.floor(n*10/unit)/10)+(unit===1000?'K':'M'))+suffix
  }
  // Only parse QQ's jump hints, never @ text from the transcript. A bare
  // @ action has no known total, so it gets the icon without a made-up 1.
  function jumpHint(button) {
    const label=clean(button.querySelector('.content,.tip-content')?.textContent) ||
      clean(button.textContent) || clean(button.getAttribute('aria-label') || button.title)
    const text=label.replace(/\s/g,'').replace(/^[↑↓⌃⌄]+/,'')
    const count=clean(button.querySelector('.count,.q-badge-num')?.textContent || button.dataset.count)
    const lastRead=/^(?:回到|返回|跳到)上次(?:阅读|浏览|查看|已读)?(?:的)?(?:位置|消息|处)?$/
    if (lastRead.test(text) || lastRead.test(clean(button.getAttribute('aria-label') || button.title))) {
      return {dir:'up',count:badgeNumber(count)}
    }
    if (/[@＠]/.test(text)) {
      if (!/[@＠](?:了)?(?:我|你|全体成员|全體成員|所有人)/.test(text)) return null
      const before=text.match(/^(?:有)?([\d,]+[+＋]?)(?:条|人|次|个)(?:新?消息)?[@＠]/)
      const after=text.match(/(?:我|你|全体成员|全體成員|所有人)(?:的?消息)?[（(×x:：]?([\d,]+[+＋]?)(?:条|次|人)?[)）]?$/)
      return {dir:'mention',count:badgeNumber(count || before?.[1] || after?.[1])}
    }
    return {count:badgeNumber(label) || badgeNumber(count)}
  }
  function clearJump(button) {
    for (const key of ['data-tqq-jump','data-tqq-unread','data-tqq-jump-ready']) mark(button,key,null)
    for (const prop of ['--tqq-jump-x','--tqq-jump-y']) button.style.removeProperty(prop)
  }
  // Track only the actual history viewport. Scrolling within one side of
  // the threshold doesn't remeasure the toolbar or write any jump styles.
  const jumpHistory=new Map()
  const jumpFooters=new WeakMap()
  const bottomThreshold=80 // ChatControllerView.updateScroller, measured from the latest message.
  function clearScrollDate(state) {
    const date=state.date
    if (!date) return
    state.date=null
    date.fade?.cancel()
    date.node.removeAttribute('data-tqq-day-pinned')
    date.pill.remove()
  }
  // Reuse the history viewport's one frame per scroll. Search only the
  // cached day boundaries, never the message text or every row rectangle.
  function scrollDate(state,moving) {
    if (!moving && !state.date) return
    const {port,list}=state,dates=lists.get(list)?.dates
    if (!dates?.length || !port.animate || port.scrollTop<=0 || list.closest('[hidden],[aria-hidden="true"]'))
      return clearScrollDate(state)
    const clip=port.getBoundingClientRect()
    if (clip.width<120 || clip.height<100) return clearScrollDate(state)
    const edge=clip.top+(parseFloat(port.style.getPropertyValue('--tqq-scroll-start')) || 6)
    let low=0,high=dates.length,next=Infinity
    while (low<high) {
      const mid=(low+high)>>>1
      const y=dates[mid].node.getBoundingClientRect().top
      if (y<edge) low=mid+1
      else { high=mid;next=y }
    }
    const current=dates[low-1]
    if (!current || !current.node.isConnected || next-edge<22) return clearScrollDate(state)
    let date=state.date
    if (!date) {
      const pill=document.createElement('div')
      pill.setAttribute('aria-hidden','true')
      date=state.date={pill}
    }
    const {pill}=date
    if (date.node!==current.node) {
      date.node?.removeAttribute('data-tqq-day-pinned')
      date.node=current.node
      mark(current.node,'data-tqq-day-pinned','')
    }
    mark(pill,'data-tqq-floating-date',dateTitle(current.day))
    const left=Math.round(clip.left+clip.width/2),top=Math.round(Math.min(edge,next-30)+4)
    if (date.left!==left) {date.left=left;pill.style.left=left+'px'}
    if (date.top!==top) {date.top=top;pill.style.top=top+'px'}
    if (!pill.isConnected) document.body.append(pill)
    if (!moving) return
    if (date.fade?.playState==='running') date.fade.cancel()
    // Wait for a quiet frame. Continuing to scroll must not restart an
    // opacity animation on every tick. The natural separator stays in flow.
    requestAnimationFrame(()=>{
      if (state.date!==date || state.moving) return
      if (!date.fade) {
        date.fade=pill.animate([{opacity:1},{opacity:0}],{delay:2000,duration:reduceMotion?.matches?0:200,easing:'ease-out',fill:'forwards'})
        date.fade.onfinish=()=>{
          if (state.date===date && date.fade.playState==='finished') clearScrollDate(state)
        }
      } else date.fade.play()
    })
  }
  function clearHistoryJump(area) {
    const old=jumpHistory.get(area)
    if (!old) return
    jumpHistory.delete(area)
    clearScrollDate(old)
    old.resize?.disconnect()
    hideDown(old)
    placeJumps()
  }
  function hideDown(state) {
    state.far=false
    if (state.fallback) {
      if (jumpHistory.get(state.area)!==state) state.fallback.remove()
      else {
        state.fallback.inert=true
        mark(state.fallback,'data-tqq-jump-ready',null)
      }
    }
    for (const slot of jumpOwners.values()) {
      if (slot.area!==state.area) continue
      for (const button of slot.buttons) if (button.dataset.tqqJump==='down') mark(button,'data-tqq-jump-ready',null)
    }
  }
  function farFromEnd(state,scrolled=false) {
    const {port,list}=state
    const h=port.clientHeight,extent=port.scrollHeight,top=Math.max(0,port.scrollTop)
    const returning=top>state.top
    const reversed=returning && !state.returning
    state.top=top
    state.returning=returning
    if (!h || !list.childElementCount || extent-h-top<bottomThreshold) return false
    // The native virtualizer can leave a stale trailing spacer after a
    // refill. A visible final bubble wins over the old scroll height.
    const tail=lists.get(list)?.rows?.at(-1)?.el || list.lastElementChild
    if (!tail?.matches(ROW)) return true
    if (scrolled && !reversed && state.last===tail && state.extent===extent && state.height===h &&
        state.offset>top+1) return true
    const box=tail.getBoundingClientRect()
    if (!box.height) { state.last=null; state.extent=extent; state.height=h; return true }
    const clip=port.getBoundingClientRect()
    state.last=tail
    state.extent=extent
    state.height=h
    state.offset=box.bottom-clip.bottom+top
    return box.bottom>clip.bottom+1 || box.bottom<=clip.top
  }
  function checkDistance(area,port,scrolled=false) {
    if (flight?.area===area) syncFlight()
    if (pendingSend?.area===area) {
      const current=currentList(area),data=lists.get(current)
      if (data?.rows) matchSend(current,data)
    }
    let state=jumpHistory.get(area)
    if (!state || state.port!==port || !state.list.isConnected) {
      const list=currentList(area)
      if (!list || !port.contains(list) || !area.contains(port) ||
          (scrolled ? port.scrollHeight<=port.clientHeight : viewportOf(list,area)!==port)) return
      if (state?.list===list && port.contains(state.port) && state.port.scrollHeight>state.port.clientHeight+2 &&
          viewportOf(list,area)===state.port) return
      clearHistoryJump(area)
      state={port,list,area,far:false}
      jumpHistory.set(area,state)
      if (typeof ResizeObserver==='function') {
        state.resize=new ResizeObserver(()=>checkDistance(area,port))
        state.resize.observe(port)
        if (list!==port) state.resize.observe(list)
      }
    }
    if (state.far && scrolled && port.scrollTop+port.clientHeight>port.scrollHeight-bottomThreshold) hideDown(state)
    // A final geometry check must also invalidate a scroll frame already queued.
    if (!scrolled) state.last=null
    if (scrolled) state.moving=true
    if (state.frame) return
    state.frame=true
    requestAnimationFrame(()=>{
      state.frame=false
      if (jumpHistory.get(area)!==state) return
      if (!area.isConnected || !port.contains(state.list)) return clearHistoryJump(area)
      const moving=state.moving
      state.moving=false
      const far=farFromEnd(state,scrolled)
      const tail=!far && lists.get(state.list)?.rows?.findLast(r=>r.current)
      state.tailPosition=tail && {el:tail.el,id:tail.id,top:tail.el.getBoundingClientRect().top}
      scrollDate(state,moving)
      if (state.far===far) return
      if (!far) return hideDown(state)
      state.far=true
      placeJumps()
    })
  }
  function bottomControl(state) {
    if (!state.fallback) {
      const el=document.createElement('button')
      el.type='button'
      el.setAttribute('aria-label','回到最新消息')
      el.setAttribute('data-tqq-jump','down')
      el.setAttribute('data-tqq-bottom','')
      el.addEventListener('click',()=>{
        if (jumpHistory.get(state.area)!==state || !state.list.isConnected) return
        cancelHistory()
        hideDown(state)
        state.port.scrollTop=state.port.scrollHeight
        checkDistance(state.area,state.port)
      })
      state.fallback=el
    }
    state.fallback.inert=false
    if (!state.fallback.isConnected) state.area.append(state.fallback)
    return state.fallback
  }
  function placeJumps() {
    if (jumpFrame || (!jumpOwners.size && !jumpHistory.size)) return
    jumpFrame=true
    requestAnimationFrame(()=>{
      jumpFrame=false
      const groups=new Map(), writes=[], offsets=[]
      for (const [area,state] of jumpHistory) {
        if (!area.isConnected || !state.list.isConnected) { clearHistoryJump(area);continue }
        groups.set(area,[])
      }
      for (const [host,slot] of jumpOwners) {
        if (!host.isConnected) { slot.dispose();continue }
        for (const button of slot.buttons) {
          if (!button.isConnected || button.closest('[hidden],[aria-hidden="true"]')) {
            mark(button,'data-tqq-jump-ready',null)
            continue
          }
          const rect=button.getBoundingClientRect()
          if (!rect.width || !rect.height) {
            mark(button,'data-tqq-jump-ready',null)
            continue
          }
          if (!groups.has(slot.area)) groups.set(slot.area,[])
          groups.get(slot.area).push({button,rect})
        }
      }
      for (const [area,items] of groups) {
        const state=jumpHistory.get(area)
        if (state?.far && !farFromEnd(state)) hideDown(state)
        const mention=items.find(item=>item.button.dataset.tqqJump==='mention')
        const up=items.find(item=>item.button.dataset.tqqJump==='up')
        const down=items.find(item=>item.button.dataset.tqqJump==='down')
        // The badge extends 12px above the lower button. Keep 4px clear.
        const step=(mention?.rect.height || up?.rect.height || 0)+16
        // Only alerts that remain at the end need clearance. The downward
        // action disappears there and must never create its own scroll gap.
        const footer=jumpFooters.get(area)
        if (footer) {
          const count=Number(!!mention)+Number(!!up)
          const extra=count && lists.get(footer.list)?.outgoing ? step*count+4 : 0
          if (footer.extra!==extra) offsets.push([footer,extra])
        }
        let chosen=up || (state?.far && down)
        if (!chosen && state?.far) {
          const button=bottomControl(state)
          chosen={button,rect:button.getBoundingClientRect()}
        } else if (chosen || mention) state?.fallback?.remove()
        for (const item of items) if (item!==chosen && item!==mention) mark(item.button,'data-tqq-jump-ready',null)
        if (!chosen && !mention) continue
        const box=area.getBoundingClientRect()
        const column=area.closest('[data-tqq-conversation],.aio,.message-panel')
        const input=column?.querySelector('.chat-input-area')
        const field=input?.getBoundingClientRect()
        const tool=input?.querySelector('[data-tqq-tool="'+input.dataset.tqqEnd+'"]')?.getBoundingClientRect()
        const right=field?.width ? Math.min(field.right,box.right) : box.right-12
        const radius=(mention || chosen).rect.width/2
        const center=tool?.width ? tool.left+tool.width/2 : right-radius
        const x=Math.min(box.right-radius-2,Math.max(box.left+radius+2,center))
        const bottom=Math.min(box.bottom,field?.height ? field.top : box.bottom)-10
        // The mention owns the lower slot. The arrow moves up only while
        // both native actions are available. Leave room for the count.
        for (const item of [mention,chosen]) {
          if (!item) continue
          const {button,rect}=item
          const shift=mention && item===chosen ? step : 0
          const offset=key=>parseFloat(button.style.getPropertyValue('--tqq-jump-'+key)) || 0
          writes.push([button,Math.round(offset('x')+x-rect.left-rect.width/2),Math.round(offset('y')+bottom-rect.bottom-shift)])
        }
      }
      for (const [button,x,y] of writes) {
        for (const [key,value] of [['x',x],['y',y]]) {
          const prop='--tqq-jump-'+key
          if (button.style.getPropertyValue(prop)!==value+'px') button.style.setProperty(prop,value+'px')
        }
        mark(button,'data-tqq-jump-ready','')
      }
      for (const [footer,extra] of offsets) {
        footer.extra=extra
        footer.arrange()
      }
    })
  }

  function watchJump(node) {
    const host=node.closest(tipHost) || node
    const area=host.closest('.chat-msg-area')
    if (!area || host.closest('.ml-list,.ml-item,.message-content') || jumpOwners.has(host)) return
    const slot={area,buttons:new Set()}
    const resize=typeof ResizeObserver==='function' ? new ResizeObserver(placeJumps) : null
    function read(records) {
      if (!host.isConnected) return slot.dispose()
      const controls=tipButton+',.q-notification,button,[role="button"]'
      const candidates=host.matches(tipButton) ? [host] : Array.from(host.querySelectorAll(controls)).filter(el=>{
        const parent=el.parentElement.closest(controls)
        return parent===host || !host.contains(parent)
      })
      if (!candidates.length) candidates.push(host)
      const next=new Set()
      let layout=records?.some(r=>r.type==='attributes')
      for (const button of candidates) {
        if (button===host && !host.matches(tipButton) && host.querySelector('button,[role="button"],a')) continue
        const up=button.matches('.chat-msg-area__tip--top-btn') || (!button.matches(tipButton) && host.matches('.chat-msg-area__tip--top'))
        const hint=jumpHint(button)
        if (!hint) continue
        const {count}=hint
        // A plain QQ down button can have only an icon, with no number.
        const text=clean(button.textContent).replace(/^[↓⌄\s]+/,'')
        const plain=!up && (!text || /^(?:回到(?:底部|最新消息)|一键到底|返回(?:底部|最新消息)|跳到最新消息)$/.test(text)) &&
          (button.matches(tipButton+',button,[role="button"],.q-notification') || button.querySelector('.downward,.icon'))
        if (!hint.dir && !count && !plain) continue
        const dir=hint.dir || (up ? 'up' : 'down')
        if (button.dataset.tqqJump!==dir) layout=true
        mark(button,'data-tqq-jump',dir)
        mark(button,'data-tqq-unread',count || null)
        next.add(button)
        if (!slot.buttons.has(button)) {
          resize?.observe(button)
          layout=true
        }
      }
      for (const button of slot.buttons) if (!next.has(button)) {
        layout=true
        resize?.unobserve?.(button)
        clearJump(button)
      }
      slot.buttons=next
      if (layout) {
        const list=currentList(area)
        if (list) checkDistance(area,viewportOf(list,area))
        placeJumps()
      }
    }
    const observer=new MutationObserver(read)
    slot.dispose=()=>{
      observer.disconnect()
      resize?.disconnect()
      jumpOwners.delete(host)
      for (const button of slot.buttons) clearJump(button)
      placeJumps()
    }
    jumpOwners.set(host,slot)
    observer.observe(host,{childList:true,characterData:true,subtree:true,attributes:true,
      attributeFilter:['class','title','aria-label','aria-hidden','hidden','data-count']})
    resize?.observe(area)
    read()
  }


  // Overlay the outer footer (it may be a separate sizing pane). Put space
  // for the final bubble in the scroll content, never in the viewport.
  function mountFooter(shell) {
    let bound
    function clear() {
      if (!bound) return
      const {column,foot,list,port,observer}=bound
      if (jumpFooters.get(bound.area)===bound) jumpFooters.delete(bound.area)
      observer.disconnect()
      column.removeAttribute('data-tqq-floor')
      column.removeAttribute('data-tqq-overlay')
      for (const k of ['height','left','right','bottom']) column.style.removeProperty('--tqq-fade-'+k)
      foot.removeAttribute('data-tqq-float')
      port.removeAttribute('data-tqq-scroll-end')
      list.removeAttribute('data-tqq-trailing')
      for (const k of ['left','right','bottom']) foot.style.removeProperty('--tqq-foot-'+k)
      port.style.removeProperty('--tqq-scroll-end')
      list.style.removeProperty('--tqq-trailing-size')
      bound=null
    }
    function bind() {
      const column=shell.closest('[data-tqq-conversation]')
      const area=column?.querySelector('.chat-msg-area')
      const list=area && currentList(area)
      if (!list || !shell.isConnected || !shell.hasAttribute('data-tqq-compose')) return clear()
      const foot=branch(column,shell)
      const port=viewportOf(list,area)
      if (!foot || foot.contains(area) || foot.querySelector('.group-info,.group-panel,.group-member-list')) return clear()
      if (bound?.foot===foot && bound.list===list && bound.port===port && bound.column===column) return
      clear()
      list.removeAttribute('data-tqq-trailing')
      const native=getComputedStyle(list)
      const padding=parseFloat(native.paddingBottom)||0
      const margin=parseFloat(native.marginBottom)||0
      const staticFrame=['','static'].includes(getComputedStyle(column).position) || column.hasAttribute('data-tqq-anchor')
      const set=(el,key,value)=>{
        const s=Math.round(value*2)/2+'px'
        if(el.style.getPropertyValue(key)!==s) el.style.setProperty(key,s)
      }
      function arrange() {
        if (bound?.observer!==observer) return
        if (!shell.isConnected || !list.isConnected || !column.contains(shell)) return clear()
        if (!shell.getBoundingClientRect().height || !column.getBoundingClientRect().width) return
        const oldEnd=port.scrollHeight-port.clientHeight
        const previousTop=port.scrollTop
        const wasAtEnd=bound.reserve!=null && port.clientHeight>0 && oldEnd>2 &&
          Math.abs(oldEnd-previousTop)<=2 && !readingHistory(list)
        if (staticFrame) mark(column,'data-tqq-floor','')
        mark(column,'data-tqq-overlay','')
        mark(foot,'data-tqq-float',foot===shell?'bar':'frame')
        const frame=column.getBoundingClientRect()
        const section=area.getBoundingClientRect()
        const clip=port.getBoundingClientRect()
        const left=Math.max(frame.left,section.left,clip.left)
        const right=Math.min(frame.right,section.right,clip.right)
        const bottom=Math.min(frame.bottom,section.bottom,clip.bottom)
        set(foot,'--tqq-foot-left',Math.max(0,left-frame.left-column.clientLeft))
        set(foot,'--tqq-foot-right',Math.max(0,frame.right-right))
        set(foot,'--tqq-foot-bottom',Math.max(0,frame.bottom-bottom))
        const box=shell.getBoundingClientRect()
        const inset=Math.max(0,Math.ceil(bottom-box.top)+6)
        const reserve=inset+bound.extra
        // ChatControllerView.inputShadowExtra is measured from the input
        // frame itself, without the extra 6px reserved for the last row.
        set(column,'--tqq-fade-height',Math.max(0,bottom-box.top)+24)
        set(column,'--tqq-fade-left',Math.max(0,left-frame.left-column.clientLeft))
        set(column,'--tqq-fade-right',Math.max(0,frame.right-right))
        set(column,'--tqq-fade-bottom',Math.max(0,frame.bottom-bottom))
        const positioned=list!==port && (port.matches('.ml-root,.ml-container') || getComputedStyle(list).position==='absolute' ||
          (list.firstElementChild && getComputedStyle(list.firstElementChild).position==='absolute'))
        mark(port,'data-tqq-scroll-end','')
        mark(list,'data-tqq-trailing',positioned?'margin':'padding')
        set(port,'--tqq-scroll-end',reserve)
        set(list,'--tqq-trailing-size',(positioned?margin:padding)+reserve)
        // Follow a pinned draft only by its own height delta, never by the
        // size of newly loaded history or a temporary empty viewport.
        if (wasAtEnd && reserve!==bound.reserve) {
          const delta=reserve-bound.reserve, end=port.scrollHeight-port.clientHeight
          if (Math.abs(end-oldEnd-delta)<=2) port.scrollTop=Math.max(0,Math.min(end,previousTop+delta))
        }
        bound.reserve=reserve
        if (jumpOwners.size || jumpHistory.size) placeJumps()
      }
      const observer=new ResizeObserver(arrange)
      bound={column,foot,list,port,observer,area,arrange,extra:0}
      jumpFooters.set(area,bound)
      for (const el of new Set([column,area,port,foot,shell])) observer.observe(el)
      arrange()
    }
    return {bind,clear}
  }

  function muteNotice(shell) {
    const ignore='.chat-func-bar,.resize-handler,.expression-panel,.sticker-panel,.expression-bar,.editor-wrap,.qq-msg-editor,.ProseMirror,[contenteditable],.reply-element,.quote,.file-element,input,textarea,[hidden],[aria-hidden="true"]'
    for (const child of shell.children) {
      if (child.matches(ignore) || child.style.display==='none' || child.querySelector('[contenteditable],.ProseMirror,textarea')) continue
      const notes=document.createTreeWalker(child,NodeFilter.SHOW_TEXT)
      while (notes.nextNode()) {
        const text=notes.currentNode
        if (text.length>90 || text.parentElement.closest(ignore)) continue
        const label=text.nodeValue.trim()
        if (/^(?:全员禁言|全体禁言|本群(?:已开启|正在)?全员禁言|你(?:已|当前)?被禁言|您(?:已|当前)?被禁言|禁言中|已被禁言|此群组不允许发送消息)/.test(label))
          return {child,all:/^全员禁言中[，, ]*仅群主和管理员可发言[。.]?$/.test(label) &&
            !child.querySelector('button,a,time,[role="button"],.countdown')}
      }
    }
  }

  function syncInputParent(shell) {
    const parent=shell.parentElement
    if (!parent) return
    mark(parent,'data-tqq-input-parent',parent.childElementCount===1?'only':'')
    const mode=shell.dataset.tqqCompose || (shell.querySelector('.ProseMirror') ? 'native' : null)
    mark(parent,'data-tqq-input-mode',mode)
  }

  function mountComposer(shell) {
    if (inputs.has(shell)) return inputs.get(shell).update()
    let pending=false
    const footer=mountFooter(shell)
    const toggle=document.createElement('button')
    toggle.type='button'
    toggle.setAttribute('data-tqq-attach','')
    toggle.title='附件与工具'
    toggle.setAttribute('aria-label',toggle.title)
    const reserved=document.createElement('button')
    reserved.type='button'
    reserved.setAttribute('data-tqq-tool','reserved')
    reserved.title='TechnoPhobia 快捷菜单'
    reserved.setAttribute('aria-label',reserved.title)
    reserved.setAttribute('aria-haspopup','dialog')
    reserved.addEventListener('click',event=>{
      event.stopPropagation()
      if (!reserved.isConnected || reserved.disabled || shell.dataset.tqqEnd!=='reserved') return
      reserved.dispatchEvent(new CustomEvent('telegraphium:reserved',{bubbles:true}))
    })
    let trayMotion
    function open(show,event) {
      trayMotion?.cancel()
      mark(shell,'data-tqq-tray',show?'open':null)
      toggle.setAttribute('aria-expanded',String(show))
      reserved.disabled=show
      if (show) {
        const tools=shell.querySelector('[data-tqq-tools]')
        if (tools) updateActionIcons(tools)
        trayMotion=openAttachmentMenu(tools,toggle,event)
      }
    }
    open(false)
    toggle.addEventListener('click',event=>open(!shell.hasAttribute('data-tqq-tray'),event))
    shell.addEventListener('keydown',event=>{
      if(event.key==='Escape' && shell.hasAttribute('data-tqq-tray')) {
        open(false)
        toggle.focus({preventScroll:true})
      }
    })
    shell.addEventListener('focusin',event=>{
      if (event.target.closest('.ProseMirror,[contenteditable="true"]')) open(false)
    })

    // A re-mounted editor can leave old grid flags on an ancestor that QQ
    // reuses as a different layout. Reconcile these attributes on each pass.
    let marked=[]
    function apply(next) {
      for (const [node,key] of marked) {
        if (!next.some(([el,attr])=>el===node && attr===key)) node.removeAttribute(key)
      }
      for (const [node,key,value=''] of next) mark(node,key,value)
      marked=next
      syncInputParent(shell)
    }
    // Some Mac builds are keyboard-only. This control can forward one
    // Enter only during an actual user click, never as an automatic retry.
    const enter=document.createElement('button')
    enter.type='button'
    enter.title='发送'
    enter.setAttribute('aria-label','发送')
    enter.setAttribute('data-tqq-enter','')
    enter.setAttribute('data-tqq-tool','send')
    let composing=false
    shell.addEventListener('compositionstart',()=>{composing=true},true)
    shell.addEventListener('compositionend',()=>{composing=false},true)
    enter.addEventListener('mousedown',event=>{if (event.button===0) event.preventDefault()})
    enter.addEventListener('click',event=>{
      if (!event.isTrusted || composing || !enter.isConnected || shell.dataset.tqqEnd!=='send' ||
          shell.hasAttribute('data-tqq-tray') || nativeSend(shell)) return
      const editor=shell.querySelector('[data-tqq-editor]')
      if (!editor?.isContentEditable || !editor.getClientRects().length ||
          (!firstGlyph(editor) && !editor.querySelector('img,video,[data-type="file"]'))) return
      event.stopPropagation()
      editor.focus({preventScroll:true})
      editor.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true}))
    })
    const control=toolSelector
    function paint() {
      pending=false
      const bar=shell.querySelector('.chat-func-bar')
      if (bar && shell.hasAttribute('data-tqq-tray')) updateActionIcons(bar)
      const tools=[],voice=[]
      for (const item of bar?.querySelectorAll(control) || []) {
        if (item.querySelector(control)) continue
        const kind=nativeTool(item)
        if (kind==='mic') voice.push([item,'data-tqq-voice'])
        else if (kind && !item.closest('[hidden],[aria-hidden="true"]')) tools.push([item,kind])
      }
      const editor=shell.querySelector('.ExEditor-qq-msg-editor.ProseMirror') ||
        shell.querySelector('.ProseMirror,.ExEditor-qq-msg-editor,[data-fq-part="editor"][contenteditable]')
      let dock=editor?.parentElement
      while (dock && dock!==shell && !dock.contains(bar)) dock=dock.parentElement
      const editorBox=dock && editor && branch(dock,editor)
      const toolBox=dock && bar && branch(dock,bar)
      if (!bar || !editor || !editorBox || !toolBox || editorBox===toolBox || editor.getAttribute('contenteditable')==='false') {
        draftOrigins.delete(shell)
        const notice=muteNotice(shell)
        open(false)
        toggle.remove()
        enter.remove()
        reserved.remove()
        if (notice) {
          const next=[[shell,'data-tqq-compose','muted'],[notice.child,'data-tqq-mute-label',notice.all?'all':'native'],...voice,...backgroundPath(shell)]
          if (bar && !notice.child.contains(bar)) next.push([branch(shell,bar),'data-tqq-mute-tools'])
          apply(next)
          footer.bind()
        } else {
          footer.clear()
          apply(voice)
        }
        return
      }
      const next=[[shell,'data-tqq-compose','compact'],[dock,'data-tqq-dock'],[editorBox,'data-tqq-field'],
                  [toolBox,'data-tqq-tools'],[editor,'data-tqq-editor'],...voice,...backgroundPath(shell)]
      if (dock!==shell) {
        for (let p=dock.parentElement;p && p!==shell;p=p.parentElement) next.push([p,'data-tqq-dock-wrap'])
      }
      for (let parent=editor.parentElement;parent!==dock;parent=parent.parentElement) next.push([parent,'data-tqq-editor-wrap'])
      for (const item of dock.children) {
        if (item!==toolBox && item!==editorBox && item!==toggle && item!==reserved && item!==enter && !item.matches('.expression-panel,.sticker-panel,[role="dialog"]')) {
          next.push([item,'data-tqq-extra'])
        }
      }
      if (toggle.parentElement!==dock) dock.append(toggle)

      // Project only individual native buttons. Never project a whole toolbar
      // group into the emoji slot just because its first icon is a smile.
      const kept=new Set([toolBox,bar])
      const found=new Set()
      const send=nativeSend(shell)
      if (send && dock.contains(send) && !bar.contains(send) && !editorBox.contains(send)) {
        tools.unshift([send,'send'])
        const outside=branch(dock,send)
        const extra=next.findIndex(([node,k])=>node===outside && k==='data-tqq-extra')
        if (extra>=0) next.splice(extra,1)
      }
      for (const [item,kind] of tools) {
        if (kind==='send' && item!==send) continue
        if (found.has(kind)) continue
        found.add(kind)
        next.push([item,'data-tqq-tool',kind])
        for(let node=item.parentElement;node && node!==dock;node=node.parentElement) kept.add(node)
      }
      for(const el of kept) next.push([el,'data-tqq-rail'])
      const rich=Array.from(shell.querySelectorAll('.reply-element,.reply-message__inner,.file-element,.quote,[data-fq-part="quote"],.ProseMirror img,.ProseMirror video,[data-type="file"]'))
        .some(el=>{
          if (bar.contains(el) || el.closest(draftDecoration+',.expression-panel,.sticker-panel') ||
              el.style.display==='none' || el.style.visibility==='hidden') return false
          if (el.matches('img[width="1"],img[height="1"]')) return false
          return el.matches('img,video,.file-element,[data-type="file"]') ||
            draftGlyph.test(el.textContent) || !!el.querySelector('img,video')
        })
      if (rich) next.push([shell,'data-tqq-rich'])
      // Do not copy any draft text. A media draft also enables QQ's send control.
      const nodes=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT)
      let draft=rich
      while(!draft && nodes.nextNode()) {
        const text=nodes.currentNode
        draft=draftGlyph.test(text.data) && !text.parentElement.closest(draftDecoration)
      }
      if (draft) {
        reserved.remove()
        if (!send && enter.parentElement!==dock) dock.append(enter)
        if (send) enter.remove()
        if (!send || found.has('send')) next.push([shell,'data-tqq-end','send'])
      } else {
        enter.remove()
        if (reserved.parentElement!==dock) dock.append(reserved)
        next.push([shell,'data-tqq-empty'],[shell,'data-tqq-end','reserved'])
      }
      if (found.has('emoji')) next.push([shell,'data-tqq-smile'])
      const previous=shell.dataset.tqqEnd
      apply(next)
      changeSendTool(shell,previous)
      footer.bind()
      const saved=draftOrigins.get(shell)
      if (draft && !pendingSend && motionAllowed() && (saved?.editor!==editor || saved.cleared)) {
        const source=sendSource(shell,editor)
        if (source) draftOrigins.set(shell,source)
      } else if (!draft && saved && !saved.cleared) {
        saved.cleared=performance.now()
        AbortSignal.timeout(1000).addEventListener('abort',()=>{
          if (draftOrigins.get(shell)===saved) draftOrigins.delete(shell)
        },{once:true})
      }
      if (!draft && pendingSend?.editor===editor) {
        const list=currentList(pendingSend.area),state=lists.get(list)
        if (state?.rows) matchSend(list,state)
      }
    }
    function update() {
      if(pending) return
      pending=true
      requestAnimationFrame(paint)
    }
    const changes=new MutationObserver(update)
    changes.observe(shell,{childList:true,subtree:true,characterData:true,attributes:true,
      attributeFilter:['data-fq-part','hidden','title','aria-label','aria-hidden','contenteditable','data-icon','data-name','href','xlink:href','class']})
    inputs.set(shell,{changes,update})
    paint()
  }

  // Choose the stylesheet at shell changes, not at every recycled message.
  // The old html:has([data-fq-region]) selectors invalidated the entire
  // transcript when the bridge annotated even one incoming subtree.
  // Resize the window chrome only when the native column changes width.
  // Keep QQ's buttons, drag targets and resizable contact list in their DOM.
  const searches=new WeakMap()
  function watchSearch(search) {
    if (searches.has(search)) return
    const owner=search.closest('.recent-contact,.contact')
    if (!owner) return
    let results,shown
    const flags=new MutationObserver(update)
    function update() {
      const next=search.querySelector(':scope > .search-content')
      if (next!==results) {
        flags.disconnect()
        results=next
        if (results) flags.observe(results,{attributes:true,attributeFilter:['hidden','aria-hidden','style']})
      }
      const open=!!results && !results.hidden && results.getAttribute('aria-hidden')!=='true' && results.style.display!=='none'
      mark(owner,'data-tqq-search-open',open?'':null)
      if (shown!==undefined && shown!==open && motionAllowed()) {
        // PeersListController shows the result surface once, not per query.
        if (open) {
          motion(results,{opacity:[0,1]},{duration:250,easing:'ease-out'})
          motion(results,{scale:[1.05,1],translate:['0 15px','0 0']},{duration:400,easing:searchCurve})
        } else {
          const rows=owner.querySelector(':scope > .list-toggler,:scope > .recent-contact-list,:scope > .contact-layout__content-area')
          if (rows) motion(rows,{opacity:[0,1]},{duration:200,easing:'ease-out'})
        }
      }
      shown=open
    }
    const observer=new MutationObserver(update)
    observer.observe(search,{childList:true})
    searches.set(search,observer)
    update()
  }

  // A single out-of-flow thumb follows whichever native view receives
  // the scroll. QQ keeps ownership of the list, wheel and virtual rows.
  function inboxThumb(aside) {
    if (!aside.animate) return ()=>{}
    const thumb=document.createElement('div')
    thumb.setAttribute('data-tqq-scroll-thumb','')
    thumb.setAttribute('aria-hidden','true')
    thumb.hidden=true
    mark(aside,'data-tqq-overlay-scroll','')
    let port,frame=0,quiet=0,fade,drag,range,travel,origin
    // A scroll burst only moves the thumb. Wait for a quiet frame before
    // starting the fade so continuous scrolling never seeks the animation.
    function disappear() {
      quiet=0
      if (frame || drag || thumb.hidden) return
      if (!fade) {
        fade=thumb.animate([{opacity:1},{opacity:0}],{delay:316,duration:187})
        fade.onfinish=()=>{if (!drag && fade.playState==='finished') thumb.hidden=true}
      } else fade.play()
    }
    function paint() {
      frame=0
      if (!port?.isConnected || !aside.contains(port)) { thumb.hidden=true;return }
      const h=port.clientHeight,extent=port.scrollHeight
      range=extent-h
      if (range<=1 || h<40) {thumb.hidden=true;return}
      if (thumb.hidden || origin==null) origin=port.getBoundingClientRect().top-aside.getBoundingClientRect().top-aside.clientTop
      const size=Math.min(h-12,Math.max(30,Math.round((h-12)*h/extent)))
      travel=h-12-size
      const y=Math.round(origin+4+travel*Math.min(1,Math.max(0,port.scrollTop/range)))
      if (!thumb.isConnected) aside.append(thumb)
      if (thumb.style.height!==size+'px') thumb.style.height=size+'px'
      const transform='translateY('+y+'px)'
      if (thumb.style.transform!==transform) thumb.style.transform=transform
      if (thumb.hidden) thumb.hidden=false
      if (!drag) quiet=requestAnimationFrame(disappear)
    }
    function scroll(event) {
      const next=event.target
      if (!next.matches?.('.recent-contact .recent-contact-list,.recent-contact .list-toggler') ||
          !document.documentElement.hasAttribute('data-tqq-desktop') || innerWidth<650 || innerHeight<420) return
      if (next!==port) {port=next;origin=null}
      if (quiet) {cancelAnimationFrame(quiet);quiet=0}
      if (fade && fade.playState!=='idle') fade.cancel()
      if (!frame) frame=requestAnimationFrame(paint)
    }
    aside.addEventListener('scroll',scroll,{capture:true,passive:true})
    thumb.addEventListener('wheel',event=>{
      if (port && !event.ctrlKey && !event.metaKey) port.scrollTop+=event.deltaY
    },{passive:true})
    thumb.addEventListener('pointerdown',event=>{
      if (event.button!==0 || !port || !travel) return
      event.preventDefault()
      thumb.setPointerCapture(event.pointerId)
      drag={y:event.clientY,top:port.scrollTop}
      if (quiet) {cancelAnimationFrame(quiet);quiet=0}
      fade?.cancel()
    })
    thumb.addEventListener('pointermove',event=>{
      if (drag && travel) port.scrollTop=drag.top+(event.clientY-drag.y)*range/travel
    })
    thumb.addEventListener('lostpointercapture',()=>{drag=null;disappear()})
    return ()=>{
      aside.removeEventListener('scroll',scroll,true)
      if (frame) cancelAnimationFrame(frame)
      if (quiet) cancelAnimationFrame(quiet)
      fade?.cancel()
      thumb.remove()
      mark(aside,'data-tqq-overlay-scroll',null)
    }
  }


  // Telegram macOS TabBarView. This is a local selection preview only.
  // QQ's navigation, phone controls and account actions stay on their own nodes.
  function floatingTabs(aside,profile,rail) {
    const bar=document.createElement('div')
    bar.setAttribute('data-tqq-float-tabs','')
    bar.setAttribute('role','group')
    bar.setAttribute('aria-label','底部导航预览')
    bar.style.setProperty('--tqq-tab-spring',searchCurve)
    const tabs=['联系人','通话','聊天','我的'].map(label=>{
      const tab=document.createElement('button')
      tab.type='button'
      tab.setAttribute('aria-label',label)
      tab.setAttribute('data-tqq-float-tab',label)
      bar.append(tab)
      return tab
    })
    const face=tabs[3]
    function account() {
      // Reuse the visible account artwork and QQ's own badge, never a row's.
      const avatar=profile.querySelector('.user-profile-card__avatar,.avatar,.avatar-native')
      const img=avatar?.matches('img')?avatar:avatar?.querySelector('img')
      const url=img?.currentSrc || img?.src
      const background=avatar && getComputedStyle(avatar.querySelector('.avatar,.avatar-native') || avatar).backgroundImage
      const image=url ? 'url('+JSON.stringify(url)+')' : background
      if (image && image!=='none') face.style.setProperty('--tqq-face',image)
      else face.style.removeProperty('--tqq-face')
      mark(face,'data-tqq-has-face',image && image!=='none'?'':null)
      const badge=profile.querySelector('.q-badge-num,.unread-count') ||
        rail.querySelector('[data-tqq-nav-caption="所有聊天"] :is(.q-badge-num,.unread-count)')
      const count=badge?.textContent.trim()
      mark(face,'data-tqq-count',/^[1-9]\d{0,3}\+?$/.test(count)?count:null)
    }
    const changes=new MutationObserver(account)
    changes.observe(profile,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['src','style','class']})
    changes.observe(rail,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-tqq-nav-caption']})
    account()
    let page,selected=0,shown,gesture,animation
    function show(position) {
      bar.style.setProperty('--tqq-tab-position',position)
      const index=Math.round(position)
      if (shown===index) return
      const frames=[35,42,37,0][index]
      animation?.cancel()
      if (shown!=null && frames && motionAllowed()) {
        animation=motion(tabs[index],{maskPosition:['0% 0px','100% 0px']},
          {duration:frames*1000/60,easing:'steps('+frames+', jump-none)',pseudoElement:'::before'})
      }
      shown=index
      tabs.forEach((tab,i)=>mark(tab,'aria-pressed',String(i===index)))
    }
    function settle(index) {
      gesture=null
      selected=index
      bar.removeAttribute('data-lifted')
      bar.removeAttribute('data-dragging')
      show(index)
    }
    const cancel=()=>{if (gesture) settle(selected)}
    bar.onpointerdown=e=>{
      const index=tabs.indexOf(e.target)
      if (index<0 || e.button!==0 || !e.isPrimary) return
      bar.setPointerCapture(e.pointerId)
      gesture={x:e.clientX,index,width:e.target.getBoundingClientRect().width,position:index}
      bar.setAttribute('data-lifted','')
      show(index)
    }
    bar.onpointermove=e=>{
      if (!gesture || !e.isPrimary) return
      const dx=e.clientX-gesture.x
      if (Math.abs(dx)<3 && !bar.hasAttribute('data-dragging')) return
      mark(bar,'data-dragging','')
      gesture.position=Math.min(3,Math.max(0,gesture.index+dx/gesture.width))
      show(gesture.position)
    }
    bar.onpointerup=e=>{if (gesture && e.isPrimary) settle(Math.round(gesture.position))}
    bar.onlostpointercapture=bar.onpointercancel=cancel
    bar.onkeydown=e=>{if (e.key==='Escape') cancel()}
    bar.onclick=e=>{
      const index=tabs.indexOf(e.target)
      if (index>=0 && !e.detail) settle(index)
    }
    window.addEventListener('blur',cancel)
    return {
      sync(current) {
        if (page!==current) {
          page=current
          settle(page==='聊天'?2:0)
        }
        if (bar.parentElement!==aside) aside.append(bar)
      },
      dispose() {
        changes.disconnect()
        window.removeEventListener('blur',cancel)
        animation?.cancel()
        bar.remove()
      }
    }
  }

  let desktop
  const tabPages=new WeakMap()
  function selectTab(rail,page) {
    mark(rail,'data-tqq-nav-page',page)
    const last=tabPages.get(rail)
    if (last?.page===page) return
    last?.animation?.cancel()
    const tab={page}
    tabPages.set(rail,tab)
    if (!last || !motionAllowed() || !document.documentElement.hasAttribute('data-tqq-desktop')) return
    const chat=page==='聊天'
    const icon=rail.querySelector('[data-tqq-nav-caption="'+(chat?'所有聊天':'联系人')+'"]')
    const frames=chat?37:35
    if (icon) tab.animation=motion(icon,{maskPosition:['0% 0px','100% 0px']},
      {duration:frames*1000/60,easing:'steps('+frames+', jump-none)',pseudoElement:'::before'})
  }
  // Focus QQ's own search input. QQ still owns typing, results and Escape.
  document.addEventListener('keydown',event=>{
    if (!event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.isComposing ||
        event.defaultPrevented || event.key?.toLowerCase()!=='k' || !desktop ||
        !document.documentElement.hasAttribute('data-tqq-desktop')) return
    const field=desktop.aside.querySelector('.main-search__search-input input') ||
      desktop.aside.querySelector('.contact-top-bar :is(input[type="search"],.search-content input)')
    if (!field || field.disabled || !field.getClientRects().length) return
    event.preventDefault()
    field.focus()
  })
  function syncDesktop() {
    const rail=document.querySelector('.global-container .container-sidebar.sidebar')
    const frame=rail?.closest('.global-container')
    const content=rail?.closest('.container-content')
    const aside=content?.querySelector('.two-col-layout__aside')
    const top=frame?.querySelector('.topbar-content')
    const band=top && branch(frame,top)
    const profile=top?.querySelector('.topbar-profile')
    const controls=document.querySelector('.window-title-bar--app.window-title-bar--mac.window-title-bar--ghost')
    aside?.querySelectorAll('.main-search').forEach(watchSearch)
    const page=aside?.querySelector('.recent-contact') ? '聊天' : '联系人'
    if (desktop && desktop.top===top) {
      mark(top,'data-tqq-page-name',page)
      if (desktop.aside===aside && aside) {
        selectTab(desktop.rail,page)
        desktop.tabs.sync(page)
      }
    }
    if (desktop && desktop.aside===aside && desktop.top===top && desktop.profile===profile && desktop.rail===rail && desktop.controls===controls) return
    desktop?.dispose()
    desktop=null
    if (!aside || !band || !controls || band.contains(rail) || !profile ||
        !rail.querySelector('.sidebar-nav') || typeof ResizeObserver!=='function') return
    const labels=new Map([['消息','所有聊天'],['聊天','所有聊天'],['联系人','联系人'],['空间','空间'],['QQ空间','空间'],['更多','更多']])
    const buttons='.sidebar__nav .nav-item,.sidebar__nav .nav-item-activator'
    const shortcuts='.func-menu__item_wrap,.func-menu__item,.sidebar__lower :is(.tab-item,button,[role="button"]),.sidebar__menu :is(.tab-item,button,[role="button"])'
    const hideShortcut=/(?:^|[\s#_-])(?:qq[-_ ]?mail|mail|email|envelope|mobile|mobile[-_ ]?phone|my[-_ ]?phone|phone|(?:qq)?邮箱|邮件|(?:我的)?手机(?:文件助手|管理|传文件)?|手机和电脑互传)(?=$|[\s_，,（(-]|\d)/i
    // QQ can replace a button or turn its accessible label into a count.
    // Match fixed action names only. A badge is not an action label.
    let previous=[]
    const actionLabel=value=>{
      if (!value) return
      const name=value.trim().match(/^(所有聊天|消息|聊天|联系人|QQ空间|空间|更多)(?=$|[\s\d+，,：:。·（(【\[]|未读|有\d)/)?.[1]
      if (name) return name==='所有聊天' ? name : labels.get(name)
      if (/^\s*\d+\+?\s*条(?:未读|新)消息\s*$/.test(value)) return '所有聊天'
    }
    function labelButtons() {
      // Hide the entire shortcut including its unread dot, never by item index.
      for (const item of rail.querySelectorAll(shortcuts)) {
        if (item.parentElement.closest(shortcuts)) continue
        const hidden=[item,...item.querySelectorAll('[aria-label],[title],[data-name],[data-icon],use')].some(el=>
          ['title','aria-label','data-name','data-icon','href','xlink:href','class'].some(k=>hideShortcut.test(el.getAttribute(k)||'')))
        mark(item,'data-tqq-hidden-shortcut',hidden?'':null)
      }
      const items=[]
      for (const el of rail.querySelectorAll(buttons)) {
        if (el.parentElement.closest(buttons)) mark(el,'data-tqq-nav-caption',null)
        else items.push(el)
      }
      const next=items.map((el,i)=>{
        let caption
        for (const target of [el,...el.querySelectorAll('[aria-label],[title]')]) {
          if (target.closest('.q-badge-sub,.unread-count,.q-badge-num')) continue
          caption=actionLabel(target.getAttribute('aria-label')) || actionLabel(target.getAttribute('title'))
          if (caption) break
        }
        if (!caption && el.classList.contains('nav-item-more')) caption='更多'
        if (!caption && (el.querySelector('.q-badge-sub,.q-badge-dot,.q-badge-num,.unread-count') ||
            (!el.getAttribute('aria-label') && !el.title))) {
          caption=el.dataset.tqqNavCaption || (items.length===previous.length && previous[i])
        }
        mark(el,'data-tqq-nav-caption',caption || null)
        return caption
      })
      if (next.length) previous=next
    }
    const navChanges=new MutationObserver(labelButtons)
    navChanges.observe(rail,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-label','title','data-icon','data-name','href','xlink:href']})
    labelButtons()
    const html=document.documentElement
    const resize=new ResizeObserver(entries=>{
      for (const entry of entries) {
        if (!aside.isConnected || desktop?.aside!==aside) return
        const width=entry.borderBoxSize?.[0]?.inlineSize ?? entry.contentRect?.width
        if (!Number.isFinite(width)) return
        const value=Math.round(width)+'px'
        if (html.style.getPropertyValue('--tqq-list-width')!==value) html.style.setProperty('--tqq-list-width',value)
        // Reserve four 32px targets and the insets. QQ's two-column list
        // can be 206px while the member panel is open.
        mark(html,'data-tqq-desktop',width>=160 ? '' : null)
      }
    })
    mark(top,'data-tqq-page-name',page)
    selectTab(rail,page)
    mark(band,'data-tqq-window-band','')
    mark(aside,'data-tqq-window-list','')
    mark(controls,'data-tqq-window-controls','')
    resize.observe(aside)
    const removeThumb=inboxThumb(aside)
    const tabs=floatingTabs(aside,profile,rail)
    tabs.sync(page)
    const events=['pointerenter','pointerleave','focusin','focusout']
    let hovered=profile.matches(':hover'), focused=profile.contains(document.activeElement)
    function profileState(event) {
      if (event?.type==='pointerenter') hovered=true
      if (event?.type==='pointerleave') hovered=false
      if (event?.type==='focusin') focused=true
      if (event?.type==='focusout') focused=profile.contains(event.relatedTarget)
      for (const node of [aside,top]) mark(node,'data-tqq-profile-open',hovered || focused ? '' : null)
    }
    for (const type of events) profile.addEventListener(type,profileState)
    profileState()
    desktop={rail,aside,top,controls,profile,tabs,dispose(){
      removeThumb()
      tabs.dispose()
      for (const type of events) profile.removeEventListener(type,profileState)
      for (const node of [aside,top]) mark(node,'data-tqq-profile-open',null)
      resize.disconnect()
      navChanges.disconnect()
      for (const el of rail.querySelectorAll('[data-tqq-hidden-shortcut]')) el.removeAttribute('data-tqq-hidden-shortcut')
      for (const el of rail.querySelectorAll('[data-tqq-nav-caption]')) mark(el,'data-tqq-nav-caption',null)
      mark(top,'data-tqq-page-name',null)
      mark(rail,'data-tqq-nav-page',null)
      mark(band,'data-tqq-window-band',null)
      mark(aside,'data-tqq-window-list',null)
      mark(controls,'data-tqq-window-controls',null)
      html.style.removeProperty('--tqq-list-width')
      mark(html,'data-tqq-desktop',null)
    }}
  }


  // QQ mounts the merged-forward viewer as #app.forward > #ml-root,
  // outside the normal chat panel. Reuse its native virtual list and the
  // existing bubble rules. Never change the classes of an individual row.
  let recordView
  function syncRecordView() {
    const app=document.getElementById('app')
    const route=/^#\/(forward|record)(?:[/?]|$)/i.exec(window.location.hash)?.[1]
    const viewer=app && (route || app.matches('.forward,.record')) && !app.querySelector('.two-col-layout__aside,.chat-input-area')
    const list=viewer && app.querySelector(LIST)
    const area=viewer && (list?.closest('.chat-msg-area') || app.querySelector('#ml-root,.ml-root') ||
      list?.parentElement || app.querySelector('.record-msg-list'))
    if (recordView && (recordView.area!==area || recordView.app!==app)) {
      const old=recordView
      recordView=null
      old.app.removeAttribute('data-tqq-record-window')
      old.area.removeAttribute('data-tqq-record-area')
      if (old.alias) old.area.classList.remove('chat-msg-area')
      if (!old.region && old.area.dataset.fqRegion==='message-area') old.area.removeAttribute('data-fq-region')
    }
    if (!area) return
    recordView ||= {app,area,alias:!area.classList.contains('chat-msg-area'),region:area.dataset.fqRegion}
    mark(app,'data-tqq-record-window',route?.toLowerCase() || (app.matches('.forward')?'forward':'record'))
    mark(area,'data-tqq-record-area','')
    if (recordView.alias && !area.classList.contains('chat-msg-area')) area.classList.add('chat-msg-area')
  }
  const shellSelector='.container-sidebar,.sidebar-nav,.topbar-content,.topbar-profile,.window-title-bar--app,.recent-contact,.two-col-layout__aside,.chat-msg-area,.contact-layout,.chat-input-area,.chat-header,.message-panel,[data-fq-region="main-layout"],[data-fq-region="message-area"],[data-fq-region="contact-list"],#app.forward,#app.record,#ml-root,.ml-root,.record-msg-list'
  const nativeLayout=[
    '.two-col-layout__aside','.chat-msg-area:not([data-fq-region="message-list"])',
    '.chat-input-area .chat-func-bar','.chat-header .chat-header__title','.contact-layout',
    ...['chat-header','input-area','group-panel','session-item','nav-bar'].map(key=>
      `[data-fq-region="${key}"] [data-fq-region="${key}"]`)
  ].join(',')
  const changesShell=node=>node.nodeType===1 && !node.classList.contains('ml-list') &&
    (node.matches(shellSelector) || (node.childElementCount && node.querySelector(shellSelector)))
  let shells=new Set(),inputParents=new Set()
  function syncLayout() {
    const html=document.documentElement
    syncRecordView()
    const marked=html.hasAttribute('data-fq-theme-runtime') || document.querySelector('[data-fq-region]')
    // Keep two distinct keys. In particular, no flat-layout ancestor can
    // match while scrolling a native page, even before checking its value.
    const native=recordView || (marked && document.querySelector(nativeLayout))
    mark(html,'data-tqq-native',native ? '' : null)
    mark(html,'data-tqq-flat',marked && !native ? '' : null)
    syncDesktop()
    const hosts=new Set(),parents=new Set()
    for (const area of document.getElementsByClassName('chat-msg-area')) {
      for (const selector of ['.aio','.two-col-layout','.message-panel']) {
        const host=area.closest(selector)
        if (host) hosts.add(host)
      }
    }
    for (const shell of document.getElementsByClassName('chat-input-area')) {
      if (shell.parentElement) parents.add(shell.parentElement)
      syncInputParent(shell)
    }
    for (const host of shells) if (!hosts.has(host)) mark(host,'data-tqq-chat-host',null)
    for (const host of hosts) if (!shells.has(host)) mark(host,'data-tqq-chat-host','')
    for (const parent of inputParents) if (!parents.has(parent)) {
      mark(parent,'data-tqq-input-parent',null)
      mark(parent,'data-tqq-input-mode',null)
    }
    shells=hosts
    inputParents=parents
  }

  function findChatUI(node) {
    if (!node.classList.contains('ml-list')) {
      if (node.matches(jumpSelector)) watchJump(node)
      if (node.childElementCount) node.querySelectorAll(jumpSelector).forEach(watchJump)
    }
    if(node.matches('.chat-input-area')) mountComposer(node)
    if (!node.classList.contains('ml-list')) node.querySelectorAll('.chat-input-area').forEach(mountComposer)
    if(node.matches('.chat-header,.chat-msg-area,.ml-list') || node.querySelector('.chat-header,.chat-msg-area,.ml-list')) {
      const frame=node.closest('.two-col-layout,[data-fq-region="main-layout"]') || node.closest('.message-panel,.aio') || node
      frame.querySelectorAll('.chat-msg-area').forEach(mountHeader)
      frame.querySelectorAll('.chat-input-area').forEach(mountComposer)
    }
  }

  function findLists(node) {
    if (node.nodeType !== 1) return
    if (node.classList.contains('ml-list')) {
      if (!node.closest(AREA) && node.closest('#app.forward,#app.record')) syncLayout()
      watch(node)
      findChatUI(node)
      return
    }
    findDirectory(node)
    if (node.matches(SESSIONS)) watchSessions(node)
    node.querySelectorAll(SESSIONS).forEach(watchSessions)
    const roots = LIST + ', ' + MEMBERS
    if (node.matches(roots)) watch(node)
    node.querySelectorAll(roots).forEach(watch)
    // Header and footer measurements follow the initial row writes.
    findChatUI(node)
  }
  syncLayout()
  findLists(document.documentElement)
  window.addEventListener('hashchange',()=>{
    if (!recordView && !/^#\/(?:forward|record)(?:[/?]|$)/i.test(window.location.hash)) return
    syncLayout()
    if (recordView) findLists(recordView.area)
  })
  new MutationObserver(records => {
    if (!window.document?.documentElement) return
    for (const [box,f] of textFlights) {
      if (!box.isConnected || box.closest('[hidden],[aria-hidden="true"]') || !f.list.contains(box)) stopTextFlight(box,'消息节点已更换')
    }
    if (flight && (!flight.box.isConnected || flight.box.closest('[hidden],[aria-hidden="true"]'))) stopFlight()
    let layoutChanged=false
    const added=[]
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.attributeName==='hidden' || record.attributeName==='aria-hidden') {
          if (record.target.hidden || record.target.getAttribute('aria-hidden')==='true') {
            for (const history of jumpHistory.values())
              if (history.date && record.target.contains(history.list)) clearScrollDate(history)
          }
          const area=record.target.closest('.chat-msg-area')
          if (area && (record.target.classList.contains('ml-list') || record.target.getElementsByClassName('ml-list').length)) {
            mountHeader(area)
            const panel=panelOf(area)
            const list=currentList(area)
            if (list) updateFace(list)
            scheduleHeading(panel)
            panel?.querySelectorAll('.chat-input-area').forEach(mountComposer)
          }
          continue
        }
        if (record.attributeName==='data-account-id') {
          const panel=panelOf(record.target)
          const panels=panel ? [panel] : record.target.querySelectorAll(PANEL)
          for (const item of panels) {
            const view=sessionViews.get(item)
            if (view) checkSessionAccount(item,view)
          }
        }
        if (record.target.closest(SESSIONS)) continue
        const list = record.target.closest(LIST)
        // Row-level flags belong to the list's observer. Only a change to
        // the conversation itself may invalidate the whole list.
        if (list===record.target) schedule(list)
        else if (!list) record.target.querySelectorAll(LIST).forEach(schedule)
        if (!list || list===record.target) scheduleHeading(panelOf(record.target))
        continue
      }
      if (record.target.nodeType===1 && record.target.closest(LIST+', '+SESSIONS+', '+MEMBERS)) continue
      if (jumpHistory.size && record.removedNodes.length) {
        for (const [area,entry] of jumpHistory) if (!area.isConnected || !entry.list.isConnected) clearHistoryJump(area)
      }
      if (jumpOwners.size && record.removedNodes.length) {
        for (const [host,slot] of jumpOwners) if (!host.isConnected) slot.dispose()
      }
      if (record.target.closest?.('.chat-header__contact-name,.chat-header__title')) {
        if ([...record.addedNodes,...record.removedNodes].every(n=>n.hasAttribute?.('data-tqq-group-icon') ||
            n.hasAttribute?.('data-tqq-peer-icon') || n.hasAttribute?.('data-tqq-group-initial'))) continue
        scheduleHeading(panelOf(record.target))
        const view=sessionViews.get(panelOf(record.target))
        if (view?.list) updateFace(view.list)
      }
      for (const node of record.addedNodes) {
        if (node.nodeType!==1 || !node.isConnected) continue
        if (!layoutChanged && changesShell(node)) layoutChanged=true
        added.push(node)
      }
      for (const node of record.removedNodes) {
        if (!layoutChanged && changesShell(node)) layoutChanged=true
        if (node.nodeType === 1 && (node.matches(MEMBERS) || node.querySelector(MEMBERS))) refreshPanel(panelOf(record.target))
      }
    }
    if (layoutChanged) syncLayout()
    for (const node of added) findLists(node)
  }).observe(document.documentElement, { childList: true, subtree: true, attributes:true,
    attributeFilter:['hidden','aria-hidden','data-fq-chat-type','data-chat-type','data-fq-conversation-type','data-peer-type','data-account-id','data-fq-group-key','data-peer-uid','data-chat-id','data-group-id'] })
})()
//# sourceURL=telegraphium-display.js

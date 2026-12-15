// telegraphium · ForgeQQ display helpers. All state is local to the current view.
// Never move a row or change its content. One local lens for the header.
(() => {
  'use strict'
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
      hasClass(node, /(?:^|\s)(?:group-member-item|message-container|ml-item)(?:\s|$)/)
    const decode = value => names.get(String(value).trim().toLowerCase()) || 'unknown'

    function getGroupRole(element) {
      if (!element || typeof element.getAttribute !== 'function') return 'unknown'
      let owner = null
      for (let node = element; node?.getAttribute; node = node.parentElement) {
        if (quote(node)) return 'unknown'
        if (!owner && scope(node)) owner = node
      }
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
        const dedicated = hasClass(node, /(?:^|\s)(?:group-member-role|member-role)(?:\s|$)/)
        if (dedicated || part(node) === 'group-role' || hasClass(node, /(?:^|\s)group-member-label(?:\s|$)/)) {
          for (const key of ['aria-label', 'title']) {
            const label = attr(node, key)
            if (label && decode(label) !== 'unknown') claim(label)
          }
          if (dedicated && decode(node.textContent) !== 'unknown') claim(node.textContent)
          if (hasClass(node, /(?:^|\s)group-member-label--owner(?:\s|$)/)) claim('owner')
          if (hasClass(node, /(?:^|\s)group-member-label--admin(?:\s|$)/)) claim('admin')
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
  }


  function sender(box, row, header) {
    const avatar = header ? header.avatar : box.querySelector('.avatar-span,.avatar-native,.message-container__avatar,.group-member-avatar,[data-fq-part="avatar"]')
    const name = header ? header.name : box.querySelector('.user-name,.message-container__sender-name,.group-member-name,[data-fq-part="sender-name"]')
    const label = name?.querySelector('.nickname, .user-name__text, .text-ellipsis:not(.group-member-label,.user-title)')
    const directName = name?.firstChild?.nodeType===3 && name.firstChild.nodeValue.trim() ? name.firstChild : name
    const nick = (label || directName)?.textContent.trim()
    const face = avatar?.querySelector('.avatar-native,.message-container__avatar') || avatar
    const image = avatar?.matches('img') ? avatar : avatar?.querySelector('img:not(.avatar-pendant,.avatar-decoration)')
    const key = row.dataset.fqSenderKey || box.dataset.fqSenderKey || row.dataset.senderId || avatar?.dataset.uid || avatar?.dataset.uin || face?.dataset.uid || face?.dataset.uin
    const alt = avatar?.getAttribute('aria-label')?.trim() || face?.getAttribute('aria-label')?.trim()
    const src = image?.getAttribute('src') || image?.currentSrc || face?.style.backgroundImage ||
      avatar?.style.backgroundImage || face?.querySelector('[style*="background-image"]')?.style.backgroundImage
    return { key, nick, src, alt, image }
  }

  // Roles come from marked UI fields only. A nickname, message, quote,
  // honour or level named "管理员" is not evidence of a role.
  const PANEL = '.two-col-layout, .message-panel, [data-fq-region="main-layout"]'
  const MEMBERS = '.group-member-list, .group-panel .group-members'
  const {getGroupRole} = themeRoles.ForgeQQThemeRoles
  function identityKey(person) {
    if (person.key && person.key !== '0') return 'k:' + person.key
    if (person.nick && person.src && person.src !== 'none') return 'a:' + person.nick + '\n' + person.src
    return null
  }

  function visibleRoles(list, state) {
    const roles = new Map()
    state.members=[]
    const panel = panelOf(list)
    if (!panel || panel.querySelectorAll('.chat-msg-area .ml-list').length > 1) return roles
    const rosters = [...panel.querySelectorAll(MEMBERS)].filter(e => !e.hidden && e.getClientRects().length)
    if (rosters.length !== 1) return roles
    for (const member of rosters[0].querySelectorAll('.group-member-item, [data-fq-part="group-member"]')) {
      const person = sender(member,member)
      state.members.push(person)
      const key = identityKey(person)
      if (!key) continue
      const role = getGroupRole(member)
      roles.set(key, roles.has(key) ? null : role)
    }
    return roles
  }

  function labelFor(row, box, person, roles, name) {
    const badge = name?.querySelector(':scope > :is(.group-member-label,.member-role,[data-fq-part="group-role"]):not(.group-title,.user-title,[data-fq-part="group-title"])')
    const text = badge?.textContent.trim()
    const plain = text === '管理员' || text === '群主'
    const declared = row.hasAttribute('data-fq-role') || box.hasAttribute('data-fq-role') ||
      name?.matches('[data-fq-role],[data-fq-role-title]') || name?.querySelector('[data-fq-role],[data-fq-role-title]')
    const direct = badge || declared || box.hasAttribute('data-fq-role-title') || row.hasAttribute('data-fq-role-title') ? getGroupRole(row) : 'unknown'
    const actual = direct === 'unknown' && !declared ? roles.get(identityKey(person)) : direct
    const role = actual === 'admin' || actual === 'owner' ? actual : 'neutral'
    return { badge, plain, role }
  }

  function mark(node, attr, value) {
    if (node.getAttribute(attr) === value) return
    // Presence-only CSS attributes use an empty string. Only null clears a flag.
    if (value != null) node.setAttribute(attr, value)
    else node.removeAttribute(attr)
  }


  // Read only this row's time metadata. Never infer a clock from message
  // text, quotes, the last divider, a message ID or the local wall clock.
  const TIME = '.only-time,.message-time,.msg-time,.message__time,.message-container__time,.timestamp,time,[data-fq-part="message-time"]'
  const SEPARATOR = '.message__timestamp,[data-fq-part="time-divider"]'
  const TYPE = '[data-fq-chat-type],[data-chat-type],[data-fq-conversation-type]'
  const pad = n => String(n).padStart(2, '0')

  function readTime(value) {
    const raw = typeof value==='string' && value.trim().replace(/^(?:发送时间|消息时间|时间)\s*[:：]?\s*/,'')
    if (!raw) return
    const unix = /^\d{10}(?:\d{3})?$/.test(raw)
    if (unix || /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)?$/.test(raw)) {
      const d = new Date(unix ? Number(raw) * (raw.length === 10 ? 1000 : 1) : raw)
      if (!isNaN(d.getTime())) return { day: d.toDateString(), time: d.getTime() / 1000,
        label: pad(d.getHours()) + ':' + pad(d.getMinutes()) }
      return
    }
    const m = raw.match(/^(?:(今天|昨天|前天|(?:\d{4}[-/年])?\d{1,2}[-/月]\d{1,2}日?)\s+)?([01]?\d|2[0-3])[:：]([0-5]\d)(?:[:：]([0-5]\d))?$/)
    if (m) return { day: m[1], time: Number(m[2])*3600 + Number(m[3])*60 + Number(m[4] || 0), label: pad(m[2])+':'+m[3] }
  }

  function timeOf(node) {
    if (!node) return
    return readTime(node.getAttribute('data-msg-time')) || readTime(node.getAttribute('data-message-time')) || readTime(node.getAttribute('data-fq-message-time')) ||
      readTime(node.getAttribute('datetime')) || readTime(node.getAttribute('title')) ||
      readTime(node.getAttribute('aria-label')) || readTime(node.textContent)
  }

  function clock(info, previous) {
    const {el:row,box,name,wrapper,payload,divider}=info
    const id = row.getAttribute('data-msg-id') || row.getAttribute('data-message-id') || row.getAttribute('data-msgid') ||
      box.getAttribute('data-msg-id') || row.id.match(/^(?:ml-item-|msg-)\d+$/)?.[0]
    info.id = id && id!=='0' ? id : null
    let stamp
    for (const node of [row,box,wrapper,payload,box.parentElement,box.parentElement?.parentElement]) {
      if (!node || (node!==row && !row.contains(node))) continue
      stamp = readTime(node.getAttribute('data-msg-time')) || readTime(node.getAttribute('data-message-time')) ||
        readTime(node.getAttribute('data-fq-message-time')) || readTime(node.getAttribute('data-timestamp'))
      if (stamp) break
    }
    // QQ also renders an unclassified "MM-DD HH:mm:ss" next to the sender.
    // Do not accept a nickname, an honor or an arbitrary clock in the payload.
    if (!stamp) {
      const title = box.getAttribute('title') || row.getAttribute('title')
      if (title && /\d[-/年]\d/.test(title)) stamp=readTime(title)
    }
    let native = row.querySelector(TIME)
    if (native?.closest(SEPARATOR+', .msg-content-container,.reply-element,[data-fq-part="quote"],.message-tips')) native=null
    if (!native && name) {
      for (const child of name.children) {
        if (child.matches('.time,[data-msg-time],[data-message-time],[data-fq-message-time],[datetime]') &&
            !child.matches('.nickname,.user-name__text,.group-member-label,.user-title,.group-title')) {
          native=child
          break
        }
        if (!child.firstElementChild && !child.matches('.nickname,.text-ellipsis,.user-name__text,.group-member-label,.user-title,.group-title,[data-fq-part="group-title"]') &&
            /^\s*(?:\d{4}[-/])?\d\d?[-/]\d\d?\s+\d\d?[:：]\d\d[:：]\d\d\s*$/.test(child.textContent)) {
          native=child
          break
        }
      }
    }
    const extra=native && (timeOf(native) || timeOf(native.querySelector('time,[datetime],[title]')))
    if (previous?.clockNode && previous.clockNode!==native) mark(previous.clockNode,'data-tqq-native-clock',null)
    if (extra) info.clockNode=native
    else if (native?.hasAttribute('data-tqq-native-clock')) mark(native,'data-tqq-native-clock',null)
    // A transient native header clock is reusable only with the same message ID.
    // Recycling the row or the header must not lend that clock to the next item.
    if (info.id && name?.contains(native) && extra) info.headerTime=extra
    else if (info.id && info.id===previous?.id && !stamp) info.headerTime=previous.headerTime
    if (stamp || extra || info.headerTime) return stamp || extra || info.headerTime
    if (divider?.matches(SEPARATOR)) return timeOf(divider) || timeOf(divider.querySelector('.babble,time,[title]'))
  }


  function privateChat(list, rows) {
    const owner = list.closest(TYPE) || list.querySelector('.ml-item:is(' + TYPE + ')')
    const type = (owner?.dataset.fqChatType || owner?.dataset.chatType || owner?.dataset.fqConversationType || '').toLowerCase()
    if (['private','direct','pm','c2c','friend','single','1'].includes(type)) return true
    if (type) return false
    // Older views have no conversation-type flag. Check the conversation,
    // not one row: group photos and continuation rows often have no label.
    const pane = list.closest('.aio,.message-panel') || list.closest(PANEL)
    if (pane?.querySelector('.group-panel:not([hidden]),.group-info:not([hidden]),.group-member-list:not([hidden]),.group-announcement,.chat-header__group-member-count')) return false
    let incoming = false
    for (const {current} of rows) {
      if (!current || current.own) continue
      if (current.sender.nick) return false
      incoming = true
    }
    return incoming
  }

  function paintClock(wrapper, stamp, divider) {
    if (wrapper) mark(wrapper,'data-tqq-clock',stamp?.label || null)
    // Only an exact, redundant HH:mm divider may disappear. Native date,
    // unread & system labels remain in the transcript and break runs.
    if (divider) {
      const label = divider.textContent.trim()
      const redundant = stamp && /^\d{1,2}[:：]\d{2}(?:[:：]\d{2})?$/.test(label) && readTime(label)?.label === stamp.label
      mark(divider, 'data-tqq-inline', redundant ? '' : null)
    }
  }


  function consecutive(a, b) {
    if (!a || !b || a.hostRun || b.hostRun || b.divider || a.own !== b.own) return false
    if (a.clock && b.clock && a.clock.day === b.clock.day) {
      const gap = b.clock.time - a.clock.time
      if (gap < 0 || gap > 300) return false
    } else if (a.clock?.day && b.clock?.day) return false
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
      state=failed?'failed':sending?'sending':sent?'sent':null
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


  function fitPhoto(box, pic, payload) {
    if (!box) return
    const face = '.market-face-element,.face-element,.market-face,.face-element--big,.face-element--large,.big-face-element,.big-emoji,[data-fq-part="sticker"]'
    const sticker = !pic && payload &&
      (payload.matches('.mix-message__container--market-face,.mix-message__container--face') || payload.querySelector(face)) &&
      !payload.querySelector('.text-element--at,.reply-element,.reply-message__inner,.normal-file,.file-element,.pic-element,[data-fq-part="quote"],[data-fq-part="card"]') &&
      ![...payload.querySelectorAll('.text-normal,.text-element')].some(node => !node.closest(face) && node.textContent.trim())
    mark(box,'data-tqq-photo',pic?'single':sticker?'sticker':null)
    const img=pic?.matches('img') ? pic : pic?.querySelector('img')
    const src=img?.getAttribute('src') || img?.currentSrc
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
    if (!img || !img.complete || img.naturalWidth<420 || img.closest('.pic-element--gif')) return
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

  // Read the three direct siblings once. An avatar, time or nickname inside
  // a reply is never the author or timestamp of the surrounding message.
  function inspect(el, roles, previous) {
    if (!el.classList.contains('ml-item') && el.dataset.fqRegion!=='message-item')
      return {el,break:el.hasAttribute('data-tqq-inline') || visibleDivider(el)}
    const box = el.getElementsByClassName('message-container')[0] || el.querySelector(boxSelector)
    let wrapper, avatar, name, payload, tips
    for (let node=box?.firstElementChild;node;node=node.nextElementSibling) {
      const c=node.classList,p=node.getAttribute('data-fq-part')
      if (c.contains('message-content__wrapper') || p==='content-wrapper') wrapper=node
      else if (c.contains('user-name') || c.contains('message-container__sender-name') || p==='sender-name') name=node
      else if (c.contains('message-tips') || p==='message-actions') tips=node
      else if (c.contains('avatar-span') || c.contains('avatar-native') || c.contains('message-container__avatar') || p==='avatar') avatar=node
    }
    const divider=el.querySelector(DIVIDER)
    if (!wrapper || el.matches(NOTICE) || el.querySelector(NOTICE)) return {el,box,wrapper,divider}
    payload=wrapper.getElementsByClassName('msg-content-container')[0]
    const own = box.classList.contains('message-container--self') || box.classList.contains('message-container--align-right') ||
      payload?.classList.contains('container--self') || Boolean(!box.classList.contains('message-container--others') &&
      !payload?.classList.contains('container--others') && (box.dataset.fqDirection==='out' || el.dataset.fqDirection==='out'))
    const info={el,box,wrapper,divider,own,payload,name,tips,pic:singlePhoto(payload)}
    info.stamp=clock(info,previous)
    const state=own || previous?.own ? delivery(el,box) : null
    if (el.hidden || el.matches('.lz-duplicate,[aria-hidden="true"]') || state==='failed') return info
    const person=sender(box,el,{name,avatar})
    info.current={own, sender:person, clock:info.stamp,
      divider:divider && (divider.hasAttribute('data-tqq-inline') || visibleDivider(divider)),
      hostRun:el.hasAttribute('data-fq-run'),label:own ? null : labelFor(el,box,person,roles,name)}
    return info
  }


  function group(list, dirty, reorder=false) {
    if (!list.isConnected || !list.closest(AREA)) return
    const state = lists.get(list)
    if (!state) return
    if (!state.roles) state.roles = new Map()
    if (reorder || !dirty) {
      // A long scroll can recycle loaded images before the next idle slot.
      for (const box of photoQueue.keys()) if (!box.isConnected) photoQueue.delete(box)
      const order = []
      for (const el of list.querySelectorAll(ROW+', '+BREAK)) {
        if (el.closest(LIST) === list && !el.parentElement.closest(ROW)) order.push(el)
      }
      state.order = order
    }
    const rows = []
    let prev = null, separator = null
    for (const el of state.order) {
      let info = state.cache.get(el)
      if (!dirty || !info || dirty.has(el)) {
        info = inspect(el, state.roles, info)
        state.cache.set(el, info)
        info.fresh = true
      }
      if (info.break != null) {
        if (info.break) prev = null
        if (separator) paintClock(null,null,separator)
        separator = el.matches(SEPARATOR) ? el : null
        continue
      }
      if (separator) {
        // A standalone divider may be deduplicated but never supplies time.
        paintClock(null,info.stamp,separator)
        separator = null
      }
      if (info.fresh || info.previous !== prev?.el || prev?.fresh) {
        info.joins = consecutive(prev?.current, info.current)
        info.previous = prev?.el
      }
      info.continues = false
      if (info.joins && prev) prev.continues = true
      rows.push(info)
      prev = info
    }
    if (separator) paintClock(null,null,separator)
    state.rows=rows
    mark(list, 'data-tqq-private', privateChat(list,rows) ? '' : null)
    if (!list.hasAttribute('data-tqq-private')) updateFace(list)
    for (const info of rows) {
      const {el, current, joins, continues} = info
      const run = joins ? (continues ? 'middle' : 'last') : (continues ? 'first' : null)
      if (info.fresh || info.run !== run) mark(el,'data-tqq-run',run)
      info.run = run
      if (!info.fresh) continue
      info.fresh = false
      paintClock(info.wrapper,info.stamp,info.divider)
      if (info.box) mark(info.box,'data-tqq-out',info.own ? '' : null)
      if (info.clockNode) mark(info.clockNode,'data-tqq-native-clock','')
      if (info.tips) {
        const onReactionLine=!info.own && !info.pic && info.stamp && info.tips.querySelector('.reaction-item,.reaction-item-bg')
        mark(info.tips,'data-tqq-reaction-time',onReactionLine ? info.stamp.label : null)
      }
      fitPhoto(info.box,info.pic,info.payload)
      mark(el,'data-tqq-name-color',current?.own ? null : nameTint(current?.sender))
      const label = current?.label
      mark(el,'data-tqq-role',label?.role || null)
      if (label?.badge) mark(label.badge,'data-tqq-badge',label.plain ? 'role' : 'title')
    }
  }

  // Metadata is ready in the mutation checkpoint, before the next paint.
  // Ignore virtual scrolling that only moves an existing row.
  function changedRows(list, records) {
    const dirty = new Set()
    let reorder = false
    for (const event of records) {
      const node = event.target.nodeType===1 ? event.target : event.target.parentElement
      if (!node) continue
      // The 0.3 bridge repeats the same hints every 900ms. Ignore them even
      // when this theme is installed without the newer ForgeQQ view code.
      const attr=event.attributeName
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
      const row = node.closest(ROW)
      if (row) {
        dirty.add(row)
        if (event.attributeName==='class' && !lists.get(list).cache.has(row)) reorder = true
      } else if (event.type==='childList' || event.attributeName==='class') {
        reorder = true
        for (const added of event.addedNodes) {
          if (added.nodeType!==1) continue
          if (added.matches(ROW+', '+BREAK)) dirty.add(added)
          else added.querySelectorAll(ROW+', '+BREAK).forEach(el=>dirty.add(el))
        }
      }
      const boundary = !row && node.closest(BREAK)
      if (boundary) dirty.add(boundary)
    }
    if (reorder || dirty.size) group(list,dirty,reorder)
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
      for (const list of panel.querySelectorAll(LIST)) {
        const state=lists.get(list)
        if (!state?.rows || !list.isConnected) continue
        const roles=visibleRoles(list,state)
        for (const info of state.rows) {
          if (!info.current || info.current.own) continue
          const key=identityKey(info.current.sender)
          if (!key || state.roles.get(key)===roles.get(key)) continue
          const label=labelFor(info.el,info.box,info.current.sender,roles,info.name)
          info.current.label=label
          mark(info.el,'data-tqq-role',label.role)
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
      if (!roster) lists.set(list,{cache:new WeakMap(),order:[],members:[]})
      const refresh = () => refreshPanel(panelOf(list))
      const changes = new MutationObserver(records => {
        if (!roster) changedRows(list,records)
        else if (records.some(r=>r.attributeName!=='style' || r.target.closest('.avatar-native,.group-member-avatar,[data-fq-part="avatar"]'))) refresh()
      })
      changes.observe(list, {
        childList: true, subtree: true, characterData: true, attributes: true, attributeOldValue: true,
        attributeFilter: ['style','class','hidden','aria-hidden','aria-label','src','srcset','data-msg-id','data-message-id','data-msgid','data-msg-time','data-message-time','data-fq-message-time','data-timestamp','datetime',
          'title','data-send-state','data-send-status','data-message-send-state','data-fq-send-source','data-fq-role','data-fq-role-title','data-fq-sender-key','data-sender-id','data-uid','data-uin','data-fq-run','data-fq-direction','data-fq-send-state']
      })
      list.addEventListener('load',event => {
        if (roster) {
          const chat=panelOf(list)?.querySelector('.chat-msg-area .ml-list')
          if (chat) updateFace(chat)
          return
        }
        const row = event.target.closest(ROW)
        const info = lists.get(list).cache.get(row)
        if (info?.pic && (info.pic===event.target || info.pic.contains(event.target))) fitPhoto(info.box,info.pic,info.payload)
        if (info?.current?.sender?.image===event.target) updateFace(list)
      },true)
    }
    if (roster) refreshPanel(panelOf(list))
    else {
      group(list)
      const parent=panelOf(list)
      if (parent?.querySelector(MEMBERS)) refreshPanel(parent)
    }
  }


  // Keep QQ's session nodes and click targets. Only use the preview already
  // shown in this row, never look up avatars by a display name in another chat.
  const SESSIONS = '.recent-contact,[data-fq-region="session-list"]'
  const SESSION = '.recent-contact-item,[data-fq-region="session-item"]:not([data-fq-part])'
  const watchedSessions = new WeakSet()
  // Match within one open conversation only. A thumbnail lives as long as
  // its original session row. No account-wide nickname cache or remote lookup.
  const selected = '[data-fq-selected="true"],[aria-selected="true"],.recent-contact-item--selected,.recent-contact-item--active,.active'
  const faces = new WeakMap(), pendingFaces = new WeakSet()
  const panelOf = node => node.closest('.two-col-layout,[data-fq-region="main-layout"]') || node.closest(PANEL)
  const chatKey = node => node?.dataset.fqGroupKey || node?.dataset.peerUid || node?.dataset.chatId || node?.dataset.groupId
  const sessionName = row => row.querySelector('.main-info .text-ellipsis,.main-info,.rc-name,[data-fq-part="name"]')?.textContent.trim()
  const speakerKey = (row,line) => line.dataset.fqSenderKey || line.dataset.senderId || row.dataset.fqSenderKey || row.dataset.senderId

  function clearFace(row) {
    const old = faces.get(row)
    if (!old) return
    faces.delete(row)
    old.thumb.remove()
    mark(old.line,'data-tqq-initial',old.initial)
  }

  function thumbnail(person) {
    const img = person.image
    if (img?.complete && img.naturalWidth && img.naturalHeight) {
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=32
      const side=Math.min(img.naturalWidth,img.naturalHeight)
      try {
        canvas.getContext('2d').drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,32,32)
        return canvas
      } catch { return null }
    }
    // CSS-only avatars can reuse a single local resource. Never build a URL
    // from a sender ID or reload a remote image.
    if (!img && /^url\("(?:blob:|local:|file:|qqnt:|data:image\/(?:png|jpeg|webp|gif);base64,)[^"]+"\)$/i.test(person.src)) {
      const tile=document.createElement('span')
      tile.style.backgroundImage=person.src
      return tile
    }
  }

  function updateFace(list) {
    if (pendingFaces.has(list)) return
    pendingFaces.add(list)
    requestAnimationFrame(()=>{
      pendingFaces.delete(list)
      const state=lists.get(list)
      if (!state?.rows || !list.isConnected || list.hasAttribute('data-tqq-private')) return
      const panel=panelOf(list)
      if (!panel || panel.querySelectorAll('.chat-msg-area .ml-list').length>1) return
      const sessions=panel.querySelector(SESSIONS)
      if (!sessions) return
      const active=sessions.querySelectorAll(':is('+SESSION+'):is('+selected+')')
      if (active.length!==1) return
      const row=active[0],line=row.querySelector('.item__summary[data-tqq-speaker]')
      const name=line?.querySelector('[data-tqq-author]')?.dataset.tqqAuthor
      if (!name || line.querySelector('.summary-avatar,.sender-avatar,[data-fq-part="preview-avatar"]')) return
      const title=sessionName(row),id=chatKey(row)
      const host=list.closest('.chat-msg-area')
      const peer=chatKey(list) || chatKey(host) || chatKey(host?.closest('.message-panel,.aio'))
      const head=panel.querySelector('.chat-header__contact-name,.chat-header__title,[data-fq-part="chat-title"]')
      const shown=head?.textContent.trim().replace(/\s*[(（]\s*\d+\s*[)）]$/,'')
      if (id && peer ? id!==peer : !title || title!==shown) return
      if (!(id && peer)) {
        const cached=state.titleCheck
        if (!cached || cached.row!==row || cached.title!==title || cached.length!==sessions.childElementCount) {
          state.titleCheck={row,title,length:sessions.childElementCount,unique:![...sessions.querySelectorAll(SESSION)]
            .some(other=>other!==row && sessionName(other)===title)}
        }
        if (!state.titleCheck.unique) return
      }
      const key=speakerKey(row,line)
      let match=null,conflict=false
      function consider(person,own) {
        if (!person || (key ? key!==person.key : name!==(own?'我':person.nick || person.alt))) return
        if (match && (match.key && person.key ? match.key!==person.key : match.src && person.src && match.src!==person.src)) conflict=true
        if (!match || person.image?.naturalWidth || !match.src) match=person
      }
      for (const item of state.rows) {
        if (!item.current) continue
        if (item.session && (item.session!==row || item.groupTitle!==title || item.groupKey!==id)) continue
        item.session=row
        item.groupTitle=title
        item.groupKey=id
        consider(item.current.sender,item.own)
      }
      for (const member of state.members) consider(member,false)
      if (conflict) { clearFace(row); return }
      const old=faces.get(row)
      if (!match || !match.src || (old && old.src===match.src && old.thumb.parentElement===line)) return
      if (old) clearFace(row)
      const thumb=thumbnail(match)
      if (!thumb) return
      thumb.setAttribute('aria-hidden','true')
      thumb.setAttribute('data-tqq-speaker-face','')
      faces.set(row,{line,title,id,key,name,thumb,src:match.src,initial:line.getAttribute('data-tqq-initial')})
      mark(line,'data-tqq-initial',null)
      line.append(thumb)
    })
  }

  function syncFace(row,line,name,face) {
    const old=faces.get(row)
    if (old && (old.line!==line || face || old.name!==name || old.key!==speakerKey(row,line) ||
        old.id!==chatKey(row) || old.title!==sessionName(row) || old.thumb.parentElement!==line)) clearFace(row)
    if (name && !face && row.matches(selected)) {
      const list=panelOf(row)?.querySelector('.chat-msg-area .ml-list')
      if (list) updateFace(list)
    }
    return faces.has(row)
  }


  function sessionPreview(row) {
    const line = row.querySelector('.item__summary')
    if (!line) { clearFace(row); return }
    const preview = line.querySelector('.summary-main,[data-fq-part="preview"]')
    const author = line.querySelector('.summary-sender,.sender-name,.group-nick,[data-fq-part="preview-sender"]')
    const face = line.querySelector('.summary-avatar,.sender-avatar,[data-fq-part="preview-avatar"]')
    const type = (row.dataset.fqChatType || row.dataset.chatType || row.dataset.fqConversationType || '').toLowerCase()
    const group = type==='group' || type==='2' || row.matches('.recent-contact-item--group,[data-fq-group="true"]')
    let name=null, summary=null
    if (preview && (!type || group) && !row.matches('.is-draft,[data-fq-draft="true"]') && !line.querySelector('button,[contenteditable],.draft,.summary-draft,[data-fq-part="draft"]')) {
      const label = author?.textContent.trim().replace(/[：:]$/,'')
      const raw = preview.textContent.trim()
      // A structured sender is preferred. Older QQ renders “昵称： 消息”.
      // Without group evidence accept only the full-width QQ separator.
      const parts = raw.match(/^([^\s:：\[\]【】][^:：\n]{0,31}?)([：:])\s*(.+)$/s)
      const namePrefix = parts && parts[1].trim()
      if (label && label!==raw) {
        name=label
        summary=namePrefix===name ? parts[3] : raw
        if (preview.contains(author) && summary===raw && raw.startsWith(author.textContent.trim()))
          summary=raw.slice(author.textContent.trim().length).replace(/^[：:\s]+/,'')
      } else if (parts && (group || parts[2]==='：') && !/^(?:https?|ftp|草稿|文件|通知|系统消息|群公告|\d{1,2})$/i.test(namePrefix)) {
        name=namePrefix
        summary=parts[3]
      }
      if (!summary || preview.parentElement!==line || preview.querySelector('a,video,button,[role="button"],.unread-count,.q-badge,.summary-bubble,img:not(.sender-avatar,.summary-avatar,[data-fq-part="preview-avatar"])') ||
          (face && ![line,preview].includes(face.parentElement))) name=null
    }
    const shown = syncFace(row,line,name,face)
    const initial = name && !face && !shown && name.match(/[\p{L}\p{N}]/u)?.[0]
    mark(line,'data-tqq-initial',initial || null)
    mark(line,'data-tqq-speaker',name ? '' : null)
    if (preview) {
      mark(preview,'data-tqq-author',name)
      mark(preview,'data-tqq-excerpt',name ? summary : null)
    }
  }
  function watchSessions(list) {
    if (watchedSessions.has(list)) return
    watchedSessions.add(list)
    list.querySelectorAll(SESSION).forEach(sessionPreview)
    new MutationObserver(records=>{
      const changed = new Set()
      for (const event of records) {
        if (event.type==='attributes' && event.oldValue===event.target.getAttribute(event.attributeName)) continue
        if (event.type==='childList' && !event.removedNodes.length && event.addedNodes[0]?.hasAttribute?.('data-tqq-speaker-face')) continue
        const target = event.target.nodeType===1 ? event.target : event.target.parentElement
        const row = target?.closest(SESSION)
        if (row) changed.add(row)
        else for (const node of event.addedNodes) {
          if (node.nodeType!==1) continue
          if (node.matches(SESSION)) changed.add(node)
          else node.querySelectorAll(SESSION).forEach(el=>changed.add(el))
        }
      }
      if (changed.size) {
        const owner=panelOf(list)?.querySelector('.chat-msg-area .ml-list')
        const state=owner && lists.get(owner)
        if (state) state.titleCheck=null
        changed.forEach(sessionPreview)
      }
    }).observe(list,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true,
      attributeFilter:['data-fq-chat-type','data-chat-type','data-fq-conversation-type','data-fq-group','data-fq-draft','data-fq-selected','aria-selected','data-fq-sender-key','data-sender-id','data-peer-uid','data-chat-id','data-group-id','data-fq-group-key','class']})
  }


  // Map fixed navigation labels only. Do not replace native controls, move
  // virtual rows or look at contact names, previews or request messages.
  const DIR = '.contact-layout,.contact-list,.friend-list,.sys-notify,.contact .tab-header,[data-fq-region="contact-list"]'
  const directories = new WeakSet()
  const entries = new Map([['新朋友','friend'],['好友通知','friend'],['新群聊','group'],['群通知','group']])
  const excludes = '.contact-item,.q-collapse,.q-collapse-item,.sys-notify-card,.notification-item,.friend-item,.buddy-profile,.chat-msg-area,[contenteditable],input,textarea,[data-fq-part="name"]'
  const buttons = 'button,[role="button"],[role="tab"],.q-button,.list-item,.tab-item,.q-tab,.q-segmented__item,.contact-notify-item'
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
      if (title) visit(leaf.parentElement, title)
    }
  }

  function paintDirectory(root) {
    const left = root.querySelector('.two-col-layout__aside,.contact,[data-fq-region="contact-list"]')
    const right = root.querySelector('.two-col-layout__main,.sys-notify,.notification-list')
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
    fixedLabels(left, (label, text) => {
      if (!entries.has(text) && !['好友管理器','好友','群聊'].includes(text)) return
      const control = label.closest(buttons)
      let row = control && left.contains(control) ? control : label
      if (row === left) return
      if (text === '好友管理器') {
        const shell = row.parentElement
        if (shell && shell !== left && shell.childElementCount === 1 && shell.matches('[class*="manage"],[class*="manager"]')) row = shell
        mark(row, 'data-tqq-hide', 'manager')
      } else if (entries.has(text)) {
        if (!control && label.matches('span,.title,.label,.text-ellipsis') && label.parentElement !== left && label.parentElement.childElementCount <= 3) row=label.parentElement
        const kind=entries.get(text)
        // QQ sometimes wraps the label and arrow in a second, narrow button.
        // Stretch that path only. Keep counters, native actions and icons.
        const active = '.selected,.active,.is-active,[aria-current="true"],[aria-selected="true"]'
        const outer = row.closest('.contact-notify-item')
        if (outer && left.contains(outer)) row = outer
        mark(row,'data-tqq-entry',kind)
        nav.push([row,kind])
        for (let node=label; node && node!==row; node=node.parentElement) {
          mark(node, 'data-tqq-entry-part', node===label && !node.childElementCount ? 'label' : 'line')
        }
        if (row.matches(active) || row.querySelector(active)) selected=kind
      } else if (label.closest('.tab-header,[role="tablist"],.q-tabs,.q-segmented')) {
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
      const header = right.querySelector('.sys-notify__header,.sys-notify-header,.notification-header,.panel-header,.new-friend-header,.new-group-header,header')
      let kind = null
      fixedLabels(header || right, (label, text) => {
        if (kind || !entries.has(text)) return
        const part=header || label.closest('[class*="header"],[class*="top-bar"],.panel-title')
        if (part && right.contains(part)) {
          kind=entries.get(text)
          mark(part,'data-tqq-notice-header',kind)
        }
      })
      const isFeed = kind || right.matches('.sys-notify,.notification-list') || right.querySelector('.sys-notify,.sys-notify__container,.sys-notify-card,.new-friend,.new-group,[data-fq-region="notification-list"]')
      selected=kind || (isFeed ? selected : null)
      mark(right,'data-tqq-notices',isFeed ? selected || 'notice' : null)
      const empty = !isFeed && !right.querySelector('.buddy-profile,.group-profile,.contact-profile,[data-fq-region="profile"],button,input,[role="button"]') &&
        (!right.childElementCount || right.querySelector('.empty-state,.empty-page,.contact-empty,.contact-placeholder,.q-empty,[data-fq-part="empty"]') || !right.textContent.trim())
      mark(right, 'data-tqq-empty-directory', empty ? '' : null)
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
      if (pending || changes.every(r => (r.target.parentElement?.closest(excludes)))) return
      pending = true
      requestAnimationFrame(() => {
        pending = false
        if (!paintDirectory(root)) { observer.disconnect(); directories.delete(root) }
      })
    })
    observer.observe(root, {childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['aria-current','aria-selected','aria-pressed','hidden','class']})
  }


  // The header floats over the visible message column. Its dimensions never
  // change the scroll container, its clipping ancestors, or the member panel.
  const mountedHeads = new WeakMap()
  function branch(host, el) {
    while (el && el.parentElement !== host) el = el.parentElement
    return el
  }
  function viewportOf(list,area) {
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
  function mountHeader(area) {
    const list=area.querySelector('.ml-list')
    const root=area.closest('[data-fq-region="main-layout"],.two-col-layout') ||
      area.closest('.message-panel') || area.closest('.aio')
    if (!list || !root) return
    let host=area.parentElement, head=null
    while (host && root.contains(host)) {
      head=host.querySelector('.chat-header')
      if (head) break
      host=host.parentElement
    }
    if (!head || !host || host.querySelectorAll('.chat-msg-area').length!==1) return
    const cover=branch(host,head)
    if (!cover || cover.contains(area) || !(cover.compareDocumentPosition(area)&4)) return
    const port=viewportOf(list,area)
    const previous=mountedHeads.get(host)
    if (previous?.head===head && previous.port===port && previous.list===list && previous.area===area) {
      previous.arrange()
      return
    }
    previous?.dispose()
    const px=(el,key)=>parseFloat(getComputedStyle(el)[key])||0
    const base=px(list,'paddingTop')
    const gap=px(list,'marginTop')
    const relative=host.hasAttribute('data-tqq-floor') || ['','static'].includes(getComputedStyle(host).position)
    let disposed=false
    function clear() {
      host.removeAttribute('data-tqq-anchor')
      cover.removeAttribute('data-tqq-over-chat')
      port.removeAttribute('data-tqq-scroll-inset')
      list.removeAttribute('data-tqq-leading')
      for (const key of ['--tqq-head-top','--tqq-head-left','--tqq-head-width']) cover.style.removeProperty(key)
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
      if (h.height<28 || a.height<120 || a.width<230 || getComputedStyle(head).display==='none') return clear()
      if (relative) mark(host,'data-tqq-anchor','')
      mark(cover,'data-tqq-over-chat',cover===head?'bar':'frame')

      // Take a fresh measurement after the old header row has left flow.
      // Only the scroll content gets leading space; it scrolls away with row 1.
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
      set(cover,'--tqq-head-width',right-left-2*pad)
      const reserved=Math.ceil(head.getBoundingClientRect().height)+15
      mark(port,'data-tqq-scroll-inset','')
      set(port,'--tqq-scroll-start',reserved)
      const positioned=list!==port && (getComputedStyle(list).position==='absolute' ||
        (list.firstElementChild && getComputedStyle(list.firstElementChild).position==='absolute'))
      mark(list,'data-tqq-leading',positioned?'margin':'padding')
      set(list,'--tqq-leading-size',(positioned?gap:base)+reserved)
    }
    const observer=new ResizeObserver(arrange)
    function dispose() {
      if (disposed) return
      disposed=true
      observer.disconnect()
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

  // The editor, send, voice and emoji controls remain QQ's actual nodes.
  // The only new control expands the native toolbar. It never submits a draft.
  const inputs = new WeakMap()
  function nativeTool(node) {
    if (node.matches('[data-fq-part="send-button"],.send-btn-wrap,.send-button')) return 'send'
    const inner = node.querySelector('[title],[aria-label],[data-icon],use')
    for (const el of [node,inner]) {
      if (!el) continue
      const names=['title','aria-label','data-icon','data-name','href','xlink:href','class'].map(k=>el.getAttribute(k)||'').join(' ').toLowerCase()
      if (/语音转|文字转|语音通话|transcri|translate|speech.to.text/.test(names)) return ''
      if (/表情|(?:^|[\s_#-])(?:emoji|emoticon|smile|face|expression)(?:$|[\s_-])/.test(names)) return 'emoji'
      if (/语音消息|发语音|录音|(?:^|\s)语音(?:$|\s)|(?:^|[\s_#-])(?:mic|microphone|voice|record)(?:$|[\s_-])/.test(names)) return 'mic'
      if (/^(?:发送|send)(?:\s|$)/.test(names.trim()) && !/发送文件|发送图片/.test(names)) return 'send'
    }
    return ''
  }

  // Overlay the outer footer (it may be a separate sizing pane). Put space
  // for the final bubble in the scroll content, never in the viewport.
  function mountFooter(shell) {
    let bound
    function clear() {
      if (!bound) return
      const {column,foot,list,port,observer}=bound
      observer.disconnect()
      column.removeAttribute('data-tqq-floor')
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
      const list=area?.querySelector('.ml-list')
      if (!list || !shell.isConnected || !shell.hasAttribute('data-tqq-compose')) return clear()
      const foot=branch(column,shell)
      const port=viewportOf(list,area)
      if (!foot || foot.contains(area) || foot.querySelector('.group-info,.group-panel,.group-member-list')) return clear()
      if (bound?.foot===foot && bound.list===list && bound.port===port && bound.column===column) return
      clear()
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
        const wasAtEnd=port.clientHeight>0 && port.scrollHeight-port.clientHeight-port.scrollTop<=2 && port.scrollTop>=0
        if (staticFrame) mark(column,'data-tqq-floor','')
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
        const reserve=Math.max(0,Math.ceil(bottom-box.top)+6)
        const positioned=list!==port && (getComputedStyle(list).position==='absolute' ||
          (list.firstElementChild && getComputedStyle(list.firstElementChild).position==='absolute'))
        mark(port,'data-tqq-scroll-end','')
        mark(list,'data-tqq-trailing',positioned?'margin':'padding')
        set(port,'--tqq-scroll-end',reserve)
        set(list,'--tqq-trailing-size',(positioned?margin:padding)+reserve)
        // Resize a pinned draft without moving a reader who is viewing history.
        if (wasAtEnd && reserve!==bound.reserve && port.scrollHeight>port.clientHeight)
          port.scrollTop=port.scrollHeight-port.clientHeight
        bound.reserve=reserve
      }
      const observer=new ResizeObserver(arrange)
      bound={column,foot,list,port,observer}
      for (const el of new Set([column,area,port,foot,shell])) observer.observe(el)
      arrange()
    }
    return {bind,clear}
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
    function open(show) {
      mark(shell,'data-tqq-tray',show?'open':null)
      toggle.setAttribute('aria-expanded',String(show))
    }
    open(false)
    toggle.addEventListener('click',()=>open(!shell.hasAttribute('data-tqq-tray')))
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
    }
    const control='button,[role="button"],.icon-item,.send-button,[data-fq-part="send-button"]'
    function paint() {
      pending=false
      const bar=shell.querySelector('.chat-func-bar')
      const editor=shell.querySelector('.ExEditor-qq-msg-editor.ProseMirror') ||
        shell.querySelector('.ProseMirror,.ExEditor-qq-msg-editor,[data-fq-part="editor"][contenteditable]')
      let dock=editor?.parentElement
      while (dock && dock!==shell && !dock.contains(bar)) dock=dock.parentElement
      const editorBox=dock && editor && branch(dock,editor)
      const toolBox=dock && bar && branch(dock,bar)
      if (!bar || !editor || !editorBox || !toolBox || editorBox===toolBox || editor.getAttribute('contenteditable')==='false') {
        footer.clear()
        apply([])
        open(false)
        toggle.remove()
        return
      }
      const next=[[shell,'data-tqq-compose','compact'],[dock,'data-tqq-dock'],[editorBox,'data-tqq-field'],
                  [toolBox,'data-tqq-tools'],[editor,'data-tqq-editor'],...backgroundPath(shell)]
      if (dock!==shell) {
        for (let p=dock.parentElement;p && p!==shell;p=p.parentElement) next.push([p,'data-tqq-dock-wrap'])
      }
      for (let parent=editor.parentElement;parent!==dock;parent=parent.parentElement) next.push([parent,'data-tqq-editor-wrap'])
      for (const item of dock.children) {
        if (item!==toolBox && item!==editorBox && item!==toggle && !item.matches('.expression-panel,.sticker-panel,[role="dialog"]')) {
          next.push([item,'data-tqq-extra'])
        }
      }
      if (toggle.parentElement!==dock) dock.append(toggle)

      // Project only individual native buttons. Never project a whole toolbar
      // group into the emoji slot just because its first icon is a smile.
      const kept=new Set([toolBox,bar])
      const found=new Set()
      for (const item of bar.querySelectorAll(control)) {
        if (item.querySelector(control) || item.closest('[hidden],[aria-hidden="true"]')) continue
        const kind=nativeTool(item)
        if (!kind || found.has(kind)) continue
        found.add(kind)
        next.push([item,'data-tqq-tool',kind])
        for(let node=item.parentElement;node && node!==dock;node=node.parentElement) kept.add(node)
      }
      for(const el of kept) next.push([el,'data-tqq-rail'])
      const rich=Array.from(shell.querySelectorAll('.reply-element,.reply-message__inner,.file-element,.quote,[data-fq-part="quote"],.ProseMirror img,.ProseMirror video,[data-type="file"]'))
        .some(el=>!bar.contains(el) && !el.closest('[hidden],[aria-hidden="true"],.expression-panel,.sticker-panel,.exeditor-placeholder-container,.placeholder'))
      if (rich) next.push([shell,'data-tqq-rich'])
      // Do not copy any draft text. A media draft also enables QQ's send control.
      const nodes=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT)
      let draft=rich
      while(!draft && nodes.nextNode()) {
        const text=nodes.currentNode
        draft=!!text.length && !text.parentElement.closest('.exeditor-placeholder-container,.placeholder,[aria-hidden="true"],[hidden]')
      }
      if (!draft) next.push([shell,'data-tqq-empty'])
      if (found.has('send') && (draft || !found.has('mic'))) next.push([shell,'data-tqq-end','send'])
      else if (found.has('mic')) next.push([shell,'data-tqq-end','mic'])
      if (found.has('emoji')) next.push([shell,'data-tqq-smile'])
      apply(next)
      footer.bind()
    }
    function update() {
      if(pending) return
      pending=true
      requestAnimationFrame(paint)
    }
    const changes=new MutationObserver(update)
    changes.observe(shell,{childList:true,subtree:true,characterData:true,attributes:true,
      attributeFilter:['data-fq-part','hidden','title','aria-label','aria-hidden','contenteditable']})
    inputs.set(shell,{changes,update})
    paint()
  }


  function findChatUI(node) {
    if(node.matches('.chat-input-area')) mountComposer(node)
    node.querySelectorAll('.chat-input-area').forEach(mountComposer)
    if(node.matches('.chat-header,.chat-msg-area,.ml-list') || node.querySelector('.chat-header,.chat-msg-area,.ml-list')) {
      const frame=node.closest('.two-col-layout,[data-fq-region="main-layout"]') || node.closest('.message-panel,.aio') || node
      frame.querySelectorAll('.chat-msg-area').forEach(mountHeader)
      frame.querySelectorAll('.chat-input-area').forEach(mountComposer)
    }
  }


  function findLists(node) {
    if (node.nodeType !== 1) return
    findDirectory(node)
    if (node.matches(SESSIONS)) watchSessions(node)
    node.querySelectorAll(SESSIONS).forEach(watchSessions)
    const roots = LIST + ', ' + MEMBERS
    if (node.matches(roots)) watch(node)
    node.querySelectorAll(roots).forEach(watch)
    // Header and footer measurements follow the initial row writes.
    findChatUI(node)
  }
  findLists(document.documentElement)
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') {
        if (record.target.closest(SESSIONS)) continue
        const list = record.target.closest(LIST)
        if (list) schedule(list)
        else record.target.querySelectorAll(LIST).forEach(schedule)
        continue
      }
      if (record.target.nodeType===1 && record.target.closest(LIST+', '+SESSIONS+', '+MEMBERS)) continue
      for (const node of record.addedNodes) findLists(node)
      for (const node of record.removedNodes) {
        if (node.nodeType === 1 && (node.matches(MEMBERS) || node.querySelector(MEMBERS))) refreshPanel(panelOf(record.target))
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true, attributes:true,
    attributeFilter:['data-fq-chat-type','data-chat-type','data-fq-conversation-type'] })
})()

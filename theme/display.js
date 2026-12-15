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
      svg('feDisplacementMap', {in:'SourceGraphic',in2:'curve',scale:19,xChannelSelector:'R',yChannelSelector:'G'}))
    defs.append(lens)
    root.append(defs)
    document.body.append(root)
  }


  function sender(box, row) {
    const avatar = box.querySelector(':scope > :is(.avatar-span,.avatar-native,.message-container__avatar,.group-member-avatar,[data-fq-part="avatar"])')
    const name = box.querySelector(':scope > :is(.user-name,.message-container__sender-name,.group-member-name,[data-fq-part="sender-name"])')
    const label = name?.querySelector('.nickname, .user-name__text, .text-ellipsis:not(.group-member-label,.user-title)')
    const nick = (label || name)?.textContent.trim()
    const face = avatar?.querySelector('.avatar-native,.message-container__avatar') || avatar
    const image = avatar?.matches('img') ? avatar : avatar?.querySelector('img:not(.avatar-pendant,.avatar-decoration)')
    const key = row.dataset.fqSenderKey || box.dataset.fqSenderKey || row.dataset.senderId || avatar?.dataset.uid || avatar?.dataset.uin || face?.dataset.uid || face?.dataset.uin
    const alt = avatar?.getAttribute('aria-label')?.trim() || face?.getAttribute('aria-label')?.trim()
    const src = image?.getAttribute('src') || image?.currentSrc || face?.style.backgroundImage ||
      avatar?.style.backgroundImage || face?.querySelector('[style*="background-image"]')?.style.backgroundImage
    return { key, nick, src, alt }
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

  function visibleRoles(list) {
    const roles = new Map()
    const panel = list.closest(PANEL)
    if (!panel || panel.querySelectorAll('.chat-msg-area .ml-list').length > 1) return roles
    const rosters = [...panel.querySelectorAll(MEMBERS)].filter(e => !e.hidden && e.getClientRects().length)
    if (rosters.length !== 1) return roles
    for (const member of rosters[0].querySelectorAll('.group-member-item, [data-fq-part="group-member"]')) {
      const key = identityKey(sender(member, member))
      if (!key) continue
      const role = getGroupRole(member)
      roles.set(key, roles.has(key) ? null : role)
    }
    return roles
  }

  function labelFor(row, box, person, roles) {
    const name = box.querySelector(':scope > :is(.user-name,.message-container__sender-name,.group-member-name,[data-fq-part="sender-name"])')
    const badge = name?.querySelector(':scope > :is(.group-member-label,.member-role,[data-fq-part="group-role"]):not(.group-title,.user-title,[data-fq-part="group-title"])')
    const text = badge?.textContent.trim()
    const plain = text === '管理员' || text === '群主'
    const direct = getGroupRole(row)
    const declared = row.hasAttribute('data-fq-role') || box.hasAttribute('data-fq-role') ||
      name?.matches('[data-fq-role],[data-fq-role-title]') || name?.querySelector('[data-fq-role],[data-fq-role-title]')
    const actual = direct === 'unknown' && !declared ? roles.get(identityKey(person)) : direct
    const role = actual === 'admin' || actual === 'owner' ? actual : 'neutral'
    return { badge, plain, role }
  }

  function mark(node, attr, value) {
    if (node.getAttribute(attr) === value) return
    if (value) node.setAttribute(attr, value)
    else node.removeAttribute(attr)
  }


  function clock(row, box) {
    const stamp = row.dataset.msgTime || box.dataset.msgTime
    if (/^\d{10}(\d{3})?$/.test(stamp)) {
      const d = new Date(Number(stamp) * (stamp.length === 10 ? 1000 : 1))
      return { day: d.toDateString(), time: d.getTime() / 1000 }
    }
    const node = box.querySelector(':scope > :is(.only-time,[data-fq-part="message-time"],time)')
    const match = (node?.dateTime || node?.textContent || '').match(/(?:^|[T\s])(\d{1,2})[:：](\d\d)(?:[:：](\d\d))?/)
    if (match) return { time: Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] || 0) }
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
    return !el.hidden && el.getClientRects().length > 0 && el.getBoundingClientRect().height > 0
  }

  function describe(row, roles) {
    if (row.hidden || row.matches('.lz-duplicate,[aria-hidden="true"],[data-fq-send-state="failed"]') ||
        row.matches(NOTICE) || row.querySelector(NOTICE)) return null
    const box = row.querySelector('.message-container,[data-fq-region="message-container"]')
    if (!box || !box.querySelector(':scope > :is(.message-content__wrapper,[data-fq-part="content-wrapper"])')) return null
    const own = row.dataset.fqDirection === 'out' || box.matches('.message-container--self,.message-container--align-right,[data-fq-direction="out"]')
    const boundary = row.querySelector(DIVIDER)
    const person = own ? null : sender(box, row)
    return { own, sender: person, clock: clock(row, box), divider: boundary && visibleDivider(boundary),
      hostRun: row.hasAttribute('data-fq-run'), label: own ? null : labelFor(row, box, person, roles) }
  }

  function group(list) {
    if (!list.isConnected) return
    // Read once, then update the minimum number of presentation flags.
    const roles = visibleRoles(list)
    const rows = []
    let prev = null
    for (const el of list.querySelectorAll(ROW + ', ' + BREAK + ', [data-tqq-run]')) {
      if (el.closest(LIST) !== list || el.parentElement.closest(ROW)) continue
      if (!el.matches(ROW)) {
        if (el.hasAttribute('data-tqq-run')) rows.push({ el })
        if (visibleDivider(el)) prev = null
        continue
      }
      const current = describe(el, roles)
      const joins = consecutive(prev, current)
      if (joins) rows[rows.length - 1].continues = true
      rows.push({ el, joins, label: current?.label })
      prev = current
    }
    for (const {el, joins, continues, label} of rows) {
      const run = joins ? (continues ? 'middle' : 'last') : (continues ? 'first' : null)
      mark(el, 'data-tqq-run', run)
      mark(el, 'data-tqq-role', label?.role || null)
      if (label?.badge) mark(label.badge, 'data-tqq-badge', label.plain ? 'role' : 'title')
    }
  }

  const pending = new WeakSet()
  function schedule(list) {
    if (pending.has(list) || !list.closest(AREA)) return
    pending.add(list)
    requestAnimationFrame(() => { pending.delete(list); group(list) })
  }

  function refreshPanel(panel) {
    if (panel) panel.querySelectorAll(LIST).forEach(schedule)
  }

  function watch(list) {
    const roster = list.matches(MEMBERS)
    if (!roster && !list.closest(AREA)) return
    if (!observed.has(list)) {
      installLens()
      observed.add(list)
      const update = () => roster ? refreshPanel(list.closest(PANEL)) : schedule(list)
      const changes = new MutationObserver(records => {
        if (records.some(r => r.attributeName !== 'style' || r.target.closest('.avatar-native,.avatar-span,.message-container__avatar,[data-fq-part="avatar"]'))) update()
      })
      changes.observe(list, {
        childList: true, subtree: true, characterData: true, attributes: true,
        attributeFilter: ['style','class','hidden','aria-hidden','aria-label','src','srcset','data-msg-time',
          'title','data-fq-role','data-fq-role-title','data-fq-sender-key','data-sender-id','data-uid','data-uin','data-fq-run','data-fq-direction','data-fq-send-state']
      })
      list.addEventListener('load', update, true)
    }
    if (roster) refreshPanel(list.closest(PANEL))
    else group(list)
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
        mark(row,'data-tqq-entry',kind)
        nav.push([row,kind])
        if (row.matches('.selected,.active,.is-active,[aria-current="true"],[aria-selected="true"]')) selected=kind
      } else if (label.closest('.tab-header,[role="tablist"],.q-tabs,.q-segmented')) {
        segments.push(row)
      }
    })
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


  function findLists(node) {
    if (node.nodeType !== 1) return
    findDirectory(node)
    const roots = LIST + ', ' + MEMBERS
    if (node.matches(roots)) watch(node)
    node.querySelectorAll(roots).forEach(watch)
  }
  findLists(document.documentElement)
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) findLists(node)
      for (const node of record.removedNodes) {
        if (node.nodeType === 1 && (node.matches(MEMBERS) || node.querySelector(MEMBERS))) refreshPanel(record.target.closest(PANEL))
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true })
})()


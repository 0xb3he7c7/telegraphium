'use strict'

const origin = 'https://h5.qzone.qq.com'
const endpoint = 'https://user.qzone.qq.com/proxy/domain/r.qzone.qq.com/cgi-bin/friendship/cgi_friendship'
const number = value => typeof value === 'string' || typeof value === 'number' ? String(value) : ''
const validUin = value => /^[1-9]\d{4,11}$/.test(number(value))
const limit = 2_000_000

function sinceMs(input, now = Date.now()) {
  if (!/^(?:\d{9,10}|\d{12,13})$/.test(number(input))) return null
  const ms = Number(input) * (Number(input) < 1e11 ? 1000 : 1)
  return ms >= Date.UTC(1999, 1, 1) && ms <= now ? ms : null
}

function readGroups(items) {
  if (!Array.isArray(items)) return []
  const seen = new Set(), groups = []
  for (const item of items) {
    if (!item) continue
    const id = number(item.groupCode ?? item.code ?? item.gc)
    const code = /^[1-9]\d{3,11}$/.test(id) ? id : null
    const raw = typeof item === 'string' ? item : item.name ?? item.groupName
    const name = typeof raw === 'string' ? raw.trim().slice(0,160) : ''
    // Distinct groups can have identical names. Never infer an ID from one.
    if ((!code && !name) || (code && seen.has(code))) continue
    if (code) seen.add(code)
    groups.push({code, name})
  }
  return groups
}

function parse(text, account, peer) {
  if (typeof text !== 'string' || text.length > limit) return {status:'invalid'}
  let payload
  try { payload = JSON.parse(text) } catch { return {status:'invalid'} }
  if (Number(payload?.code) === -3000) return {status:'space'}
  if (![0,'0'].includes(payload?.code) || ![undefined,null,0,'0'].includes(payload.subcode)) return {status:'unavailable'}
  const data = payload.data
  if (!data || number(data.friendUin) !== peer ||
      (data.activeUin != null && number(data.activeUin) !== account) ||
      [0,'0',false,'false'].includes(data.isFriend)) return {status:'unavailable'}
  // Only addFriendTime is a friendship date. Label timestamps, pending
  // requests, registration and earliest messages are intentionally ignored.
  const since = sinceMs(data.addFriendTime)
  const items = data.common?.group
  const groups = readGroups(items)
  const raw = number(data.common_group_num ?? data.common?.groupNum)
  let count = /^\d{1,6}$/.test(raw) ? Number(raw) : null
  if (count === null && Array.isArray(items) && (!items.length || groups.length)) count = groups.length
  if (count !== null && count < groups.length) return {status:'invalid'}
  return since || count !== null ? {status:'ok',since,groups,count} : {status:'unavailable'}
}

// QQ's built-in Space uses this Electron partition even with no Space
// window open. Never use the main window's or the system browser's login.
function embeddedSpace(electron) {
  const warm = require('./warm.cjs').createWarmup(electron)
  return async function space(account, peer, signal, sender) {
    if (!validUin(account) || !validUin(peer) || account === peer) return {status:'invalid'}
    // The unsuffixed partition is empty on the Mac client. Resolve the
    // current user's Space partition without opening or searching windows.
    const session = electron.session.fromPartition('persist:qzone-view-' + account)
    if (!session?.fetch) return {status:'space'}
    // Compare only QQ's public account number. Chromium attaches its own
    // authentication to this first-party GET; session keys never enter JS.
    const matches = async () => {
      const ids = await session.cookies.get({url:origin+'/',name:'uin'})
      return ids.length > 0 && ids.every(x => x.value.replace(/^o?0*/,'') === account)
    }
    if (!await matches()) {
      if (!sender || signal.aborted || !await warm(sender,session,account,matches)) return {status:'space'}
      if (!await matches()) return {status:'space'}
    }
    if (signal.aborted) return {status:'space'}
    const url = new URL(endpoint)
    url.search = new URLSearchParams({activeuin:account, passiveuin:peer, situation:'1', isCalendar:'1', format:'json'}).toString()
    const response = await session.fetch(url.href, {method:'GET',credentials:'include',redirect:'error',cache:'no-store',signal})
    if (!response.ok || response.redirected || Number(response.headers.get('content-length')) > limit) return {status:'unavailable'}
    const info = parse(await response.text(),account,peer)
    if (signal.aborted || !await matches()) return {status:'space'}
    return info
  }
}

module.exports = {embeddedSpace,parse,sinceMs}

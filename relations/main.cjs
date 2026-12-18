'use strict'

const read = '(' + require('./selected.cjs').toString() + ')()'
const load = require('./friendship.cjs').embeddedSpace(ctx.electron)
const tasks = new WeakMap()
// In-memory only. Recheck the actual selection and account before every hit.
const recent = new WeakMap()
const ttl = 5 * 60 * 1000
const local = wc => !wc.isDestroyed() && /^app:\/\/\.\/renderer\/index\.html[^#]*#\/main\/contact(?:\/|$)/.test(wc.getURL())

function cancel(wc) {
  tasks.get(wc)?.abort()
  tasks.delete(wc)
}

ctx.ipc.handle('cancel', ({sender}) => cancel(sender))
ctx.ipc.handle('selected', async ({sender}) => {
  if (!sender || !local(sender)) return null
  cancel(sender)
  const task = new AbortController(), frame = sender.mainFrame
  tasks.set(sender,task)
  const abort = () => task.abort()
  const timeout = setTimeout(abort, 14000)
  sender.once('destroyed',abort)
  const valid = () => tasks.get(sender) === task && local(sender) && sender.mainFrame === frame
  try {
    const first = await sender.executeJavaScript(read)
    if (!first || !valid() || task.signal.aborted) return null
    let cache = recent.get(sender)
    if (!cache || cache.frame !== frame || cache.selfUid !== first.selfUid || cache.own !== first.own) {
      cache = {frame,selfUid:first.selfUid,own:first.own,items:new Map()}
      recent.set(sender,cache)
    }
    const hit = cache.items.get(first.uid)
    if (hit && hit.value.uin === first.uin && hit.expires > Date.now()) return hit.value
    let info
    try { info = await load(first.own,first.uin,task.signal,sender) }
    catch { info = {status:'unavailable'} }
    if (!valid()) return null
    const now = await sender.executeJavaScript(read)
    if (!now || !valid() || now.uid !== first.uid || now.selfUid !== first.selfUid ||
        now.uin !== first.uin || now.own !== first.own) return null
    const value = {...info, uin:first.uin}
    if (info.status === 'ok') {
      cache.items.delete(first.uid)
      cache.items.set(first.uid,{value,expires:Date.now()+ttl})
      if (cache.items.size>32) cache.items.delete(cache.items.keys().next().value)
    }
    return value
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
    sender.removeListener('destroyed',abort)
    if (tasks.get(sender) === task) tasks.delete(sender)
  }
})

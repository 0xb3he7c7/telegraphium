'use strict'

// Ask QQ to initialize its own embedded Space, once, when the current
// account has no live Space session. No credentials are copied, no remote
// URL is loaded by this module, and no other QQ windows are modified.
const spacePage = url => /^app:\/\/\.\/renderer\/index\.html[^#]*#\/qzone(?:[/?]|$)/.test(url)
const openOwnSpace = `(() => {
  if (!location.hash.startsWith('#/main/contact') ||
      !document.querySelector('[data-tqq-profile-body="buddy"]')) return false
  const nav = document.querySelector('.container-sidebar.sidebar .sidebar__nav [data-tqq-nav-caption="空间"]')
  if (!nav || nav.matches('[disabled],[aria-disabled="true"]')) return false
  const button = nav.querySelector('[aria-label="空间"],[aria-label="QQ空间"],[role="button"],.nav-item-activator') || nav
  button.click()
  return true
})()`

function createWarmup({app,BrowserWindow}) {
  const jobs = new WeakMap()
  return function warm(sender, session, account, ready) {
    const old = jobs.get(session)
    if (old && old.account === account && (old.pending || Date.now() < old.until)) return old.pending || Promise.resolve(false)
    const entry = {account,until:Date.now()+60000}
    jobs.set(session,entry)
    entry.pending = start(sender,ready).finally(()=>{entry.pending=null})
    return entry.pending
  }

  async function start(sender,ready) {
    const watchers = []
    const visible = new Set()
    let own = null
    function listen(target,event,fn) {
      target.on(event,fn)
      watchers.push(()=>target.removeListener(event,fn))
    }
    function watch(win) {
      if (win.isDestroyed() || visible.has(win) || win.webContents===sender) return
      const wc = win.webContents
      function match(url) {
        if (own || !spacePage(url) || win.isDestroyed() || win.isVisible()) return
        own = {win,opacity:win.getOpacity(),focusable:win.isFocusable()}
        win.setFocusable(false)
        win.setOpacity(0)
      }
      listen(wc,'did-start-navigation',(e,url,_same,main)=>{
        if(main!==false)match(typeof url === 'string' ? url : e.url)
      })
      listen(wc,'did-navigate-in-page',(_e,url,main)=>{if(main!==false)match(url)})
      listen(wc,'did-navigate',(_e,url)=>match(url))
      listen(win,'ready-to-show',()=>match(wc.getURL()))
    }
    try {
      const windows=BrowserWindow.getAllWindows()
      if (windows.some(w=>!w.isDestroyed() && w.isVisible() && spacePage(w.webContents.getURL()))) return false
      for(const win of windows) {
        if (win.isVisible())visible.add(win)
        else watch(win)
      }
      listen(app,'browser-window-created',(_e,win)=>watch(win))
      if (!await sender.executeJavaScript(openOwnSpace)) return false
      for (let i=0;i<34;i++) {
        await new Promise(resolve=>setTimeout(resolve,i<3 ? 50 : 150))
        if (sender.isDestroyed())return false
        if (await ready())return true
      }
      return false
    } finally {
      for (const undo of watchers)undo()
      if (own && !own.win.isDestroyed()) {
        const {win,opacity,focusable}=own
        try {win.hide()} finally {
          win.setOpacity(opacity)
          win.setFocusable(focusable)
        }
      }
    }
  }
}
module.exports = {createWarmup,spacePage}

'use strict';

// An 82 pt rail starting at x=8 has its centre at x=49. The native
// three-button group is about 51 by 14 pt. Electron takes its top left.
const target = {x: 24, y: 19};
const windows = new WeakMap();
const centered = p => p?.x === target.x && p?.y === target.y;

function position(win, entry) {
  try {
    if (win.isDestroyed()) return false;
    const on = entry.active && !win.isFullScreen() && !win.isSimpleFullScreen?.();
    if (on) {
      if (!centered(win.getWindowButtonPosition())) win.setWindowButtonPosition(target);
      return centered(win.getWindowButtonPosition());
    }
    // Leave a later change from the host or a different theme alone.
    if (centered(win.getWindowButtonPosition())) win.setWindowButtonPosition(entry.original);
  } catch { /* Some window styles cannot move native buttons. */ }
  return false;
}

ctx.ipc.handle('align', ({sender}, active, ...extra) => {
  if (process.platform !== 'darwin' || typeof active !== 'boolean' || extra.length ||
      !sender || sender.isDestroyed() || sender.getType() !== 'window') return false;
  const win = ctx.BrowserWindow.fromWebContents(sender);
  if (!win || win.webContents !== sender || win.isDestroyed() || win.getParentWindow?.() ||
      !win.setWindowButtonPosition || !win.getWindowButtonPosition) return false;
  let entry = windows.get(win);
  if (!entry) {
    if (!active) return false;
    entry = {active: false, original: null};
    windows.set(win, entry);
    const reset = () => {
      if (!entry.active) return;
      entry.active = false;
      position(win, entry);
    };
    // did-navigate is a document navigation. Changing chat tabs in the
    // same document does not reset the buttons.
    sender.on('did-navigate', reset);
    sender.on('render-process-gone', reset);
    win.on('enter-full-screen', () => { if (entry.active) position(win, entry); });
    win.on('leave-full-screen', () => { if (entry.active) position(win, entry); });
  }
  if (active && !entry.active) {
    try { entry.original = win.getWindowButtonPosition(); } catch { return false; }
  }
  if (!active && !entry.active) return false;
  entry.active = active;
  return position(win, entry);
});

'use strict';

// A rail at (8,8), 82 pt wide. Button centres within it are (18,18),
// (41,18), (64,18). Electron takes the top left of the close button.
const target = {x: 19, y: 19};
let spacing;
if (process.platform === 'darwin') {
  try { spacing = require('./spacing.node'); } catch { /* native spacing */ }
}
const windows = new WeakMap();
const centered = p => p?.x === target.x && p?.y === target.y;

function position(win, entry) {
  try {
    if (win.isDestroyed()) return false;
    const on = entry.active && !win.isFullScreen() && !win.isSimpleFullScreen?.();
    if (on) {
      if (!centered(win.getWindowButtonPosition())) win.setWindowButtonPosition(target);
      if (spacing && win.getMediaSourceId) {
        const number = Number(win.getMediaSourceId().split(':')[1]);
        if (number && spacing(number, true)) entry.number = number;
      }
      return centered(win.getWindowButtonPosition());
    }
    if (entry.number) spacing(entry.number, false);
    entry.number = null;
    // Leave a later change from the host or a different theme alone.
    if (centered(win.getWindowButtonPosition())) {
      win.setWindowButtonPosition(entry.original);
    }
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

(() => {
  'use strict';
  const root = document.documentElement;
  const marker = 'data-tqq-traffic-centered';
  const wide = window.matchMedia('(min-width: 820px) and (min-height: 520px)');
  const native = () => root.hasAttribute('data-tqq-native') && root.hasAttribute('data-tqq-desktop');
  let rail, desired = false, version = 0, frame = 0, recheck = false, hidden = false;
  const observer = new MutationObserver(schedule);

  function bind() {
    observer.disconnect();
    observer.observe(root, {attributes: true, attributeFilter: ['data-tqq-native','data-tqq-desktop']});
    if (!native()) return;
    rail = document.querySelector('.global-container .container-sidebar.sidebar');
    if (!rail) {
      observer.observe(document.body, {childList: true, subtree: true});
      return;
    }
    // Observe only the shell ancestors, never the transcript on a mounted page.
    for (let el = rail.parentElement; el && el !== root; el = el.parentElement)
      observer.observe(el, {childList: true});
  }
  async function update(on, refresh = false) {
    if (!refresh && on === desired) return;
    desired = on;
    const ticket = ++version;
    if (!on) root.removeAttribute(marker);
    let ok = false;
    try { ok = await api.invoke('align', on); } catch { /* compact fallback */ }
    if (ticket === version) root.toggleAttribute(marker, on && ok === true);
  }
  function schedule() {
    if (hidden || frame) return;
    // Coalesce temporary marker removal when QQ swaps its two-column view.
    frame = requestAnimationFrame(() => {
      frame = 0;
      bind();
      const on = wide.matches && native() && !!rail?.isConnected;
      const force = recheck && on;
      recheck = false;
      if (desired && !on && wide.matches) {
        // The new column reports its width in the next ResizeObserver pass.
        frame = requestAnimationFrame(() => {
          frame = 0;
          bind();
          update(wide.matches && native() && !!rail?.isConnected);
        });
      } else update(on, force);
    });
  }
  function refresh() {
    recheck = true;
    schedule();
  }
  wide.addEventListener('change', schedule);
  window.addEventListener('fullscreenchange', refresh);
  window.addEventListener('resize', refresh);
  window.addEventListener('pagehide', () => {
    hidden = true;
    observer.disconnect();
    cancelAnimationFrame(frame);
    frame = 0;
    update(false);
  });
  window.addEventListener('pageshow', () => { hidden = false; schedule(); });
  bind();
  schedule();
})();

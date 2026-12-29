(() => {
  'use strict';
  const root = document.documentElement;
  const marker = 'data-tqq-traffic-centered';
  const wide = window.matchMedia('(min-width: 650px) and (min-height: 420px)');
  const native = () => root.hasAttribute('data-tqq-native') && root.hasAttribute('data-tqq-desktop');
  let rail, desired = false, version = 0, frame = 0, recheck = false, hidden = false;
  const observer = new MutationObserver(schedule);

  // Measure only the shell. No hit area is placed over a search field, a
  // contact, a window button, the resize divider or the conversation list.
  const sizes=typeof ResizeObserver==='function' ? new ResizeObserver(refresh) : null;
  let watched=new Set();
  function dragAreas() {
    const areas=[], next=new Set();
    const measure=el=>{
      if (!el?.getBoundingClientRect) return;
      next.add(el);
      const r=el.getBoundingClientRect();
      return r.width && r.height ? r : null;
    };
    const rect=sel=>measure(document.querySelector(sel));
    const add=(left,top,right,bottom)=>{
      const x=Math.ceil(left), y=Math.ceil(top), w=Math.floor(right)-x, h=Math.floor(bottom)-y;
      if (w>=6 && h>=5) areas.push(x,y,w,h);
    };
    const side=measure(rail);
    if (!side || !rail.querySelectorAll) return [];
    const title=rect('.global-container .topbar-content');
    const profile=rect('.global-container .topbar-profile');
    const compose=rect('[data-tqq-window-list] .contact-adder-btn');
    if (title && profile) {
      add(Math.max(profile.right+3,title.left+44,91),Math.max(5,title.top),Math.min(title.right-6,(compose?.left ?? title.right-46)-3),Math.min(54,title.bottom-2));
    }
    const head=document.querySelector('.global-container .chat-header');
    const box=measure(head);
    if (box && box.top<52) {
      const caption=measure(head.querySelector('.panel-header__title'));
      const name=measure(head.querySelector('[data-tqq-group-name],[data-tqq-dm-lines],.chat-header__contact-name')) || caption;
      const actions=measure(head.querySelector('.panel-header__action,.chat-header__right,.func-bar'));
      if (name && actions && caption) {
        const right=actions.top<name.bottom ? actions.left : caption.right;
        add(Math.max(91,name.right+4),Math.max(5,box.top),right-3,Math.min(55,caption.bottom));
      }
      add(Math.max(91,box.left),4,box.right,Math.min(13,box.top));
    }
    const rows=Array.from(rail.querySelectorAll('[data-tqq-nav-caption],button,[role="button"],.nav-item,.func-menu__item_wrap,.func-menu-more-component,.sidebar__lower .tab-item'),measure)
      .filter(r=>r && r.bottom>side.top && r.top<side.bottom).sort((a,b)=>a.top-b.top);
    let cursor=Math.max(40,side.top+34), gap=0, start=0;
    for (const r of rows.concat({top:side.bottom-46,bottom:side.bottom})) {
      if (r.top-cursor>gap) { gap=r.top-cursor; start=cursor; }
      cursor=Math.max(cursor,r.bottom);
    }
    if (rows.length && gap>18) add(side.left+4,start+4,Math.min(90,side.right-4),start+gap-4);
    for (const el of watched) if (!next.has(el)) sizes?.unobserve(el);
    for (const el of next) if (!watched.has(el)) sizes?.observe(el);
    watched=next;
    return areas;
  }


  function bind() {
    observer.disconnect();
    observer.observe(root, {attributes: true, attributeFilter: ['data-tqq-native','data-tqq-desktop']});
    if (!native()) return;
    const top=document.querySelector('.global-container .topbar-content');
    if (top) observer.observe(top,{attributes:true,attributeFilter:['data-tqq-page-name','data-tqq-profile-open']});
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
    if (!on) { sizes?.disconnect(); watched.clear(); }
    try { ok = await api.invoke('align', on, on ? dragAreas() : []); } catch { /* compact fallback */ }
    if (ticket === version) root.toggleAttribute(marker, on && ok === true);
  }
  function schedule() {
    if (hidden || frame) return;
    // Coalesce temporary marker removal when QQ swaps its two-column view.
    frame = requestAnimationFrame(() => {
      frame = 0;
      bind();
      const on = wide.matches && native() && !!rail?.isConnected;
      const force = (recheck || !!sizes) && on;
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

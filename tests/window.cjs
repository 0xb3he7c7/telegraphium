'use strict';
// Run with node tests/window.cjs [path/to/mac-window]. No Electron or GUI.
const {strict: assert} = require('node:assert');
const {EventEmitter} = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.resolve(process.argv[2] || path.join(__dirname,'../mac-window'));
const source = name => fs.readFileSync(path.join(dir,name),'utf8');
const manifest = JSON.parse(source('package.json'));
const target = {x:19,y:19};
const windows = new WeakMap();
function setup(original = null) {
  const sender = Object.assign(new EventEmitter(), {isDestroyed:()=>false,getType:()=>'window'});
  const win = Object.assign(new EventEmitter(), {
    webContents:sender, full:false, pos:original, calls:0,
    isDestroyed:()=>false, isFullScreen(){return this.full;},
    getWindowButtonPosition(){return this.pos;},
    setWindowButtonPosition(p){this.pos=p && {...p};this.calls++;}
  });
  windows.set(sender,win);
  return win;
}
function host(platform='darwin') {
  let fn;
  const ctx={BrowserWindow:{fromWebContents:s=>windows.get(s)},ipc:{handle(method,handler){assert.equal(method,'align');fn=handler;}}};
  vm.runInNewContext(source(manifest.main),{process:{platform},ctx});
  return (win,...args)=>fn({sender:win.webContents},...args);
}
const align=host();
const a=setup({x:4,y:13}), other=setup();
assert.equal(host('linux')(a,true),false);
assert.equal(align(a,{x:22,y:4}),false);
assert.equal(align(a,true,target),false);
assert.equal(align(a,true,[130,8,60,36]),false);
a.webContents.getURL=()=> 'app://./renderer/index.html?webcontentsid=2#/main/message';
assert.equal(align(a,true,[130,8,60]),false);
assert.equal(align(a,true,[130,8,60,NaN]),false);
assert.equal(align(a,true,[12,10,60,20]),false); // traffic lights
assert.equal(align(a,true,[300,180,90,32]),false); // chat body
assert.equal(align(a,true,[12,300,70,150],1),false);
assert.equal(a.calls,0);
assert.equal(align(a,true),true);
assert.deepEqual(a.pos,target);
assert.equal(other.calls,0);
assert.equal(align(a,true,[149,9,133,40,12,330,70,180]),true);
align(a,true);assert.equal(a.calls,1);
a.full=true;a.emit('enter-full-screen');assert.deepEqual(a.pos,{x:4,y:13});
a.full=false;a.emit('leave-full-screen');assert.deepEqual(a.pos,target);
a.webContents.emit('did-navigate-in-page');assert.deepEqual(a.pos,target);
a.webContents.emit('did-navigate');assert.deepEqual(a.pos,{x:4,y:13});
align(other,true);align(other,false);assert.equal(other.pos,null);
const bad=setup();bad.getParentWindow=()=>a;assert.equal(align(bad,true),false);
delete bad.getParentWindow;delete bad.setWindowButtonPosition;assert.equal(align(bad,true),false);
const claimed=setup();windows.set(claimed.webContents,a);assert.equal(align(claimed,true),false);
const stale=setup();stale.setWindowButtonPosition=()=>{};assert.equal(align(stale,true),false);
const manual=setup();align(manual,true);manual.pos={x:8,y:8};align(manual,false);assert.deepEqual(manual.pos,{x:8,y:8});
const fullscreen=setup();fullscreen.full=true;assert.equal(align(fullscreen,true),false);assert.equal(fullscreen.calls,0);

async function testPage() {
  const win=setup(),tokens=new Set(), marker='data-tqq-traffic-centered';
  const root={hasAttribute:k=>tokens.has(k),removeAttribute:k=>tokens.delete(k),toggleAttribute(k,v){v?tokens.add(k):tokens.delete(k);}};
  const body={parentElement:root}, rail={parentElement:body,isConnected:false};
  let notify, i=0, defer, late;
  const frames=new Map(),events=new EventEmitter(),wide={matches:true,addEventListener:(k,f)=>events.on(k,f)};
  const fake={
    document:{body,documentElement:root,querySelector:()=>rail.isConnected?rail:null},
    window:{matchMedia:q=>{assert.equal(q,'(min-width: 650px) and (min-height: 420px)');return wide;},addEventListener:(k,f)=>events.on(k,f)},
    api:{invoke(method,active){assert.equal(method,'align');const ret=align(win,active);if(defer){defer=false;return new Promise(resolve=>late=()=>resolve(ret));}return ret;}},
    MutationObserver:class{constructor(cb){notify=cb;}observe(){} disconnect(){}},
    requestAnimationFrame:fn=>{frames.set(++i,fn);return i;},cancelAnimationFrame:id=>frames.delete(id)
  };
  async function tick() {
    const batch=[...frames.values()];frames.clear();batch.forEach(fn=>fn());
    await new Promise(resolve=>setImmediate(resolve));
  }
  vm.runInNewContext(source(manifest.renderer[0]),fake);
  await tick();assert.equal(win.calls,0);
  tokens.add('data-tqq-native');tokens.add('data-tqq-desktop');notify();await tick();assert.equal(win.calls,0);
  rail.isConnected=true;notify();await tick();assert(tokens.has(marker));assert.deepEqual(win.pos,target);
  tokens.delete('data-tqq-desktop');notify();await tick();
  tokens.add('data-tqq-desktop');notify();await tick();assert.equal(win.calls,1);
  wide.matches=false;events.emit('change');await tick();assert.equal(win.pos,null);assert(!tokens.has(marker));
  wide.matches=true;events.emit('change');await tick();assert.deepEqual(win.pos,target);
  win.full=true;win.emit('enter-full-screen');events.emit('resize');await tick();assert(!tokens.has(marker));
  win.full=false;win.emit('leave-full-screen');events.emit('resize');await tick();assert(tokens.has(marker));
  rail.isConnected=false;notify();await tick();await tick();assert.equal(win.pos,null);
  rail.isConnected=true;defer=true;notify();await tick();events.emit('pagehide');late();await tick();
  assert.equal(win.pos,null);assert(!tokens.has(marker));
}
async function testDragAreas() {
  const box=(left,top,width,height)=>({getBoundingClientRect:()=>({left,top,width,height,right:left+width,bottom:top+height})});
  const rail=Object.assign(box(8,8,82,695),{isConnected:true,querySelectorAll:()=>[box(14,42,70,68),box(14,246,70,68),box(32,657,34,34)]});
  const title=box(98,8,206,46),face=box(105,11,36,40),compose=box(258,13,36,36);
  const name=box(319,14,96,34),actions=box(440,11,212,40);
  const header=Object.assign(box(310,9,342,40),{
    querySelector(sel){return sel.includes('action')?actions:sel.includes('group-name')?name:box(310,11,121,40)}
  });
  let resize,areas;
  const root={hasAttribute:()=>true,removeAttribute(){},toggleAttribute(){}};
  const doc={documentElement:root,querySelector(sel) {
    if(sel.includes('container-sidebar'))return rail;
    if(sel.includes('topbar-content'))return title;
    if(sel.includes('topbar-profile'))return face;
    if(sel.includes('contact-adder-btn'))return compose;
    if(sel.includes('chat-header'))return header;
  }};
  const queue=[];
  vm.runInNewContext(source(manifest.renderer[0]),{
    document:doc, window:{matchMedia:()=>({matches:true,addEventListener(){}}),addEventListener(){}},
    api:{async invoke(method,on,rects){assert.equal(on,true);areas=Array.from(rects);return true}},
    MutationObserver:class {observe(){} disconnect(){}},
    ResizeObserver:class {constructor(cb){resize=cb}observe(){}unobserve(){}disconnect(){}},
    requestAnimationFrame(fn){queue.push(fn);return 1}
  });
  const covers=(x,y)=>areas.some((v,i)=>i%4===0 && x>=v && x<v+areas[i+2] && y>=areas[i+1] && y<areas[i+1]+areas[i+3]);
  queue.shift()();
  for (const [x,y] of [[189,29],[48,502],[427,30],[548,7]])assert(covers(x,y),'expected blank drag surface');
  for (const [x,y] of [[26,26],[118,23],[274,29],[175,64],[302,30],[48,90],[48,675],[374,29],[547,26],[470,200]])assert(!covers(x,y),'interactive control covered');
  Object.assign(face,box(105,11,340,40));
  Object.assign(name,box(319,14,114,34));
  resize();queue.shift()();
  assert(!covers(189,29) && !covers(427,30),'expanded controls retain their clicks');
}
testPage().then(testDragAreas).then(()=>console.log('mac-window mock checks passed')).catch(e=>{console.error(e);process.exitCode=1;});

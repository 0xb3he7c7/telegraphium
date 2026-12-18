'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {EventEmitter} = require('node:events')
const {createRequire} = require('node:module')
const vm = require('node:vm')
const dir = path.join(__dirname,'..',fs.existsSync(path.join(__dirname,'../relations/package.json')) ?
  'relations' : 'plugins-optional/telegraphium-relations')
const {sinceMs,parse,embeddedSpace} = require(path.join(dir,'friendship.cjs'))
const selected = require(path.join(dir,'selected.cjs'))
const account='1000001', peer='1000002', added=1716159600
const confirmed={uid:'u_test',selfUid:'u_self',own:account,uin:peer}
const response=data=>JSON.stringify({code:0,data:{friendUin:peer,isFriend:1,...data}})

test('use explicit friendship timestamps only, in seconds or milliseconds',()=>{
  for (const t of [added,added*1000,String(added)]) assert.equal(sinceMs(t),added*1000)
  for (const t of [true,{},0,'0','',-1,'2023-01-01',Date.now()+86400000]) assert.equal(sinceMs(t),null)
  assert.equal(parse(response({regTime:added,addTime:added,reqTime:added,common:{group:[]}}),account,peer).since,null)
})
test('same-name groups are distinct and an explicit count can exceed the available names',()=>{
  const data=parse(response({addFriendTime:added,common:{group:[{name:'拍照'},{name:'拍照'}]}}),account,peer)
  assert.equal(data.since,added*1000)
  assert.equal(data.count,2)
  assert.equal(data.groups.length,2)
  const sample=parse(response({common_group_num:3,common:{group:[{name:'甲',code:'520015'},{name:'乙',code:'520015'}]}}),account,peer)
  assert.equal(sample.count,3)
  assert.equal(sample.groups.length,1)
})
test('zero, missing, login expired and wrong identities stay distinct',()=>{
  assert.equal(parse(response({common:{group:[]}}),account,peer).count,0)
  assert.equal(parse(response({addFriendTime:added}),account,peer).count,null)
  assert.equal(parse(response({common_group_num:4}),account,peer).count,4)
  assert.equal(parse('{"code":-3000}',account,peer).status,'space')
  for(const raw of ['<html>','callback({})',response({}),response({isFriend:0,addFriendTime:added}),
    response({friendUin:'999999',addFriendTime:added}),response({activeUin:'222222',addFriendTime:added})]){
    assert.notEqual(parse(raw,account,peer).status,'ok')
  }
})
test('the selected QQ contact, logged-in account and visible number must agree',()=>{
  const host={nodeType:1,contains:()=>true,matches:s=>s==='.profile'}
  const store={uid:'u_test',detailInfo:{uid:'u_test',uin:peer},authStore:{authData:{uid:'u_self',uin:account}}}
  const model={uid:'u_test',selfUid:'u_self',isFriend:true,profileStore:store}
  const card={isConnected:true,getClientRects:()=>[{}],closest:()=>null,
    querySelector:s=>s.includes('uin-box')?{textContent:'QQ '+peer}:null,
    _vnode:{el:host,component:{ctx:model,vnode:{el:host}}}}
  const read=()=>vm.runInNewContext('('+selected.toString()+')()',{document:{querySelector:()=>card}})
  assert.equal(read().uin,peer)
  store.detailInfo.uid='u_old'
  assert.equal(read(),null)
  store.detailInfo.uid=model.uid
  model.isFriend=false
  assert.equal(read(),null)
  model.isFriend=true
  model.selfUid=model.uid
  assert.equal(read(),null)
})
function spaceFixture(){
  let id=account
  const calls=[]
  const session={
    cookies:{get:async opts=>{
      assert.deepEqual(opts,{url:'https://h5.qzone.qq.com/',name:'uin'})
      return [{value:'o0'+id}]
    }},
    fetch:async(url,opts)=>{
      calls.push([url,opts])
      return {ok:true,redirected:false,headers:{get:()=>null},
        text:async()=>response({addFriendTime:added,common:{group:[{name:'海岸'}]}})}
    }
  }
  const app=new EventEmitter()
  const electron={app,session:{fromPartition:name=>{
    assert.equal(name,'persist:qzone-view-'+account)
    return session
  }}}
  const space=embeddedSpace(electron)
  const request=()=>space(account,peer,new AbortController().signal)
  return {calls,electron,session,request,setId:v=>{id=v}}
}

test('only the matching built-in QQ Space session can issue the fixed read-only request',async()=>{
  const f=spaceFixture()
  f.setId('')
  assert.equal((await f.request()).status,'space')
  f.setId('9999999')
  assert.equal((await f.request()).status,'space')
  assert.equal(f.calls.length,0)
  f.setId(account)
  assert.equal((await f.request()).count,1)
  const [uri,opts]=f.calls[0],url=new URL(uri)
  assert.equal(url.origin,'https://user.qzone.qq.com')
  assert.equal(url.searchParams.get('passiveuin'),peer)
  assert.equal(url.searchParams.get('activeuin'),account)
  assert.deepEqual([opts.method,opts.redirect,opts.cache],['GET','error','no-store'])
  assert(!opts.headers && !opts.body)
  assert.equal((await f.request()).status,'ok')
})
test('a change of account during a read discards all data',async()=>{
  const f=spaceFixture()
  const original=f.session.fetch
  f.session.fetch=(...args)=>{f.setId('1000013');return original(...args)}
  assert.deepEqual(await f.request(),{status:'space'})
})
test('cold start uses only the client Space partition, without opening a page',async()=>{
  const f=spaceFixture()
  f.electron.session={fromPartition:name=>{
    assert.equal(name,'persist:qzone-view-'+account)
    return f.session
  }}
  assert.equal((await f.request()).count,1)
  assert.equal(f.calls.length,1)
})
test('unrelated frames, changed selection and cancellation never get a stale record',async()=>{
  const f=spaceFixture(),methods={}
  const ctx={electron:f.electron,ipc:{handle:(name,handler)=>methods[name]=handler}}
  const entry=path.join(dir,'main.cjs')
  vm.runInNewContext(fs.readFileSync(entry,'utf8'),{ctx,require:createRequire(entry),AbortController,setTimeout,clearTimeout})
  let url='https://example.com',selection=confirmed
  const wc=Object.assign(new EventEmitter(),{mainFrame:{},getURL:()=>url,isDestroyed:()=>false,executeJavaScript:async()=>selection})
  const invoke=()=>methods.selected({sender:wc},'0000001')
  assert.equal(await invoke(),null)
  url='app://./renderer/index.html?webcontentsid=2#/main/contact/profile'
  const ok=await invoke()
  assert.equal(ok.uin,peer)
  assert.equal(ok.count,1)
  assert.equal((await invoke()).count,1)
  assert.equal(f.calls.length,1,'a second visit should be served from memory')
  selection={...confirmed,selfUid:'u_switched_account'}
  assert.equal((await invoke()).count,1)
  assert.equal(f.calls.length,2,'do not serve the previous account cache')
  selection=confirmed
  const original=f.session.fetch
  f.session.fetch=(...args)=>{selection={...confirmed,uid:'u_switched'};return original(...args)}
  assert.equal(await invoke(),null)
  selection=confirmed
  f.session.fetch=(...args)=>{methods.cancel({sender:wc});return original(...args)}
  assert.equal(await invoke(),null)
  assert.equal(wc.listenerCount('destroyed'),0)
})

test('native cold start coalesces, never hides an existing window, and restores the new one',async()=>{
  const {createWarmup}=require(path.join(dir,'warm.cjs'))
  const app=new EventEmitter(),session={}
  let invoked=0,hidden=0,focused=true,opacity=1
  const page='app://./renderer/index.html?webcontentsid=4#/qzone'
  const wc=Object.assign(new EventEmitter(),{getURL:()=>page})
  const win=Object.assign(new EventEmitter(),{
    isDestroyed:()=>false,isVisible:()=>false,webContents:wc,
    getOpacity:()=>opacity,setOpacity:x=>opacity=x,isFocusable:()=>focused,
    setFocusable:x=>focused=x,hide:()=>hidden++
  })
  const existing={isVisible:()=>true,isDestroyed:()=>false,webContents:wc}
  const windows=[existing]
  const start=createWarmup({app,BrowserWindow:{getAllWindows:()=>windows}})
  const sender={isDestroyed:()=>false,executeJavaScript:async()=>{
    invoked++
    app.emit('browser-window-created',{},win)
    wc.emit('did-start-navigation',{},page,false,true)
    assert.equal(opacity,0)
    assert(!focused)
    return true
  }}
  assert.equal(await start(sender,{},account,async()=>true),false)
  assert.equal(invoked,0)
  windows.length=0
  const one=start(sender,session,account,async()=>true),two=start(sender,session,account,async()=>true)
  assert.equal(await one,true)
  assert.equal(await two,true)
  assert.equal(invoked,1)
  assert.equal(hidden,1)
  assert.equal(opacity,1)
  assert(focused)
  assert.equal(wc.listenerCount('did-start-navigation'),0)
  assert.equal(app.listenerCount('browser-window-created'),0)
})

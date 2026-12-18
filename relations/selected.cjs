'use strict'

// Executed only in QQ's main contacts view. Neither the caller nor the
// conversation history supplies a peer, account, or endpoint.
module.exports = function selectedFriend() {
  const card = document.querySelector('[data-tqq-directory] [data-tqq-profile-body="buddy"]')
  if (!card?.isConnected || !card.getClientRects().length ||
      card.closest('[hidden],[aria-hidden="true"]') || card.querySelector('[data-tqq-profile-action="edit"]')) return null
  const shown = card.querySelector('.buddy-profile__info-uin .uin-box')?.textContent?.trim()
  const uin = shown?.match(/^(?:QQ\s*)?([1-9]\d{4,11})$/i)?.[1]
  if (!uin) return null
  let mount = card
  while (mount && !mount._vnode) mount = mount.parentElement
  const stack = [mount?._vnode], seen = new Set()
  while (stack.length && seen.size < 2500) {
    const v = stack.pop()
    if (!v || typeof v !== 'object' || seen.has(v)) continue
    seen.add(v)
    if (v.el?.nodeType === 1 && !v.el.contains(card)) continue
    const vm = v.component
    if (vm && !vm.isUnmounted) {
      const host = vm.vnode?.el
      if (host?.nodeType === 1 && host.matches('.profile') && host.contains(card)) {
        const model = vm.ctx, store = model?.profileStore
        const uid = model?.uid, selfUid = model?.selfUid
        if (model?.isFriend !== true || !store || !uid || !selfUid || uid === selfUid ||
            typeof uid !== 'string' || typeof selfUid !== 'string' || (store.uid && store.uid !== uid)) return null
        const detail = store.detailInfo
        const records = [detail,detail?.simpleInfo,detail?.simpleInfo?.coreInfo].filter(Boolean)
        if (!records.some(r => r.uid === uid && String(r.uin) === uin) ||
            records.some(r => (r.uid && r.uid !== uid) || (r.uin && String(r.uin) !== uin))) return null
        const self = store.authStore?.authData || store.authStore?.selfInfo
        if (self?.uid !== selfUid || !/^[1-9]\d{4,11}$/.test(String(self.uin)) || String(self.uin) === uin) return null
        return {uid, selfUid, uin, own: String(self.uin)}
      }
      stack.push(vm.subTree)
    }
    if (Array.isArray(v.children)) stack.push(...v.children)
    if (v.suspense?.activeBranch) stack.push(v.suspense.activeBranch)
  }
  return null
}

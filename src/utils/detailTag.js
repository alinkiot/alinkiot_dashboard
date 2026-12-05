// 详情页标签栏：标题换成具体对象名称，图标沿用对应列表菜单的图标
function findMenuIcon(routes, component) {
  for (const r of routes || []) {
    if (r.meta && r.meta.component === component && r.meta.icon) return r.meta.icon
    const found = findMenuIcon(r.children, component)
    if (found) return found
  }
  return undefined
}

// icon 可显式指定；不传则取列表菜单的图标
export function updateDetailTag(vm, title, listComponent, icon) {
  if (!title) return
  const route = vm.$route
  const useIcon = icon || findMenuIcon(vm.$store.getters.sidebarRouters, listComponent)
  const meta = Object.assign({}, route.meta, useIcon ? { icon: useIcon } : {})
  vm.$store.dispatch('tagsView/updateVisitedView', Object.assign({}, route, { meta, title }))
}

// 标签栏里一个标签的唯一标识。
// 默认按路径区分；路由 meta 里设置了 multiTab 的详情页（产品详情、设备详情），
// 路径相同但 query.id 不同，视为不同标签，可同时打开多个。
export function tagKey(view) {
  if (!view) return ''
  const path = view.path
  if (view.meta && view.meta.multiTab && view.query && view.query.id !== undefined) {
    return path + '?id=' + view.query.id
  }
  return path
}

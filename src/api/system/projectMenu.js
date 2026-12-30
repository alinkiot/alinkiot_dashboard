import request from '@/utils/request'

// 查询项目菜单列表（分页）
export function listProjectMenu(query) {
  return request({
    url: '/system/project_menu/list',
    method: 'get',
    params: query
  })
}

// 查询项目菜单详细
export function getProjectMenu(id) {
  return request({
    url: '/system/project_menu/' + id,
    method: 'get'
  })
}

// 新增项目菜单（返回 data.id）
export function addProjectMenu(data) {
  return request({
    url: '/system/project_menu',
    method: 'post',
    data: data
  })
}

// 修改项目菜单（body 带 id，只更新带上的字段）
export function updateProjectMenu(data) {
  return request({
    url: '/system/project_menu',
    method: 'put',
    data: data
  })
}

// 删除项目菜单（逗号分隔可批量）
export function delProjectMenu(id) {
  return request({
    url: '/system/project_menu/' + id,
    method: 'delete'
  })
}

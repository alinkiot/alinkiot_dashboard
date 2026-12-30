import request from '@/utils/request'

// 子账号管理：增删改查、状态、重置密码沿用 api/system/user.js（/system/user/*），这里只放规格 3.2/3.3/3.6 里的补充接口

// 租户角色下拉（/system/role/optionselect）。管理员建子账号时带 tenantId，返回该租户的租户角色
export function roleOptions(query) {
  return request({
    url: '/system/role/optionselect',
    method: 'get',
    params: query
  })
}

// 管理员视图“所属租户”下拉：租户主账号列表
export function listTenantOwners(query) {
  return request({
    url: '/system/user/list',
    method: 'get',
    params: { pageNum: 1, pageSize: 1000, ...query, accountType: '1' }
  })
}

// 子账号被授权的项目列表
export function listUserProjects(userId) {
  return request({
    url: '/system/user/' + userId + '/projects',
    method: 'get'
  })
}

// 邀请注册链接（仅项目管理员）。GET 无有效邀请时 data 为 null；POST 生成新码并使旧码作废；DELETE 作废
export function getInvite() {
  return request({ url: '/system/subuser/invite', method: 'get' })
}
export function createInvite() {
  return request({ url: '/system/subuser/invite', method: 'post' })
}
export function revokeInvite() {
  return request({ url: '/system/subuser/invite', method: 'delete' })
}

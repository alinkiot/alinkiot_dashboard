import request from '@/utils/request'

// 项目授权成员（规格 3.6）

// 项目授权成员列表：data:[{userId,userName,nickName,roleName,access}]，access 为 r 只读 / w 可写
export function listProjectMembers(projectId) {
  return request({
    url: '/system/project/' + projectId + '/members',
    method: 'get'
  })
}

// 整体覆盖项目授权成员：members:[{userId,access}]
export function saveProjectMembers(projectId, members) {
  return request({
    url: '/system/project/' + projectId + '/members',
    method: 'put',
    data: { members }
  })
}

// 候选成员：租户子账号。管理员需带 tenantId（项目所属租户），主账号由会话决定
export function listSubAccounts(query) {
  return request({
    url: '/system/user/list',
    method: 'get',
    params: { pageNum: 1, pageSize: 1000, ...query, accountType: '2' }
  })
}

import request from '@/utils/request'

// 项目授权成员（规格 3.6）

// 项目授权成员列表：data:[{userId,userName,nickName,roleName,access,dataScope,status,expireTime}]，另有 version（字符串）
// access：r 只读 / w 可写；dataScope：1 全租户 / 5 仅本人 / 2 仅授权项目；status：0 正常 / 1 停用
export function listProjectMembers(projectId) {
  return request({
    url: '/system/project/' + projectId + '/members',
    method: 'get'
  })
}

// 整体覆盖项目授权成员：body {members:[{userId,access}], version}，version 为最近一次 GET 拿到的值。
// 成功返回 data:[新成员列表]；并发冲突返回 409。rawError：409 等失败不弹统一提示，由调用方处理
export function saveProjectMembers(projectId, members, version) {
  return request({
    url: '/system/project/' + projectId + '/members',
    method: 'put',
    data: { members, version },
    rawError: true
  })
}

// 候选成员：租户子账号。管理员需带 tenantId（项目 owner，即租户主账号 id），主账号由会话决定
export function listSubAccounts(query) {
  return request({
    url: '/system/user/list',
    method: 'get',
    params: { pageNum: 1, pageSize: 1000, ...query, accountType: '2' }
  })
}

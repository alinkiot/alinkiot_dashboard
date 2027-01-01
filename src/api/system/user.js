import request from '@/utils/request'
import { parseStrEmpty, parseUserIdEmpty } from "@/utils/alinkiot";

// 查询用户列表
export function listUser(query) {
  return request({
    url: '/system/user/list',
    method: 'get',
    params: query
  })
}

// 群组等页面选人用的账号选项：GET /system/user/options（所有登录账号可调）。
// 返回本租户主账号和子账号，字段 userId、userName、nickName、accountType、status；管理员调用要带 tenantId
export function listUserOptions(query) {
  return request({
    url: '/system/user/options',
    method: 'get',
    params: query
  })
}

// 查询用户详细
export function getUser(userId) {
  return request({
    url: '/system/user/' + parseUserIdEmpty(userId),
    method: 'get'
  })
}

// 新增用户
export function addUser(data) {
  return request({
    url: '/system/user',
    method: 'post',
    data: data
  })
}

// 修改用户
export function updateUser(data) {
  return request({
    url: '/system/user',
    method: 'put',
    data: data
  })
}

// 删除用户
export function delUser(userId) {
  return request({
    url: '/system/user/' + userId,
    method: 'delete'
  })
}

// 删除项目管理员前预览将被删除的数据条数（仅平台账号）
// rawError：失败不弹提示，由调用方区分「后端未部署(404)」与「被拒绝」
export function removeTenantPreview(userId) {
  return request({
    url: '/system/user/' + userId + '/removePreview',
    method: 'get',
    rawError: true
  })
}

// 删除项目管理员及其全部数据（不可恢复），confirmUserName 必须与被删账号用户名一致
export function removeTenant(userId, confirmUserName) {
  return request({
    url: '/system/user/' + userId + '/removeTenant',
    method: 'post',
    data: { confirmUserName }
  })
}

// 用户密码重置
export function resetUserPwd(userId, password) {
  const data = {
    userId,
    password
  }
  return request({
    url: '/system/user/resetPwd',
    method: 'put',
    data: data
  })
}

// 用户状态修改
export function changeUserStatus(userId, status) {
  const data = {
    userId,
    status
  }
  return request({
    url: '/system/user/changeStatus',
    method: 'put',
    data: data
  })
}

// 查询用户个人信息
export function getUserProfile() {
  return request({
    url: '/system/user/profile',
    method: 'get'
  })
}

// 修改用户个人信息
export function updateUserProfile(data) {
  return request({
    url: '/system/user/profile',
    method: 'put',
    data: data
  })
}

// 用户密码重置
export function updateUserPwd(oldPassword, newPassword) {
  const data = {
    oldPassword,
    newPassword
  }
  return request({
    url: '/system/user/profile/updatePwd',
    method: 'put',
    params: data
  })
}

// 用户头像上传
export function uploadAvatar(data) {
  return request({
    url: '/upload',
    method: 'post',
    data: data
  })
}

// 查询授权角色
export function getAuthRole(userId) {
  return request({
    url: '/system/user/authRole/' + userId,
    method: 'get'
  })
}

// 保存授权角色
export function updateAuthRole(data) {
  return request({
    url: '/system/user/authRole',
    method: 'put',
    data: data
  })
}

// 标记/取消标记待清理（仅管理员，只能操作租户主账号）：lifecycle '1' 待清理、'0' 取消标记
export function updateUserLifecycle(data) {
  return request({
    url: '/system/user/lifecycle',
    method: 'put',
    data: data
  })
}

import request from '@/utils/request'
import {getProject} from "@/api/iot/system";

// 登录方法
export function login(username, password, code, uuid) {
  const data = {
    username,
    password,
    code,
    uuid
  }
  return request({
    url: '/login',
    headers: {
      isToken: false
    },
    method: 'post',
    data: data
  })
}

// 注册方法：username、password、confirmPassword、phone（必填）、nickName（选填）；不需要验证码
export function register(data) {
  return request({
    url: '/register',
    headers: {
      isToken: false
    },
    method: 'post',
    data: data
  })
}

// 校验邀请码（匿名）：{valid, tenantName}；rawError 避免失败时弹全局提示
export function checkInvite(code) {
  return request({
    url: '/register/invite/' + encodeURIComponent(code),
    headers: {
      isToken: false
    },
    method: 'get',
    rawError: true
  })
}

// 获取用户详细信息
export function getInfo() {
  return request({
    url: '/getInfo',
    method: 'get'
  })
}

// 退出方法
export function logout() {
  return request({
    url: '/logout',
    method: 'post'
  })
}

// 获取站点信息
export function siteInfo(project) {
  return request({
    url: '/siteInfo',
    headers: {
      isToken: false
    },
    method: 'get',
    params: { project: getProject(project) },
    timeout: 20000
  })
}

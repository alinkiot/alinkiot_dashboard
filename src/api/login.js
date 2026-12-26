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

// 注册方法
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
// withToken=true 时携带登录 token，后端会额外返回「前端私密配置」
export function siteInfo(project, withToken) {
  return request({
    url: '/siteInfo',
    // isToken === false 时请求拦截器不附带 token
    headers: withToken ? {} : { isToken: false },
    method: 'get',
    params: { project: getProject(project) },
    timeout: 20000
  })
}

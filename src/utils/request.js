import axios from 'axios'
import { Notification, Message, Loading } from 'element-ui'
import store from '@/store'
import { getToken } from '@/utils/auth'
import errorCode from '@/utils/errorCode'
import { formatError } from '@/utils/errorCode'
import { tansParams, blobValidate } from "@/utils/alinkiot";
import cache from '@/plugins/cache'
import { saveAs } from 'file-saver'

let downloadLoadingInstance;
let lastForbiddenTime = 0;
// 是否显示重新登录
export let isRelogin = { show: false };
// 能力探测时静默失败：on 为 true 期间，指向 probe 路径的失败请求不弹错误提示（如旧环境没有该接口）
export const silentProbe = { on: false, path: '' };
function isSilentProbe(url) {
  return silentProbe.on && !!silentProbe.path && String(url || '').indexOf(silentProbe.path) >= 0;
}

axios.defaults.headers['Content-Type'] = 'application/json;charset=utf-8'
// 创建axios实例
let baseURL = process.env.VUE_APP_BASE_API;
if(window.location.protocol === 'https:'){
  baseURL = baseURL.replace('http://', 'https://');
}
const service = axios.create({
  // axios中请求配置有baseURL选项，表示请求URL公共部分
  baseURL: baseURL,
  // 超时
  timeout: 45000
})

// request拦截器
service.interceptors.request.use(config => {
  // 是否需要设置 token
  const isToken = (config.headers || {}).isToken === false
  // 是否需要防止数据重复提交
  const isRepeatSubmit = (config.headers || {}).repeatSubmit === false
  if (getToken() && !isToken) {
    config.headers['Authorization'] = 'Bearer ' + getToken() // 让每个请求携带自定义token 请根据实际情况自行修改
  }

  const project = store.state.settings.project
  if(project){
    config.headers['project'] = project
  }

  // get请求映射params参数
  if (config.method === 'get' && config.params) {
    let url = config.url + '?' + tansParams(config.params);
    url = url.slice(0, -1);
    config.params = {};
    config.url = url;
  }
  if (!isRepeatSubmit && (config.method === 'post' || config.method === 'put')) {
    const requestObj = {
      url: config.url,
      data: typeof config.data === 'object' ? JSON.stringify(config.data) : config.data,
      time: new Date().getTime()
    }
    const sessionObj = cache.session.getJSON('sessionObj')
    if (sessionObj === undefined || sessionObj === null || sessionObj === '') {
      cache.session.setJSON('sessionObj', requestObj)
    } else {
      const s_url = sessionObj.url;                  // 请求地址
      const s_data = sessionObj.data;                // 请求数据
      const s_time = sessionObj.time;                // 请求时间
      const interval = 1000;                         // 间隔时间(ms)，小于此时间视为重复提交
      if (s_data === requestObj.data && requestObj.time - s_time < interval && s_url === requestObj.url) {
        const message = '数据正在处理，请勿重复提交';
        console.warn(`[${s_url}]: ` + message)
        return Promise.reject(new Error(message))
      } else {
        cache.session.setJSON('sessionObj', requestObj)
      }
    }
  }
  return config
}, error => {
    console.log(error)
    Promise.reject(error)
})

// 响应拦截器
service.interceptors.response.use(res => {
    // 二进制数据则直接返回
    if(res.request.responseType ===  'blob' || res.request.responseType ===  'arraybuffer'){
      return res.data
    }
    const code = res.status === 200 || res.status === 201  ? res.data.code || 200 : res.status
    return handle_request(res, code)
  },
  error => {
    const res = error.response
    if (isSilentProbe(error.config && error.config.url)) return Promise.reject(error)
    // 409（并发冲突）只在请求配置了 rawError 时交给 handle_request，由调用方自己提示；其余请求保持原有处理
    if (res && (res.status === 401 || res.status === 403 || res.status === 500 || res.status === 400 || res.status === 404 || (res.status === 409 && error.config && error.config.rawError === true))){
      const code = res.data.code ? res.data.code : res.status
      return handle_request(res, code)
    } else{
      let { message } = error;
      if (message === "Network Error") {
        message = "后端接口连接异常";
      }
      else if (message.includes("timeout")) {
        message = "系统接口请求超时";
      }
      else if (message.includes("Request failed with status code")) {
        message = "系统接口" + message.substr(message.length - 3) + "异常";
      }
      Message({
        message: message,
        type: 'error',
        duration: 5 * 1000
      })
      return Promise.reject(error)
    }
  }
)

// 登录页自己的请求（登录、验证码、注册、站点信息）的 401 不触发重新登录跳转，避免在登录页循环
const AUTH_FREE_URLS = ['/login', '/captcha', '/register', '/siteInfo', '/system/siteInfo']
function isAuthFreeRequest(res) {
  const url = String((res && res.config && res.config.url) || '').split('?')[0]
  return AUTH_FREE_URLS.some(u => url === u || url.endsWith(u))
}
let unauthorizedHandling = false
export const UNAUTHORIZED_MSG = '权限已变更，请重新登录'
const UNAUTHORIZED_DELAY = 1500

// 401 统一处理：只提示一次“权限已变更，请重新登录”（Message，不是确认框），然后登出并跳转登录页（带 redirect）。
// 并发的多个 401 只处理一次；已经在登录/注册页时只提示，不跳转。
function handleUnauthorized(res) {
  const err = new Error(UNAUTHORIZED_MSG)
  err.code = 401
  err.unauthorized = true
  if (isAuthFreeRequest(res)) return Promise.reject(err)
  if (unauthorizedHandling) return Promise.reject(err)
  unauthorizedHandling = true
  // 先显示提示，停留约 1.5 秒后再登出并整页跳转：立即跳转会把刚弹出的提示一起清掉，用户什么都看不到
  Message({ message: UNAUTHORIZED_MSG, type: 'warning', duration: UNAUTHORIZED_DELAY })
  // 提示期间先记下当前页面，登出后带 redirect 回来
  const here = window.location.pathname
  const search = window.location.search
  setTimeout(() => {
    // 登出只清本地登录状态：token 已失效，不再调用后端 logout（它也会 401）
    store.dispatch('FedLogOut').finally(() => {
      // 前缀规则同 api/iot/system.js 的 toProject；那里引用了本文件，这里直接拼接以免循环依赖
      const project = store.state.settings.project
      const loginPath = project ? '/p-' + project + '/login' : '/login'
      if (/\/(login|register)$/.test(here)) {
        unauthorizedHandling = false
        return
      }
      window.location.href = loginPath + '?redirect=' + encodeURIComponent(here + search)
    })
  }, UNAUTHORIZED_DELAY)
  return Promise.reject(err)
}

// 配置了 rawError 的请求：失败时不弹提示，把服务端原始 msg 放进 Error 交给调用方处理（401 仍走统一登录处理）
function handle_request(res, code) {
  if (code !== 200 && code !== 401 && res.config && res.config.rawError === true) {
    const m = (res.data && res.data.msg) || errorCode[code] || errorCode['default']
    const err = new Error(typeof m === 'string' ? m : String(m))
    err.code = code
    return Promise.reject(err)
  }
  if (code !== 200 && isSilentProbe(res.config && res.config.url)) return Promise.reject(new Error('probe failed'))
  // 获取错误信息
  const msg = errorCode[code] || res.data.msg || errorCode['default']
  if (code === 401) {
    return handleUnauthorized(res)
  } else if (code === 403) {
    // 优先显示后端返回的 msg（如系统管理员操作超级管理员专属菜单被拒）
    const forbiddenMsg = (res.data && typeof res.data.msg === 'string' && res.data.msg) || '无权访问'
    // 无权访问：只提示，不跳转、不登出；短时间内多个请求同时 403 只弹一次
    const now = Date.now()
    if (now - lastForbiddenTime > 2000) {
      lastForbiddenTime = now
      Message({ message: forbiddenMsg, type: 'error' })
    }
    return Promise.reject(new Error(forbiddenMsg))
  } else if (code === 500 || code === 400) {
    const err = formatError(res, msg);
    if(err){
      Message({
        message: err,
        type: 'error'
      })
    }
    return Promise.reject(new Error(msg))
  } else if (code !== 200) {
    const err = formatError(res, msg);
    if(err){
      Notification.error({
        title: err
      })
    }
    return Promise.reject('error')
  } else {
    return res.data
  }
}

// 通用下载方法
export function download(url, params, filename) {
  downloadLoadingInstance = Loading.service({ text: "正在下载数据，请稍候", spinner: "el-icon-loading", background: "rgba(0, 0, 0, 0.7)", })
  return service.post(url, params, {
    transformRequest: [(params) => { return tansParams(params) }],
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    responseType: 'blob'
  }).then(async (data) => {
    const isLogin = await blobValidate(data);
    if (isLogin) {
      const blob = new Blob([data])
      saveAs(blob, filename)
    } else {
      const resText = await data.text();
      const rspObj = JSON.parse(resText);
      const errMsg = errorCode[rspObj.code] || rspObj.msg || errorCode['default']
      Message.error(errMsg);
    }
    downloadLoadingInstance.close();
  }).catch((r) => {
    console.error(r)
    Message.error('下载文件出现错误，请联系管理员')
    downloadLoadingInstance.close();
  })
}

export function createChatRequest(self, url, body) {
  const xRequest = self.createXRequest({
    baseURL: baseURL,
    type: 'fetch',
    transformer: self.transformer,
    onMessage: self.handleStreamMessage,
    onError: function(error) {
      console.error('流式响应错误:', error);
      self.handleStreamError(error)
    },
  });

  xRequest.send(url, {
    method: 'POST',
    body: body,
    headers: {
      Authorization: 'Bearer ' + getToken(),
      'Content-Type': 'application/json',
    },
  })
}


export default service

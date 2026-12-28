import router from './router'
import store from './store'
import { Message } from 'element-ui'
import NProgress from 'nprogress'
import 'nprogress/nprogress.css'
import { getToken } from '@/utils/auth'
import { isRelogin } from '@/utils/request'
import {getProject, toProject} from "@/api/iot/system";

NProgress.configure({ showSpinner: false })

const whiteList = ['/login', '/auth-redirect', '/bind', '/register']

// 全局路由：不属于任何项目，跳转时一律不补项目前缀。
// 用前缀匹配（含子路径），如 /redirect/xxx、/board/xxx 也算全局路由。
const projectFreePaths = ['/login', '/register', '/auth-redirect', '/bind', '/404', '/401', '/redirect', '/board', '/screen']
const isProjectFree = (path) => projectFreePaths.some(p => path === p || path.startsWith(p + '/'))
// 目标路径是否已带项目前缀，如 /p-abc/device/deviceIndex
// 正则与 api/iot/system.js 的 getProject 一致：p- + 字母数字
const hasProjectPrefix = (path) => /^\/p-[a-zA-Z0-9]+(\/|$)/.test(path)

router.beforeEach((to, from, next) => {
  // 从项目进入后，所有站内跳转自动补上当前项目前缀。
  // 依据取 from.params.project（地址栏上的真实前缀，如 p-abc），语义即"当前正在项目里"；
  // 不读 store，避免首次进入时 store 尚未异步填充导致误补。
  // 业务代码因此只需写干净路径（如 /userCenter/profile），不必各自 getPath 拼前缀。
  // 补前缀后 replace 重进守卫：新导航的 to 已带前缀，hasProjectPrefix 命中，不会二次补、不成环。
  const currentProject = from.params.project
  if (currentProject && !hasProjectPrefix(to.path) && !isProjectFree(to.path)) {
    return next({
      path: '/' + currentProject + to.path,
      query: to.query,
      hash: to.hash,
      replace: true
    })
  }

  let project = undefined;
  if(to.params.project){
    project = getProject(to.params.project);
  }else{
    project = getProject(to.path)
  }
  NProgress.start()
  if (getToken()) {
    to.meta.title && store.dispatch('settings/setTitle', to.meta.title)
    /* has token*/
    if (store.getters.roles.length === 0) {
      isRelogin.show = true
      // 判断当前用户是否已拉取完user_info信息
      store.dispatch('GetInfo').then(() => {
        isRelogin.show = false
        store.dispatch('GenerateRoutes', project).then(accessRoutes => {
          // 根据roles权限生成可访问的路由表
          router.addRoutes(accessRoutes) // 动态添加可访问路由表
          const params = JSON.parse(JSON.stringify(to))
          const path = '/'+ toProject(project) +'/'
          if(to.path === '/' || to.path === '/index' || to.path === path || to.path === path + 'index'){
            const arr = accessRoutes.filter(item => { return item.isIndex });
            if(arr.length > 0){
              const query = arr[0].children[0].query
              if(query){
                params.query = JSON.parse(query)
              }
            }
          }
          if(to.path === '/'+ toProject(project) +'/'){
            params.path = path + 'index'
          }
          next({ ...params, replace: true }) // hack方法 确保addRoutes已完成
        })
      }).catch(err => {
        // 401：request.js 已提示“权限已变更，请重新登录”并跳转登录页，这里不再重复提示
        if (err && err.unauthorized) {
          NProgress.done()
          return
        }
        store.dispatch('LogOut').then(() => {
          Message.error(err)
          // 退出登录后留在当前项目
          next({ path: project ? '/' + toProject(project) + '/login' : '/login' })
        })
      })
    } else {
      next()
    }
  } else {
    // 没有token
    if (whiteList.indexOf(to.path) !== -1 || /.+\/login|register/.test(to.path)) {
      // 在免登录白名单或项目登录，直接进入
      next()
    } else {
      // 判断是不是从项目进来的，如果从项目进来的，则定向到项目登录
      if(project){
        const project2 = toProject(project)
        next(`/${project2}/login?redirect=${to.fullPath}`) // 否则全部重定向到登录页
      }else{
        next(`/login?redirect=${to.fullPath}`) // 否则全部重定向到登录页
      }
      NProgress.done()
    }
  }
})

router.afterEach(() => {
  NProgress.done()
})

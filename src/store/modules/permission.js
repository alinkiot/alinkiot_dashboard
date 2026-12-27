import auth from '@/plugins/auth'
import router, { constantRoutes, dynamicRoutes } from '@/router'
import { getRouters } from '@/api/menu'
import Layout from '@/layout/index'
import ParentView from '@/components/ParentView'
import InnerLink from '@/layout/components/InnerLink'
import {toProject} from "@/api/iot/system";

const permission = {
  state: {
    routes: [],
    addRoutes: [],
    defaultRoutes: [],
    topbarRouters: [],
    sidebarRouters: []
  },
  mutations: {
    SET_ROUTES: (state, routes) => {
      state.addRoutes = routes
      state.routes = constantRoutes.concat(routes)
    },
    SET_DEFAULT_ROUTES: (state, routes) => {
      state.defaultRoutes = constantRoutes.concat(routes)
    },
    SET_TOPBAR_ROUTES: (state, routes) => {
      state.topbarRouters = routes
    },
    SET_SIDEBAR_ROUTERS: (state, routes) => {
      state.sidebarRouters = routes
    },
  },
  actions: {
    // 生成路由
    GenerateRoutes({ commit }, project) {
      return new Promise(resolve => {
        // 向后端请求路由数据
        getRouters(project).then(res => {
          const data = JSON.stringify(res.data);
          let sdata, rdata;
          if(project){
            sdata = changePath(JSON.parse(data), toProject(project))
            rdata = changePath(JSON.parse(data), ':project')
          }else{
            sdata = changePath(JSON.parse(data))
            rdata = changePath(JSON.parse(data))
          }
          const sidebarRoutes = filterAsyncRouter(sdata)
          const rewriteRoutes0 = filterAsyncRouter(rdata, false, true)
          const asyncRoutes = filterDynamicRoutes(dynamicRoutes);
          rewriteRoutes0.push({ path: '*', redirect: '/404', hidden: true })
          const rewriteRoutes = addIndex(project, rewriteRoutes0)
          router.addRoutes(asyncRoutes);
          commit('SET_ROUTES', rewriteRoutes)
          commit('SET_SIDEBAR_ROUTERS', constantRoutes.concat(sidebarRoutes))
          commit('SET_DEFAULT_ROUTES', sidebarRoutes)
          commit('SET_TOPBAR_ROUTES', sidebarRoutes)
          resolve(rewriteRoutes)
        })
      })
    }
  }
}

function addIndex(project, rewriteRoutes) {
  let index = undefined
  const new_routes = []
  rewriteRoutes.map(route => {
    if(route.path === '/index' || /\/.+\/index/.test(route.path)){
      index = route
    }else{
      new_routes.push(route)
    }
  })
  if(!index){
    index = {
      component: () => import("@/views/index"),
      name: "Index",
      hidden: false,
      meta: { title: "仪表盘", icon: "dashboard"},
    };
  }
  index.path = project ? '/:project/index' : '/index'
  index.meta.affix = true
  new_routes.push({
    isIndex: true,
    path: "",
    component: Layout,
    redirect: "index",
    children: [index],
  })
  return new_routes;
}

function changePath(routes, project) {
  if(project){
    const new_routes = [];
    routes.map(item => {
        item.path = project ? '/'+ project + item.path : item.path;
        new_routes.push(item);
    })
    return new_routes;
  }else{
    return routes;
  }
}

// 判断路由 query 是否携带场景 ids（后端 query 可能是 JSON 字符串或对象）
function hasSceneIds(query) {
  if (!query) return false
  if (typeof query === 'string') {
    try { query = JSON.parse(query) } catch (e) { return false }
  }
  return !!(query && query.ids)
}

// 遍历后台传来的路由字符串，转换为组件对象
function filterAsyncRouter(asyncRouterMap, lastRouter = false, type = false) {
  return asyncRouterMap.filter(route => {
    if (type && route.children) {
      route.children = filterChildren(route.children)
    }
    if (route.component) {
      // 记下原始组件路径（如 iot/device/index），详情页可据此找到要高亮的父菜单
      if (typeof route.component === 'string' && !['Layout', 'ParentView', 'InnerLink'].includes(route.component)) {
        route.meta = route.meta || {}
        route.meta.component = route.component
      }
      // 场景快捷菜单：后端配置为「场景详情 iot/scene/edit」且带 ids 参数。
      // 改为直接渲染场景列表页（iot/scene/index），由列表页按 ids 定位并预览对应场景，
      // 与其它页面保持一致的现代展示风格。meta.component 保留原值供菜单高亮使用。
      if (route.component === 'iot/scene/edit' && hasSceneIds(route.query)) {
        route.component = 'iot/scene/index'
      }
      // Layout ParentView 组件特殊处理
      if (route.component === 'Layout') {
        route.component = Layout
      } else if (route.component === 'ParentView') {
        route.component = ParentView
      } else if (route.component === 'InnerLink') {
        route.component = InnerLink
      } else {
        route.component = loadView(route.component)
      }
    }
    // 将 isTop 映射到 meta 中
    if (route.isTop !== undefined) {
      if (!route.meta) {
        route.meta = {}
      }
      route.meta.isTop = route.isTop
    }
    if (route.children != null && route.children && route.children.length) {
      route.children = filterAsyncRouter(route.children, route, type)
    } else {
      delete route['children']
      delete route['redirect']
    }
    return true
  })
}

function filterChildren(childrenMap, lastRouter = false) {
  var children = []
  childrenMap.forEach((el, index) => {
    if (el.children && el.children.length) {
      if (el.component === 'ParentView' && !lastRouter) {
        el.children.forEach(c => {
          c.path = el.path + '/' + c.path
          if (c.children && c.children.length) {
            children = children.concat(filterChildren(c.children, c))
            return
          }
          children.push(c)
        })
        return
      }
    }
    if (lastRouter) {
      el.path = lastRouter.path + '/' + el.path
    }
    children = children.concat(el)
  })
  return children
}

// 动态路由遍历，验证是否具备权限
export function filterDynamicRoutes(routes) {
  const res = []
  routes.forEach(route => {
    if (route.permissions) {
      if (auth.hasPermiOr(route.permissions)) {
        res.push(route)
      }
    } else if (route.roles) {
      if (auth.hasRoleOr(route.roles)) {
        res.push(route)
      }
    }
  })
  return res
}

export const loadView = (view) => {
  if (process.env.NODE_ENV === 'development') {
    // 注意：这里不能 return Promise。vue-router 会把返回的 Promise 的结果也当作组件 resolve，
    // 回退到 {view}/index.vue 时，catch 回调返回 undefined 会抢先 resolve(undefined) 导致路由永久卡住。
    return (resolve) => {
      require([`@/views/${view}.vue`], resolve).catch(() => {
        require([`@/views/${view}/index.vue`], resolve)
      })
    }
  } else {
    return () => import(`@/views/${view}.vue`).catch(() => import(`@/views/${view}/index.vue`))
  }
}

export default permission

import Vue from "vue";
import Router from "vue-router";
import Cookies from "js-cookie";
Vue.use(Router);

/* Layout */
import Layout from "@/layout";

/**
 * Note: 路由配置项
 *
 * hidden: true                     // 当设置 true 的时候该路由不会再侧边栏出现 如401，login等页面，或者如一些编辑页面/edit/1
 * alwaysShow: true                 // 当你一个路由下面的 children 声明的路由大于1个时，自动会变成嵌套的模式--如组件页面
 *                                  // 只有一个时，会将那个子路由当做根路由显示在侧边栏--如引导页面
 *                                  // 若你想不管路由下面的 children 声明的个数都显示你的根路由
 *                                  // 你可以设置 alwaysShow: true，这样它就会忽略之前定义的规则，一直显示根路由
 * redirect: noRedirect             // 当设置 noRedirect 的时候该路由在面包屑导航中不可被点击
 * name:'router-name'               // 设定路由的名字，一定要填写不然使用<keep-alive>时会出现各种问题
 * query: '{"id": 1, "name": "ry"}' // 访问路由的默认传递参数
 * roles: ['admin', 'common']       // 访问路由的角色权限
 * permissions: ['a:a:a', 'b:b:b']  // 访问路由的菜单权限
 * meta : {
    noCache: true                   // 如果设置为true，则不会被 <keep-alive> 缓存(默认 false)
    title: 'title'                  // 设置该路由在侧边栏和面包屑中展示的名字
    icon: 'svg-name'                // 设置该路由的图标，对应路径src/assets/icons/svg
    breadcrumb: false               // 如果设置为false，则不会在breadcrumb面包屑中显示
    activeMenu: '/system/user'      // 当路由设置了该属性，则会高亮相对应的侧边栏。
  }
 */

// 公共路由
export const constantRoutes = [
  {
    path: "/redirect",
    component: Layout,
    hidden: true,
    children: [
      {
        path: "/redirect/:path(.*)",
        component: () => import("@/views/redirect"),
      },
    ],
  },
  {
    path: "/:project?/login",
    component: () => import("@/views/login"),
    hidden: true,
  },
  {
    path: "/:project?/register",
    component: () => import("@/views/register"),
    hidden: true,
  },
  {
    // 个人中心是顶栏头像菜单里的硬编码入口，任何账号（含项目账号）都应可访问。
    // 它原先只来自后端动态菜单，项目账号菜单未下发该项时，从项目进入点击会 404。
    // 这里注册为常量路由，:project 可选，同时覆盖 /userCenter/profile 与 /p-xxx/userCenter/profile。
    path: "/:project?/userCenter/profile",
    component: Layout,
    hidden: true,
    children: [
      {
        path: "",
        component: () => import("@/views/system/user/profile/index"),
        name: "Profile",
        meta: { title: "个人中心" },
      },
    ],
  },
  {
    path: "/404",
    component: () => import("@/views/error/404"),
    hidden: true,
  },
  {
    path: "/401",
    component: () => import("@/views/error/401"),
    hidden: true,
  },
  {
    path: "/board",
    component: () => import("@/views/iot/device/board"),
    hidden: true,
  },
  {
    path: "/screen",
    component: () => import("@/views/dashboard/components/DataScreen"),
    hidden: true,
  },
  {
    path: "/:project?/device/deviceEdit",
    component: Layout,
    hidden: true,
    children: [
      {
        path: "",
        component: () => import("@/views/iot/device/edit"),
        name: "DeviceEdit",
        meta: { title: "设备详情", multiTab: true, activeMenu: "/device/deviceIndex", activeComponent: "iot/device/index" },
      },
    ],
  },
  {
    path: "/:project?/device/productEdit",
    component: Layout,
    hidden: true,
    children: [
      {
        path: "",
        component: () => import("@/views/iot/product/edit"),
        name: "ProductEdit",
        meta: { title: "产品详情", multiTab: true, activeMenu: "/product/productIndex", activeComponent: "iot/product/index" },
      },
    ],
  },
  {
    path: "/:project?/device/authEdit",
    component: Layout,
    hidden: true,
    children: [
      {
        path: "",
        component: () => import("@/views/iot/auth/detail"),
        name: "AuthEdit",
        meta: { title: "授权详情", multiTab: true, activeMenu: "/device/auth", activeComponent: "iot/auth/index" },
      },
    ],
  },
];

// 动态路由，基于用户权限动态去加载
export const dynamicRoutes = [
  {
    path: "/:project?/system/user-auth",
    component: Layout,
    hidden: true,
    permissions: ["system:user:edit"],
    children: [
      {
        path: "role/:userId(\\d+)",
        component: () => import("@/views/system/user/authRole"),
        name: "AuthRole",
        meta: { title: "分配角色", activeMenu: "/system/user" },
      },
    ],
  },
  {
    path: "/:project?/system/role-auth",
    component: Layout,
    hidden: true,
    permissions: ["system:role:edit"],
    children: [
      {
        path: "user/:roleId(\\d+)",
        component: () => import("@/views/system/role/authUser"),
        name: "AuthUser",
        meta: { title: "分配用户", activeMenu: "/system/role" },
      },
    ],
  },
  {
    path: "/:project?/system/dict-data",
    component: Layout,
    hidden: true,
    permissions: ["system:dict:list"],
    children: [
      {
        path: "index/:dictType(\\S+)",
        component: () => import("@/views/system/dict/data"),
        name: "Data",
        meta: { title: "字典数据", activeMenu: "/system/dict" },
      },
    ],
  },
  {
    path: "/:project?/monitor/job-log",
    component: Layout,
    hidden: true,
    permissions: ["monitor:job:list"],
    children: [
      {
        path: "index",
        component: () => import("@/views/monitor/job/log"),
        name: "JobLog",
        meta: { title: "调度日志", activeMenu: "/monitor/job" },
      },
    ],
  },
  {
    path: "/:project?/tool/gen-edit",
    component: Layout,
    hidden: true,
    permissions: ["tool:gen:edit"],
    children: [
      {
        path: "index/:tableId(\\d+)",
        component: () => import("@/views/tool/gen/editTable"),
        name: "GenEdit",
        meta: { title: "修改生成配置", activeMenu: "/tool/gen" },
      },
    ],
  },
];

// 防止连续点击多次路由报错
let routerPush = Router.prototype.push;
Router.prototype.push = function push(location) {
  return routerPush.call(this, location).catch((err) => err);
};
const router = new Router({
  mode: "history", // 去掉url中的#
  scrollBehavior: () => ({ y: 0 }),
  routes: constantRoutes,
});

router.beforeEach((to, from, next) => {
  if (to.query.token) {
    Cookies.set("Admin-Token", to.query.token);
  }
  next();
});
export default router;

import request from '@/utils/request'
import VueAMap from "vue-amap";

export function getProject(project) {
  if(!project){
    return undefined
  }
  const fields = project.match(/p-([a-zA-Z0-9]+)/)
  if(fields && fields.length ===2 ){
    return fields[1];
  }else{
    return undefined
  }
}

export function toProject(project){
  return 'p-' + project;
}

// 迁移项目管理员：项目及其设备、应用、场景改归新管理员，设备用到的产品复制一份给新管理员
export function transferProject(data) {
  return request({
    url: '/system/project/transfer',
    method: 'post',
    data: data
  })
}

export function get_permission() {
    return request({
        url: '/permission',
        method: 'get'
    })
}

export function get_phoneCode(phone) {
    return request({
        url: '/system/user/phone/code',
        method: 'get',
        params: { phone : phone }
    })
}

export function phoneLogin(data) {
    return request({
        url: '/system/user/phone/login',
        method: 'post',
        data: data
    })
}

export function kickDevice(data) {
    return request({
        url: '/system/device/kick',
        method: 'post',
        data: data
    })
}

// 对设备控制：POST /system/control/device?addr=<设备地址>，body {name, value, format?}（权限 system:device:control）。
// 旧路径 /system/device/control 后端没有定义；Addr 需要调用方已 encodeURIComponent
export function deviceControl(Addr, cmd) {
  return request({
    url: '/system/control/device?addr=' + Addr,
    method: 'post',
    data: cmd
  })
}

//应用数据同步 event: "deviceEvent" | "baseData"
export function syncApp(Id, Event) {
    return request({
        url: '/system/app/sync',
        method: 'post',
        data: { id : Id, event: Event }
    })
}

export function queryDeviceLog(params) {
    return request({
        url: '/system/device/log/list',
        method: 'get',
        params: params
    })
}

export function mapInit(that) {
  const str = that.$store.state.settings.siteInfo.map
  const config = str ? JSON.parse(str) : undefined;
  const l_key = config ? config.key : "98570db9dc454af7197cbec15dba6835";
  const l_securityJsCode = config ? config.securityJsCode : 'c2d87d0572c13a02cefe5fd3405275aa';
  VueAMap.initAMapApiLoader({
    key: l_key,
    plugin: ['AMap.Autocomplete', 'AMap.Geocoder', 'AMap.PlaceSearch', 'AMap.Scale', 'AMap.OverView', 'AMap.ToolBar', 'AMap.MapType', 'AMap.PolyEditor', 'AMap.CircleEditor', 'AMap.MarkerClusterer'],
    v: '1.4.4' // 默认高德 sdk 版本为 1.4.4
  });
  window._AMapSecurityConfig = {
    securityJsCode: l_securityJsCode
  };
}

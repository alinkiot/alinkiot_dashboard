import path from 'path';

// 在侧边栏菜单里找设备列表（组件 iot/device/index，优先不带固定查询条件的）；找不到时按项目前缀回退
export function findDeviceListPath(vm) {
  const hits = [];
  const walk = (routes, base) => {
    (routes || []).forEach(r => {
      const full = path.resolve(base, r.path || '');
      if (r.meta && r.meta.component === 'iot/device/index') hits.push({ path: full, hasQuery: !!r.query });
      if (r.children) walk(r.children, full);
    });
  };
  walk(vm.$store.getters.sidebarRouters, '/');
  const hit = hits.find(i => !i.hasQuery) || hits[0];
  const project = vm.$route.params.project;
  return hit ? hit.path : (project ? '/' + project : '') + '/device/deviceIndex';
}

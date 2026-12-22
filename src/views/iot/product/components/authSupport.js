// 「登录方式」(auth_device) 能力探测：只有后端有该表和接口时，产品详情页才显示登录方式块，
// 并隐藏产品上已迁移的认证/协议设置。旧环境（青云等）探测失败时保持原有行为，且不弹任何提示。
import { queryObject } from '@/api/iot/table';
import { silentProbe } from '@/utils/request';

export const AUTH_TABLE = 'auth_device';

let promise = null;
// 每次页面加载只探测一次（含失败结果）；返回 Promise<boolean>。
export function detectAuthRecords() {
  if (!promise) {
    silentProbe.on = true;
    silentProbe.path = '/system/' + AUTH_TABLE + '/list';
    const p = queryObject(AUTH_TABLE, { pageNum: 1, pageSize: 1 })
      .then(res => !!res && res.code === 200)
      .catch(() => false);
    promise = p;
    p.then(() => { silentProbe.on = false; });
  }
  return promise;
}

// authConfig 可能是 JSON 字符串或对象
export function parseAuthConfig(v) {
  if (!v) return {};
  if (typeof v === 'object') return v;
  try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
}

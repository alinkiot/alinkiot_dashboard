// 产品协议配置（sys_product.protocol / protocol_config）的读写。
// protocolConfig 是 JSON 对象文本 {"transform": {...}, "modbus": {...}, "gnss": {...}}，三个键都可选；
// 个别产品仍是老格式 base64（等同只有 transform），读到不以 { 开头的按 base64 解码，保存时统一写成 JSON。
// 后端是整列覆盖：保存前先读出最新值，只改自己负责的键，保留 gnss 等不认识的键，再整体写回。
import { getObject, updateObject } from '@/api/iot/table';

const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);

// 旧后端（没有 protocol 列）的产品对象没有 protocol 键：不显示协议配置，也不提交
export const hasProtocolKey = p => !!p && Object.prototype.hasOwnProperty.call(p, 'protocol');

export function parseProductProtocolConfig(raw) {
  if (raw === undefined || raw === null || raw === '') return {};
  if (isObj(raw)) return raw;
  if (typeof raw !== 'string') return {};
  if (raw.trim().charAt(0) === '{') {
    try {
      const o = JSON.parse(raw);
      if (isObj(o)) return o;
    } catch (e) { /* 下面统一提示 */ }
  } else {
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(raw))));
      if (isObj(o)) return { transform: o };
    } catch (e) { /* 下面统一提示 */ }
  }
  console.warn('产品 protocolConfig 解析失败，按空配置处理');
  return {};
}

// 保存协议配置：
//   patch：{ transform?, modbus? }，对应键的值为对象则覆盖，为 null 或空对象则删除该键，其它键原样保留
//   protocol：可选，不传则沿用最新的产品 protocol
// 空对象时 protocolConfig 传空串（清空）
export async function saveProductProtocol(productId, { protocol, patch } = {}) {
  const res = await getObject('product', productId);
  const fresh = (res && res.data) || {};
  if (!hasProtocolKey(fresh)) throw new Error('当前后端不支持产品协议配置');
  const conf = Object.assign({}, parseProductProtocolConfig(fresh.protocolConfig));
  Object.keys(patch || {}).forEach(k => {
    const v = patch[k];
    if (isObj(v) && Object.keys(v).length) conf[k] = v;
    else delete conf[k];
  });
  const text = Object.keys(conf).length ? JSON.stringify(conf) : '';
  const next = protocol === undefined ? (fresh.protocol || '') : protocol;
  await updateObject('product', { id: productId, protocol: next, protocolConfig: text });
  return { protocol: next, protocolConfig: text };
}

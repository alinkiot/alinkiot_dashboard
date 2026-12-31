// 「登录方式」(auth_device) 能力探测：只有后端有该表和接口时，产品详情页才显示登录方式块，
// 并隐藏产品上已迁移的认证/协议设置。旧环境（青云等）探测失败时保持原有行为，且不弹任何提示。
import request from '@/utils/request';
import { queryObject, getObject } from '@/api/iot/table';
import { listUser } from '@/api/system/user';
import { checkRegx } from '@/assets/js/iot';
import { silentProbe } from '@/utils/request';

export const AUTH_TABLE = 'auth_device';

// auth_device 是否已是设备认证/协议解析实际读取的数据源。
// true：有智云后端第二步已上线（登录读 auth_device），产品页上已迁移的认证/协议控件隐藏，登录方式块不再显示联调提示。
//      仅在探测到 auth_device 接口时生效；青云/青云2 等没有该接口的环境探测失败，仍是原有行为。
// 回滚：改为 false，即恢复产品页原有控件并在登录方式块显示「联调中」提示。
export const AUTH_TABLE_LIVE = true;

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

// 读取设备对应的登录方式记录（设备详情页用）。规则（不再用设备的 authId）：
//   1. 先找 (设备的产品, 设备的 owner) 的记录；
//   2. 没有，再找 (设备的产品, 产品的 owner) 的记录；
//   3. 都没有返回 null。
// product 是已加载的产品对象（可选，没有就按设备的产品 id 查一次）。
// 探测不可用、无记录或请求失败都返回 null，且不弹任何提示。
export async function loadDeviceAuthRecord(device, product) {
  if (!device || !(await detectAuthRecords())) return null;
  const productId = device.product && typeof device.product === 'object' ? device.product.id : device.product;
  if (productId === undefined || productId === null || productId === '') return null;
  silentProbe.on = true;
  silentProbe.path = '/system/' + AUTH_TABLE + '/';
  try {
    const has = v => v !== undefined && v !== null && v !== '';
    // 按 (产品, owner) 取一条；列表接口若忽略了过滤参数，返回的行 owner 不符就不采用
    const find = async owner => {
      const res = await queryObject(AUTH_TABLE, { productId, owner, pageNum: 1, pageSize: 1 });
      const rows = res && res.code === 200 && Array.isArray(res.rows) ? res.rows : [];
      const row = rows[0];
      if (!row) return null;
      if (has(row.owner) && String(row.owner) !== String(owner)) return null;
      if (has(row.productId) && String(row.productId) !== String(productId)) return null;
      return row;
    };
    if (has(device.owner)) {
      const rec = await find(device.owner);
      if (rec) return rec;
    }
    let productOwner = product && product.owner;
    if (!has(productOwner)) {
      const res = await getObject('product', productId);
      productOwner = res && res.data ? res.data.owner : undefined;
    }
    if (!has(productOwner) || (has(device.owner) && String(productOwner) === String(device.owner))) return null;
    return await find(productOwner);
  } catch (e) {
    return null;
  } finally {
    silentProbe.on = false;
  }
}

// authConfig 可能是 JSON 字符串或对象
export function parseAuthConfig(v) {
  if (!v) return {};
  if (typeof v === 'object') return v;
  try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; }
}

// 后端对没有 system:auth_device:edit 的账号把凭据（pk、authConfig）返回成 ***：原样显示、只读，不能提交回去
export const MASK = '***';
export const isMasked = v => v === MASK;

// 表单校验：凭据处于隐藏状态（值为 ***）时放行，其余按 checkRegx 校验
export function checkRegxMaskable(rule, value, callback) {
  if (isMasked(value)) return callback();
  return checkRegx(rule, value, callback);
}

const missing = v => v === undefined || v === null;

// 已有设备的 ds（设备密钥）是否被后端隐藏：字段缺失（当前线上后端）或为 ***（新后端按权限脱敏）。
// 依据：有 id 的已有设备；新建设备没有 id，不算隐藏。ds 为 null/空串表示真的没设置，不算隐藏
export const isDeviceSecretHidden = d => !!d && !missing(d.id) && (d.ds === undefined || isMasked(d.ds));

// 读取兼容新旧两种形态：新 pk 是普通列，旧 pk 在 authConfig 内；ps 始终在 authConfig 内。
// 凭据“已隐藏”的判断（没有 system:auth_device:edit 的账号）：只对已有记录（有 id）且是一型一密（product_secret）。
//  - 新后端：pk 返回 "***"；authConfig 是对象且每个键的值都是 "***"（如 {"ps":"***"}，原来是 {} 的仍是 {}）
//  - 当前线上后端：pk、authConfig 字段直接不返回（缺失）
// 两种都按已隐藏返回 ***；新建记录（没有 id）不算隐藏。authConfig 里任一键为 *** 则只隐藏该键。
export function readPkPs(rec) {
  const raw = rec && rec.authConfig;
  const cfg = parseAuthConfig(raw);
  let pk = (rec && rec.pk) || cfg.pk || '';
  let ps = cfg.ps || '';
  if (rec && rec.id !== undefined && rec.id !== null && rec.authMode === 'product_secret') {
    const pkHidden = missing(rec.pk) && missing(cfg.pk);
    if (pkHidden) pk = MASK;
    // authConfig 整体缺失只在 pk 也缺失时才算隐藏（有 pk 说明记录本身可读，只是没配置密钥）
    if (isMasked(raw) || (missing(raw) && pkHidden)) ps = MASK;
  }
  return { pk, ps };
}

// 抽屉保存的请求体（不含 id/productId）。pk 永不以空串提交；编辑时 pk/ps 只提交变化的；
// 一型一密：pk 为顶层字段，authConfig={"ps"}；其它方式不传 pk（新建时后端生成），authConfig="{}"
// transport（通讯协议）：仅当字段可用且（有值或相对原值有变化，含清空）时提交，否则不带该键
export function buildFormBody(f, transportSupported = true) {
  const data = { name: f.name, authMode: f.authMode, protocol: f.protocol, autoRegister: f.autoRegister };
  const cur = f.transport || '';
  if (transportSupported && (cur || cur !== (f.origTransport || ''))) data.transport = cur;
  if (f.authMode === 'product_secret') {
    // 编辑：pk / ps 只在相对原值有变化时提交；新建（无 id）照常提交
    const edit = !!f.id;
    // 值仍是 *** 说明用户没改（凭据被打码）：不提交，避免把真实凭据覆盖成 ***
    if (f.pk && !isMasked(f.pk) && (!edit || f.pk !== (f.origPk || ''))) data.pk = f.pk;
    if (!isMasked(f.ps) && (!edit || f.ps !== (f.origPs || ''))) data.authConfig = JSON.stringify({ ps: f.ps });
  } else {
    data.authConfig = '{}';
  }
  return data;
}

// 写操作：失败时请求层不弹提示（rawError），由 authErrorMessage 翻译后统一提示
const write = (method, url, data) => request({ url, method, data, rawError: true });
export const createAuth = data => write('post', '/system/' + AUTH_TABLE, data);
export const updateAuth = data => write('put', '/system/' + AUTH_TABLE, data);
export const deleteAuth = id => write('delete', '/system/' + AUTH_TABLE + '/' + id);

export const MSG_PK_USED = '产品密钥 pk 已被使用';
export const MSG_HAS_RECORD = '该产品下你已有登录方式';

// 后端当前返回 MySQL 唯一键冲突原文，按键名翻译；以后改为固定中文提示时原样显示。
// 返回 { msg, duplicateOwner }
export function authErrorMessage(err) {
  const text = String((err && err.message) || err || '');
  if (/uk_pk/.test(text)) return { msg: MSG_PK_USED, duplicateOwner: false };
  if (/uk_product_owner/.test(text)) return { msg: MSG_HAS_RECORD, duplicateOwner: true };
  return { msg: text || '操作失败', duplicateOwner: text.indexOf(MSG_HAS_RECORD) >= 0 };
}

// 授权详情页不再调单条接口：列表点「详情」时把行数据暂存到 sessionStorage，详情页先用它，
// 再用列表接口按 id 过滤取最新；刷新页面后缓存仍在（同一标签会话内）。
const ROW_KEY = id => 'authRow:' + id;
export function rememberAuthRow(row) {
  if (!row || row.id === undefined || row.id === null) return;
  try { sessionStorage.setItem(ROW_KEY(row.id), JSON.stringify(row)); } catch (e) { /* 存储不可用时忽略 */ }
}
export function readAuthRow(id) {
  try {
    const v = sessionStorage.getItem(ROW_KEY(id));
    return v ? JSON.parse(v) : null;
  } catch (e) { return null; }
}
// 按 id 从列表接口取一行；后端不支持 id 过滤时返回 null（由调用方用缓存兜底）
export function fetchAuthRow(id) {
  return queryObject(AUTH_TABLE, { id, pageNum: 1, pageSize: 10 }).then(res => {
    const rows = (res && res.rows) || [];
    return rows.find(r => String(r.id) === String(id)) || null;
  });
}

// 授权记录 protocolConfig 的解析（兼容新旧两种存法）：
//  新：明文 JSON 字符串，按用途分键 {"transform": {...}, "modbus": {"<属性名>": {...}}}，键都可能缺
//  旧：报文转换定义的 base64(JSON)，按 {transform: 定义} 返回
// 空 / "" 返回 {}；都解析失败返回 {} 并 console.warn。产品表自己的 protocolConfig（扩展字段，仍是 base64）不走这里。
export function parseAuthProtocolConfig(raw) {
  if (raw === undefined || raw === null || raw === '') return {};
  if (typeof raw === 'object') return Array.isArray(raw) ? {} : raw;
  const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
  try {
    const o = JSON.parse(raw);
    if (isObj(o)) return o;
  } catch (e) { /* 不是 JSON：按旧的 base64 处理 */ }
  try {
    const o = JSON.parse(decodeURIComponent(escape(atob(raw))));
    if (isObj(o)) return { transform: o };
  } catch (e) { /* 下面统一提示 */ }
  console.warn('授权 protocolConfig 解析失败，按空配置处理');
  return {};
}

// 所属用户选择：选项 { value: 用户id, label: 昵称(用户名) }。用户列表需要 system:user:list（仅管理员有）
export const userOption = u => ({ value: u.userId, label: u.nickName ? u.nickName + '(' + u.userName + ')' : u.userName });
// 按用户名/昵称搜索，只列租户主账号（/system/user/list?accountType=1，管理员自己作为默认项已在选项里）：用户名和昵称条件是「且」，所以分别查再合并去重
// extra：可选的附加查询条件（如应用页传 { status: '0' } 只列启用账号），默认不带，调用方行为不变
export function searchUserOptions(keyword, extra) {
  const base = { pageNum: 1, pageSize: 20, accountType: '1', ...(extra || {}) };
  const reqs = keyword
    ? [listUser({ ...base, userName: keyword }), listUser({ ...base, nickName: keyword })]
    : [listUser(base)];
  return Promise.all(reqs.map(r => r.catch(() => null))).then(results => {
    const map = new Map();
    results.forEach(res => ((res && res.rows) || []).forEach(u => { if (!map.has(u.userId)) map.set(u.userId, userOption(u)); }));
    return Array.from(map.values());
  });
}
// 把选中的用户换成提交字段：只在不是默认用户（自己 / 记录原值）时传 owner
export function ownerFields(options, owner, defaultOwner) {
  if (owner === undefined || owner === null || owner === '' || String(owner) === String(defaultOwner)) return {};
  return { owner };
}

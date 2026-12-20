// 协议转换配置：JSON 对象 <-> 可视化行 的转换（纯函数，不依赖 Vue）。
// 保存格式与改版前完全一致：$pre、$sub_addr 仍是配置顶层的同名 key，
// 只是在界面上从字段表中拆出来，放在「报文处理」区。
import { newSpec, parseSpec, buildSpec } from './protocolSpec';

export const PRE_KEY = '$pre';
export const SUB_KEY = '$sub_addr';
let rowSeq = 0;

export const encode = text => btoa(unescape(encodeURIComponent(text)));
export const decode = text => decodeURIComponent(escape(atob(text)));

// 一条字段定义 -> 行。常规写法拆成 value / ts 两个取值定义，其余的原样保留
export function defToRow(name, def) {
  const row = {
    id: ++rowSeq, name, plain: false, value: newSpec('path'), ts: newSpec('none'), extra: {}, custom: null,
    // 仅界面使用，不会写入配置：展开区里已打开的分组
    open: ['value', 'ts']
  };
  const isObj = def !== null && typeof def === 'object' && !Array.isArray(def);
  if (isObj && def.ref === undefined) {
    if (def.value === undefined && def.ts === undefined) {
      row.custom = JSON.stringify(def, null, 2);
      return row;
    }
    const { value, ts, ...extra } = def;
    row.value = value === undefined ? newSpec('path') : parseSpec(value);
    row.ts = parseSpec(ts);
    row.extra = extra;
    return row;
  }
  if (Array.isArray(def)) {
    row.custom = JSON.stringify(def, null, 2);
    return row;
  }
  // 字段直接写成取值定义（如 "#a/b" 或 {ref, format}）
  row.plain = true;
  row.value = parseSpec(def);
  return row;
}

// 字段行：不含 $pre 和 $sub_addr
export function objectToRows(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
  return Object.keys(obj).filter(name => name !== PRE_KEY && name !== SUB_KEY).map(name => defToRow(name, obj[name]));
}

// $sub_addr：返回 { row, pos }，row 为 null 表示没有；pos 是它在字段中的原位置，用来保持 key 顺序
export function subFromObject(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || obj[SUB_KEY] === undefined) return { row: null, pos: 0 };
  const keys = Object.keys(obj).filter(k => k !== PRE_KEY);
  return { row: defToRow(SUB_KEY, obj[SUB_KEY]), pos: keys.indexOf(SUB_KEY) };
}

// 简单：只有路径，没有格式转换和正则
export function isPlain(spec) {
  return spec.fmt === 'none' && !spec.reOn && Object.keys(spec.extra).length === 0;
}

export function isSimpleValue(row) {
  return row.custom === null && row.value.kind === 'path' && isPlain(row.value);
}

// 一个行 -> 定义；返回 { def } 或 { error }
function rowToDef(row, name) {
  if (row.custom !== null) {
    try { return { def: JSON.parse(row.custom) }; } catch (e) {
      return { error: '字段 ' + name + ' 的 JSON 格式不正确：' + e.message };
    }
  }
  const v = buildSpec(row.value);
  if (v.error) return { error: '字段 ' + name + ' 的值：' + v.error };
  const t = buildSpec(row.ts);
  if (t.error) return { error: '字段 ' + name + ' 的时间戳：' + t.error };
  if (row.plain && t.skip) return { def: v.value };
  const def = { value: v.value };
  if (!t.skip) def.ts = t.value;
  return { def: Object.assign(def, row.extra) };
}

// 返回 { obj } 或 { error }。pre 为预处理函数名；sub 为 { row, pos }（$sub_addr）
export function rowsToObject(rows, pre, sub) {
  const entries = [];
  const seen = {};
  for (const row of rows) {
    const name = (row.name || '').trim();
    if (!name) return { error: '存在未选择标准字段的行' };
    if (name === PRE_KEY || name === SUB_KEY) return { error: name + ' 请在上方「报文处理」里配置，不能作为字段' };
    if (Object.prototype.hasOwnProperty.call(seen, name)) return { error: '标准字段重复：' + name };
    seen[name] = true;
    const r = rowToDef(row, name);
    if (r.error) return r;
    entries.push([name, r.def]);
  }
  const subRow = sub && sub.row;
  // 简单路径留空等于没有配置 $sub_addr
  if (subRow && !(isSimpleValue(subRow) && !(subRow.value.path || '').trim() && subRow.ts.kind === 'none')) {
    const r = rowToDef(subRow, SUB_KEY);
    if (r.error) return r;
    entries.splice(Math.min(sub.pos || 0, entries.length), 0, [SUB_KEY, r.def]);
  }
  const obj = {};
  const p = (pre || '').trim();
  if (p) obj[PRE_KEY] = p;
  entries.forEach(([k, v]) => { obj[k] = v; });
  return { obj };
}

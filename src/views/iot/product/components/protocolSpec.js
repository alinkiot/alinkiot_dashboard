// 协议转换「取值定义」的解析与生成。规则依据后端 alinkiot_json_parser.erl：
//   字符串 "#a/b"            取报文路径
//   字符串 "${CURRENT_TIME}" 平台当前时间（秒）
//   其它字符串/数字/布尔      常量
//   {ref, format?, re?, keys?|replace?}  取值后做格式转换 / 正则处理
//   其它对象/数组             逐成员递归解析（这里用「自定义 JSON」表达）
export const CURRENT_TIME = '${CURRENT_TIME}';

export function newSpec(kind = 'path') {
  return {
    kind, // none | path | current | const | json
    path: '',
    constType: 'string', // string | number | boolean
    constText: '',
    jsonText: '',
    fmt: 'none', // none | string | datetime | number
    numType: 'float',
    rate: '',
    offset: '',
    precision: '',
    fmtExtra: {},
    reOn: false,
    re: '',
    reMode: 'keys', // keys | replace
    keys: [],
    replace: '',
    extra: {}
  };
}

const isPlainObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

function asJson(v) {
  const s = newSpec('json');
  s.jsonText = JSON.stringify(v, null, 2);
  return s;
}

// 把 ref 或字符串值落到 kind/path/const 上；返回是否为常量
function setBase(s, str) {
  if (str.charAt(0) === '#') {
    s.kind = 'path';
    s.path = str.slice(1);
  } else if (str === CURRENT_TIME) {
    s.kind = 'current';
  } else {
    s.kind = 'const';
    s.constType = 'string';
    s.constText = str;
  }
}

function parseFormat(s, f) {
  if (!isPlainObject(f) || typeof f.type !== 'string') return false;
  const { type, ...rest } = f;
  if (type === 'string') {
    s.fmt = 'string';
    s.fmtExtra = rest;
    return true;
  }
  if (type === 'datetime') {
    if (rest.to !== 'unix') return false;
    const { to, ...others } = rest;
    s.fmt = 'datetime';
    s.fmtExtra = others;
    return true;
  }
  const { rate, offset, precision, ...others } = rest;
  const numeric = x => x === undefined || (typeof x === 'number' && isFinite(x));
  if (!numeric(rate) || !numeric(offset) || !numeric(precision)) return false;
  s.fmt = 'number';
  s.numType = type;
  s.rate = rate === undefined ? '' : String(rate);
  s.offset = offset === undefined ? '' : String(offset);
  s.precision = precision === undefined ? '' : String(precision);
  s.fmtExtra = others;
  return true;
}

// 解析一个取值定义；v 为 undefined 表示未设置（用于 ts）
export function parseSpec(v) {
  const s = newSpec('path');
  if (v === undefined) {
    s.kind = 'none';
    return s;
  }
  if (typeof v === 'string') {
    setBase(s, v);
    return s;
  }
  if (typeof v === 'number') {
    s.kind = 'const';
    s.constType = 'number';
    s.constText = String(v);
    return s;
  }
  if (typeof v === 'boolean') {
    s.kind = 'const';
    s.constType = 'boolean';
    s.constText = String(v);
    return s;
  }
  if (isPlainObject(v) && typeof v.ref === 'string') {
    setBase(s, v.ref);
    // 常量带 format/re 没有实际意义，交给自定义 JSON 原样保留
    if (s.kind === 'const') return asJson(v);
    const { ref, format, re, keys, replace, ...extra } = v;
    if (format !== undefined && !parseFormat(s, format)) return asJson(v);
    if (re !== undefined) {
      if (typeof re !== 'string') return asJson(v);
      s.reOn = true;
      s.re = re;
      if (Array.isArray(keys) && keys.every(k => typeof k === 'string')) {
        s.reMode = 'keys';
        s.keys = keys.slice();
        if (replace !== undefined) extra.replace = replace;
      } else if (typeof replace === 'string') {
        s.reMode = 'replace';
        s.replace = replace;
        if (keys !== undefined) extra.keys = keys;
      } else {
        return asJson(v);
      }
    } else {
      if (keys !== undefined) extra.keys = keys;
      if (replace !== undefined) extra.replace = replace;
    }
    s.extra = extra;
    return s;
  }
  return asJson(v);
}

const num = (text, label) => {
  if (text === '' || text === null || text === undefined) return { value: undefined };
  const n = Number(text);
  if (!isFinite(n)) return { error: label + '必须是数字' };
  return { value: n };
};

function buildFormat(s) {
  if (s.fmt === 'string') return { value: Object.assign({}, s.fmtExtra, { type: 'string' }) };
  if (s.fmt === 'datetime') return { value: Object.assign({}, s.fmtExtra, { type: 'datetime', to: 'unix' }) };
  const type = (s.numType || '').trim();
  if (!type) return { error: '转换类型不能为空' };
  const f = Object.assign({}, s.fmtExtra, { type });
  for (const [key, label] of [['rate', '倍率 rate'], ['offset', '偏移 offset'], ['precision', '精度 precision']]) {
    const r = num(s[key], label);
    if (r.error) return r;
    if (r.value !== undefined) f[key] = r.value;
  }
  if (f.precision !== undefined && (!Number.isInteger(f.precision) || f.precision < 0)) {
    return { error: '精度 precision 必须是不小于 0 的整数' };
  }
  return { value: f };
}

// 生成取值定义：返回 { skip: true }（未设置）、{ value } 或 { error }
export function buildSpec(s) {
  if (s.kind === 'none') return { skip: true };
  if (s.kind === 'json') {
    try {
      return { value: JSON.parse(s.jsonText) };
    } catch (e) {
      return { error: '自定义 JSON 格式不正确：' + e.message };
    }
  }
  if (s.kind === 'const') {
    if (s.constType === 'number') {
      const r = num(s.constText, '常量');
      if (r.error || r.value === undefined) return { error: r.error || '常量不能为空' };
      return { value: r.value };
    }
    if (s.constType === 'boolean') return { value: s.constText === 'true' };
    const t = s.constText;
    if (t.charAt(0) === '#' || t === CURRENT_TIME) {
      return { error: '字符串常量不能以 # 开头，也不能是 ' + CURRENT_TIME };
    }
    return { value: t };
  }
  let base;
  if (s.kind === 'current') {
    base = CURRENT_TIME;
  } else {
    const path = (s.path || '').trim().replace(/^#/, '');
    if (!path) return { error: '取值路径不能为空' };
    base = '#' + path;
  }
  if (s.fmt === 'none' && !s.reOn && Object.keys(s.extra).length === 0) return { value: base };
  const obj = Object.assign({}, s.extra, { ref: base });
  if (s.fmt !== 'none') {
    const f = buildFormat(s);
    if (f.error) return f;
    obj.format = f.value;
  }
  if (s.reOn) {
    if (!s.re) return { error: '正则表达式不能为空' };
    obj.re = s.re;
    if (s.reMode === 'keys') {
      const keys = (s.keys || []).map(k => String(k).trim()).filter(k => k);
      if (!keys.length) return { error: '正则需要至少一个 keys（按捕获组顺序命名）' };
      obj.keys = keys;
    } else {
      obj.replace = s.replace || '';
    }
  }
  return { value: obj };
}

// 一行摘要，用于折叠面板标题
export function summarize(s, max = 70) {
  const r = buildSpec(s);
  if (r.skip) return '';
  if (r.error) return '（未完成）';
  const text = typeof r.value === 'string' ? r.value : JSON.stringify(r.value);
  return text.length > max ? text.slice(0, max) + '…' : text;
}

export function isMediaDict(dict) {
  return dict.listClass === 'picture' || dict.listClass === 'file'
}

export function detectMediaType(path) {
  if (/\.html?(?:[?#]|$)/i.test(path)) return 'html'
  if (/\.(png|jpe?g|gif|webp|svg|bmp|ico|avif)(?:[?#]|$)/i.test(path)) return 'image'
  return 'file'
}

export function parseMediaDict(dict) {
  const raw = dict.dictValue || ''
  if (typeof raw === 'string' && !raw.trim().startsWith('{')) {
    return {
      type: dict.listClass === 'picture' ? 'image' : detectMediaType(raw),
      value: raw,
      path: raw
    }
  }
  const media = typeof raw === 'string' ? JSON.parse(raw) : raw
  if (!media || !['image', 'file', 'html', 'builtin'].includes(media.type) ||
      typeof media.value !== 'string' || typeof media.path !== 'string') {
    throw new Error('多媒体字典必须包含 type、value、path 字符串字段')
  }
  return media
}

// ---- 面板字典（iot_product_mgr）统一解析 ----
// 统一格式：dictValue 为 JSON {"type":"builtin|html|image|file","value":"面板标识","path":"文件URL，builtin 为空串","thumb":"可选缩略图URL"}
// 兼容旧格式：dictValue 为普通字符串（如 default、ezviz、bpq）时视为 builtin，value 即该字符串。
// 不再看 listClass。JSON 形态但内容无效时抛错，由调用方决定如何展示。
export const PANEL_TYPES = ['builtin', 'html', 'image', 'file']

export function parsePanelDict(row) {
  const raw = row && row.dictValue
  if (raw === undefined || raw === null) return { type: 'builtin', value: '', path: '' }
  let obj = raw
  if (typeof raw === 'string') {
    const text = raw.trim()
    if (!text.startsWith('{')) return { type: 'builtin', value: text, path: '' }
    obj = JSON.parse(text)
  }
  if (!obj || !PANEL_TYPES.includes(obj.type) || typeof obj.value !== 'string') {
    throw new Error('面板字典必须包含 type、value 字段')
  }
  const res = {
    type: obj.type,
    value: obj.value.trim(),
    path: typeof obj.path === 'string' ? obj.path : ''
  }
  if (typeof obj.thumb === 'string' && obj.thumb) res.thumb = obj.thumb
  return res
}

// 无效内容时返回 null，不抛错
export function tryParsePanelDict(row) {
  try { return parsePanelDict(row) } catch (e) { return null }
}

// 序列化为统一格式的 dictValue
export function buildPanelValue({ type, value, path, thumb }) {
  const o = { type, value, path: path || '' }
  if (thumb) o.thumb = thumb
  return JSON.stringify(o)
}

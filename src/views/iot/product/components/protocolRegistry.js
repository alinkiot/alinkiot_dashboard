// 协议配置注册表：每个协议在这里登记自己的配置编辑器和使用说明。
// 产品详情里协议标识旁的设置图标，会按产品的协议值找到对应条目：
//   有登记 -> 打开该协议的编辑器（editor）；没登记 -> 只读说明（协议名称、标识、字典 remark）。
// 新增协议配置：写一个编辑器组件（props: product / protocolName / helpHtml，暴露 open()，保存后 $emit('saved')），
// 再在 PROTOCOLS 里加一项即可。
import ProtocolConfigEditor from './protocolConfigEditor.vue';
import ModbusConfigEditor from './modbusConfigEditor.vue';

// 规则依据后端 alinkiot_json_parser.erl
const protoTip = extra => [
  '<div class="protocol-tip">',
  '<p><b>作用</b>：把设备上报的原始 JSON 转成平台标准字段。配置的 key 是<b>物模型字段名</b>，value 是取值定义。可视化配置里每行一个字段，点开行首的展开按钮即可设置取值、格式转换、正则和时间戳，列表里直接显示这些配置的摘要；也可以点配置区右上角的「JSON 编辑」直接写。</p>',
  '<p><b>1. 取值路径</b></p>',
  '<p>· 以 <code>#</code> 开头的字符串表示从原始报文取值，<code>#</code> 之后是路径。可视化配置里 <code>#</code> 已固定在输入框前面，只填后面部分。</p>',
  '<p>· 不以 <code>#</code> 开头的字符串（和数字等）是常量，原样作为值。</p>',
  '<p>· 用 <code>/</code> 逐层进入对象，区分大小写。例如报文：</p>',
  '<pre>{\n  "data": {\n    "flow": 10.18\n  }\n}</pre>',
  '<p>路径写成下面这样，取到 10.18：</p>',
  '<pre>#data/flow</pre>',
  '<p>· 数组用 <code>items/下标</code>，<b>下标从 1 开始</b>。例如报文：</p>',
  '<pre>{\n  "HOTWATER": [\n    {\n      "values": {\n        "SteamFlow": 100\n      }\n    }\n  ]\n}</pre>',
  '<p>路径写成下面这样，取到 100：</p>',
  '<pre>#HOTWATER/items/1/values/SteamFlow</pre>',
  '<p>· <code>items</code> 是数组关键字：路径里 <code>items</code> 后面跟下标时，前一层必须是数组。因此报文里名为 items 的对象字段，不能作为中间层级取值。</p>',
  '<p>· 字段名本身含 <code>/</code> 的无法用路径取到。</p>',
  '<p>· 中间某层不存在，取值结果为空。数组下标不要超过数组长度，超出可能导致该条报文解析失败。</p>',
  '<p><b>2. 特殊值</b></p>',
  '<p>· <code>${CURRENT_TIME}</code>：平台当前时间，单位为秒的 unix 时间戳。常用于时间戳 ts。</p>',
  '<p><b>3. 值定义的写法</b></p>',
  '<p>取路径的值：</p>',
  '<pre>"Valve": "#data/valve"</pre>',
  '<p>常量：</p>',
  '<pre>"Mode": "auto"</pre>',
  '<p>值 + 时间戳：</p>',
  '<pre>"Flow": {\n  "value": "#data/flow",\n  "ts": {"ref": "${CURRENT_TIME}"}\n}</pre>',
  '<p>取值后按 format 转换：</p>',
  '<pre>"Temp": {"ref": "#data/t", "format": {...}}</pre>',
  '<p>value、ts 也可以是 ref 引用：</p>',
  '<pre>"Temp": {\n  "value": {"ref": "#data/t", "format": {...}},\n  "ts": {"ref": "#data/time", "format": {...}}\n}</pre>',
  '<p>· 定义是对象时，对象里的每个成员会各自按上面的规则解析（数组同理）。所以 <code>value</code>、<code>ts</code> 都可以写路径、常量或 <code>ref</code> 定义。</p>',
  '<p>· <code>ts</code> 是该值的时间戳（秒），可省略。</p>',
  '<p>· 带 <code>ref</code> 的对象是「取值定义」：<code>ref</code> 写路径或 <code>${CURRENT_TIME}</code>，可再加 <code>format</code>、<code>re</code>。</p>',
  '<p><b>4. format 格式转换</b>（与 ref 同级）</p>',
  '<p>原样返回：</p>',
  '<pre>{"type": "string"}</pre>',
  '<p>时间文本转 unix 秒，如 20251216144034：</p>',
  '<pre>{"type": "datetime", "to": "unix"}</pre>',
  '<p>转浮点数（倍率、偏移、保留小数位）：</p>',
  '<pre>{"type": "float", "rate": 0.1, "offset": 0, "precision": 2}</pre>',
  '<p>转整数：</p>',
  '<pre>{"type": "int", "rate": 1, "offset": 0}</pre>',
  '<p>· <code>float</code> / <code>int</code>：先把值转成数字（<code>int</code> 不是 <code>integer</code>），再算 <code>值 × rate + offset</code>，<code>precision</code> 为保留小数位（四舍五入）。<code>rate</code> 默认 1，<code>offset</code> 默认 0。</p>',
  '<p>· 取到的值是<b>字符串</b>时：<code>float</code> 只能转带小数点的字符串，<code>"12.5"</code> 可以，<code>"12"</code> 会失败，整数字符串请用 <code>int</code>；反过来 <code>int</code> 转 <code>"12.5"</code> 会失败。</p>',
  '<p>· 取到的值本身是<b>数字</b>时：<code>float</code> 和 <code>int</code> 都可以。</p>',
  '<p>· <code>type</code> 为其它值（如 <code>integer</code>）时不做字符串转数字，取到的值本身必须是数字。</p>',
  '<p>· <code>datetime</code>：日期和时间之间可以是任意分隔符，如：</p>',
  '<pre>2026-12-18,23:13:20\n2026-12-18 23:13:20</pre>',
  '<p>日期不合法（如 2026-13-45）时<b>整条转换失败</b>。</p>',
  '<p>· <b>整条转换失败</b>：这条消息的转换失败，不是只丢掉出错的那个字段；mqtt_server 会退回使用原始报文。</p>',
  '<p>· 不写 format 时原样返回。物模型里的 rate / offset / precision 还会再换算一次，两处不要重复配置。</p>',
  '<p><b>5. 正则 re</b>（与 ref 同级，对取到的字符串处理，二选一）</p>',
  '<p>用 <code>keys</code> 按捕获组顺序命名：</p>',
  '<pre>{\n  "ref": "#msg",\n  "re": "T=([0-9]+)H=([0-9]+)",\n  "keys": ["t", "h"]\n}</pre>',
  '<p>msg 为 <code>"T=25H=60"</code> 时得到下面的结果；不匹配时返回原字符串：</p>',
  '<pre>{"t": "25", "h": "60"}</pre>',
  '<p>用 <code>replace</code> 做正则替换，例如把不是数字和小数点的字符替换掉：</p>',
  '<pre>{"ref": "#msg", "re": "[^0-9.]", "replace": ""}</pre>',
  '<p>· 正则只对<b>字符串</b>生效。<code>format</code> 已把值转成数字后再写 <code>re</code> 不起作用；需要正则时，值要保持字符串，不要先转成数字。</p>',
  '<p>· 写了 <code>re</code> 就必须同时写 <code>keys</code>（按捕获组顺序命名）或 <code>replace</code>（正则替换），二选一。</p>',
  extra,
  '<p><b>预处理函数 $pre（可选）</b>：配置顶层的 <code>$pre</code>，写法如下，在取值前先对原始报文做预处理（如 <code>sub_by_key</code>）。它不是字段，不占可视化配置的行；可在上方「报文处理」的预处理函数下拉里选择，说明见所选函数旁的问号提示。</p>',
  '<pre>"$pre": "函数名"</pre>',
  '<p><b>6. $sub_addr（子设备地址，非必需）</b>：转换结果里有 <code>$sub_addr</code>，表示该消息属于子设备，网关据此路由给对应子设备；没有则按设备自身处理。可视化配置里它在上方「报文处理」区填写。写法有两种：</p>',
  '<pre>"$sub_addr": {"value": "#sn"}</pre>',
  '<pre>"$sub_addr": "#sn"</pre>',
  '<p>· <code>$sub_addr</code> 取到的必须是<b>完整的子设备地址</b>，不要带 <code>$pre</code> 处理的部分。配置了 <code>$pre</code> 时，先用子地址匹配，匹配不到再用完整地址匹配。</p>',
  '<p><b>示例</b></p>',
  '<p>设备上报：</p>',
  '<pre>{\n  "data": {\n    "flow": 10.18,\n    "valve": 0\n  }\n}</pre>',
  '<p>配置：</p>',
  '<pre>{\n  "SteamFlow": {"value": "#data/flow", "ts": {"ref": "${CURRENT_TIME}"}},\n  "Valve": "#data/valve"\n}</pre>',
  '<p>结果：SteamFlow = 10.18（时间戳为平台当前时间），Valve = 0。</p>',
  '<p>注意：未配置、JSON 不是合法对象时，设备接入会被拒绝。</p>',
  '</div>'
].join('');

// Modbus 类协议：参数保存在物模型每个属性的 modbus 字段里
const modbusTip = [
  '<div class="protocol-tip">',
  '<p><b>作用</b>：为物模型的每个属性配置 Modbus 寄存器参数。数据保存在各属性的 <code>modbus</code> 字段里。</p>',
  '<p>· <b>从站地址</b>：十六进制，如 <code>01</code>。子设备产品不需要配置，有子设备地址时以子设备地址为准。</p>',
  '<p>· <b>读 / 写功能码</b>：读功能码仅可读属性可配，写功能码仅可写属性可配（由属性的读写权限决定）。</p>',
  '<p>· <b>频率(秒)</b>：抄读间隔，仅可读属性可配，不填或 0 按 30 秒。</p>',
  '<p>· <b>起始地址</b>：寄存器起始地址，十六进制，如 <code>0010</code>。<b>数量</b>：寄存器数量。</p>',
  '<p>· <b>符号类型</b>：有符号 / 无符号。<b>字节序</b>：ABCD、DCBA、BADC、CDAB。</p>',
  '<p>· 属性要先在「功能定义」里添加，这里按属性逐行配置。全部清空的属性不会保存 <code>modbus</code> 字段。</p>',
  '</div>'
].join('');


// 归一化：忽略大小写、空格、连字符、下划线，让 "JSON Over TCP"/"json-over-tcp" 都能命中
const normalize = s => String(s).toLowerCase().replace(/[\s\-_]/g, '');
const has = (norm, ...words) => words.every(w => norm.indexOf(w) >= 0);

// match 收到归一化后的候选文本（协议值、字典 label 等），返回是否属于该协议
export const PROTOCOLS = [
  {
    key: 'mqtt-json',
    editor: ProtocolConfigEditor,
    help: protoTip(''),
    match: n => n === 'mqttjson' || n === 'jsonovermqtt' || has(n, 'json', 'mqtt')
  },
  {
    key: 'tcp-json',
    editor: ProtocolConfigEditor,
    help: protoTip('<p>· TCP 报文以 <code>\\r\\n</code> 分隔。</p>'),
    match: n => n === 'tcpjson' || n === 'jsonovertcp' || has(n, 'json', 'tcp')
  },
  {
    key: 'Modbus-RTU',
    editor: ModbusConfigEditor,
    help: modbusTip,
    match: n => n === 'modbusrtu'
  },
  {
    key: 'Modbus-JY-R100',
    editor: ModbusConfigEditor,
    help: modbusTip,
    match: n => n === 'modbusjyr100'
  }
];

// 按产品的协议值查找登记项。value 是字典 value，options 是协议字典（用来补充 label 等候选文本）
export function findProtocol(value, options) {
  const hit = (options || []).find(o => String(o.value) === String(value));
  const candidates = [value];
  if (hit) {
    candidates.push(hit.value, hit.label);
    if (hit.raw) candidates.push(hit.raw.dictValue, hit.raw.dictLabel);
  }
  for (const c of candidates) {
    if (c === undefined || c === null) continue;
    const n = normalize(c);
    const entry = PROTOCOLS.find(p => p.match(n));
    if (entry) return { entry, hit };
  }
  return { entry: null, hit };
}

// 未登记协议的通用说明：协议名称、标识，加上字典项的 remark（授权详情「协议配置」tab 右侧使用）
export function plainProtocolHelp(protocolName, value, hit) {
  const esc = str => String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
  const remark = hit && hit.raw ? hit.raw.remark : '';
  return '<div class="protocol-tip protocol-tip__info">' +
    '<p><b>协议名称：</b>' + esc(protocolName) + '</p>' +
    '<p><b>协议标识：</b><code>' + esc(value === undefined || value === null ? '--' : value) + '</code></p>' +
    '<p><b>说明：</b></p></div>' +
    '<div class="protocol-tip"><p>' + (remark ? esc(remark) : '该协议暂无特别说明。') + '</p></div>';
}

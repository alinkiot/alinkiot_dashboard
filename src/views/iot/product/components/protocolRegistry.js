// 协议配置注册表：每个协议在这里登记自己的配置编辑器和使用说明。
// 产品详情的「协议配置」tab 会按产品的协议值找到对应条目：
//   有登记 -> 使用该协议的编辑器（editor）；没登记 -> 用转换配置编辑器，说明为协议名称、标识、字典 remark。
// 新增协议配置：写一个编辑器组件（props: product / protocolName / helpHtml，暴露 open()，保存后 $emit('saved')），
// 再在 PROTOCOLS 里加一项即可。
import ProtocolConfigEditor from './protocolConfigEditor.vue';
import ModbusConfigEditor from './modbusConfigEditor.vue';
import { jsonHelp, modbusHelp, plainHelp } from './protocolHelpMd';

// 归一化：忽略大小写、空格、连字符、下划线，让 "JSON Over TCP"/"json-over-tcp" 都能命中
const normalize = s => String(s).toLowerCase().replace(/[\s\-_]/g, '');
const has = (norm, ...words) => words.every(w => norm.indexOf(w) >= 0);

// match 收到归一化后的候选文本（协议值、字典 label 等），返回是否属于该协议
export const PROTOCOLS = [
  {
    key: 'mqtt-json',
    editor: ProtocolConfigEditor,
    help: jsonHelp(),
    match: n => n === 'mqttjson' || n === 'jsonovermqtt' || has(n, 'json', 'mqtt')
  },
  {
    key: 'tcp-json',
    editor: ProtocolConfigEditor,
    help: jsonHelp('- TCP 报文以 `\\r\\n` 分隔。\n\n'),
    match: n => n === 'tcpjson' || n === 'jsonovertcp' || has(n, 'json', 'tcp')
  },
  {
    key: 'Modbus-RTU',
    editor: ModbusConfigEditor,
    help: modbusHelp,
    match: n => n === 'modbusrtu'
  },
  {
    key: 'Modbus-JY-R100',
    editor: ModbusConfigEditor,
    help: modbusHelp,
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

// 未登记协议的通用说明（Markdown）：协议名称、标识，加上字典项的 remark（产品详情「协议配置」tab 右侧使用）
export function plainProtocolHelp(protocolName, value, hit) {
  return plainHelp(protocolName, value, hit && hit.raw ? hit.raw.remark : '');
}

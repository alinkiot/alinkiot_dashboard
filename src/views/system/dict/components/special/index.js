// 字典类型 -> 专用表格组件映射。
// 在 data.vue 里按当前 dictType 选组件；未命中的仍走通用 DictTable。
// 新增专用页：建一个组件文件，在这里加一行即可，无需改路由或菜单。
import ThingTable from './ThingTable.vue'
import ProtocolTable from './ProtocolTable.vue'
import PanelTable from './PanelTable.vue'
import FormulaTable from './FormulaTable.vue'
import PreTable from './PreTable.vue'

export const specialDictTables = {
  // 公共物模型：dictValue 是属性 JSON 数组，按字段名展开成列
  iot_product_thing: ThingTable,
  // 协议管理：dictValue 为协议标识字符串
  iot_protocol_id: ProtocolTable,
  // 计算公式：dictValue 为函数标识字符串
  iot_formula_funs: FormulaTable,
  // 协议预处理函数：dictValue 为函数标识字符串，remark 为说明
  iot_protocol_pre: PreTable,
  // 面板管理（品类管理）：dictValue 为品类标识字符串
  iot_product_mgr: PanelTable,
}

export function resolveSpecialTable(dictType) {
  return specialDictTables[dictType] || null
}

<template>
  <DictTable v-bind="$attrs" v-on="$listeners" dict-label-name="公式名称" dict-value-name="公式标识" />
</template>

<script>
import DictTable from '../dictTable.vue'

// 计算公式专用表格入口。
// 暂与通用 DictTable 显示一致，仅完成组件拆分；后续按需求在此定制。
export default {
  name: 'FormulaTable',
  components: { DictTable },
  inheritAttrs: false
}
</script>

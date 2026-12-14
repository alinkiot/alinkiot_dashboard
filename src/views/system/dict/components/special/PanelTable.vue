<template>
  <DictTable v-bind="$attrs" v-on="$listeners" dict-label-name="面板名称" dict-value-name="面板内容" />
</template>

<script>
import DictTable from '../dictTable.vue'

// 面板管理（品类管理）专用表格入口。
// 暂与通用 DictTable 显示一致，仅完成组件拆分；后续按需求在此定制。
export default {
  name: 'PanelTable',
  components: { DictTable },
  inheritAttrs: false
}
</script>

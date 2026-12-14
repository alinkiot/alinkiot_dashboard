<template>
  <DictTable v-bind="$attrs" v-on="$listeners" dict-label-name="协议名称" dict-value-name="协议标识" />
</template>

<script>
import DictTable from '../dictTable.vue'

// 协议管理专用表格入口。
// 暂与通用 DictTable 显示一致，仅完成组件拆分；后续按需求在此定制。
export default {
  name: 'ProtocolTable',
  components: { DictTable },
  inheritAttrs: false
}
</script>

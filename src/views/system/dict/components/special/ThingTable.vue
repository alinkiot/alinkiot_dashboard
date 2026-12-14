<template>
  <DictTable v-bind="$attrs" v-on="$listeners" dict-label-name="物模型名称" dict-value-name="物模型内容" />
</template>

<script>
import DictTable from '../dictTable.vue'

// 公共物模型专用表格入口。
// 暂与通用 DictTable 显示一致，仅完成组件拆分；后续按需求在此定制。
export default {
  name: 'ThingTable',
  components: { DictTable },
  inheritAttrs: false
}
</script>

<template>
  <DictTable v-bind="$attrs" v-on="$listeners" dict-label-name="函数名称" dict-value-name="函数标识" />
</template>

<script>
import DictTable from '../dictTable.vue'

// 协议预处理函数专用表格入口（字典类型 iot_protocol_pre）。
// 暂与通用 DictTable 显示一致。
export default {
  name: 'PreTable',
  components: { DictTable },
  inheritAttrs: false
}
</script>

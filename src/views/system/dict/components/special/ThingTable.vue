<template>
  <div>
    <el-alert
      type="info"
      :closable="false"
      show-icon
      class="thing-tip"
      title="建议使用「公共物模型」专用页面维护（管理员在「系统管理-菜单管理」将该菜单的组件路径改为 iot/thingTemplate）。"
    />
    <DictTable v-bind="$attrs" v-on="$listeners" dict-label-name="物模型名称" dict-value-name="物模型内容" />
  </div>
</template>

<script>
import DictTable from '../dictTable.vue'

// 旧入口：保留以兼容菜单未改的环境。新页面见 views/iot/thingTemplate，仅能经菜单访问，故此处只提示不跳转。
export default {
  name: 'ThingTable',
  components: { DictTable },
  inheritAttrs: false
}
</script>

<style scoped>
.thing-tip { margin-bottom: 12px; }
</style>

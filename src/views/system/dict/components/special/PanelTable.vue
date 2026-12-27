<template>
  <div>
    <el-alert
      type="info"
      :closable="false"
      show-icon
      class="panel-tip"
      title="建议使用「面板管理」专用页面维护（管理员在「系统管理-菜单管理」将该菜单的组件路径改为 iot/panel，并清空路由参数）。"
    />
    <DictTable v-bind="$attrs" v-on="$listeners" dict-label-name="面板名称" dict-value-name="面板内容" />
  </div>
</template>

<script>
import DictTable from '../dictTable.vue'

// 旧入口：保留以兼容菜单未改的环境。新页面见 views/iot/panel，仅能经菜单访问，故此处只提示不跳转。
export default {
  name: 'PanelTable',
  components: { DictTable },
  inheritAttrs: false
}
</script>

<style scoped>
.panel-tip { margin-bottom: 12px; }
</style>

<template>
  <div>
    <el-alert
      type="info"
      :closable="false"
      show-icon
      class="panel-tip"
      title="面板字典已统一为 JSON 格式，此页仅供查看，请使用「面板管理」专用页面维护（管理员在「系统管理-菜单管理」将该菜单的组件路径改为 iot/panel，并清空路由参数）。"
    />
    <DictTable v-bind="$attrs" v-on="$listeners" :buttons="[]" dict-label-name="面板名称" dict-value-name="面板内容" />
  </div>
</template>

<script>
import DictTable from '../dictTable.vue'

// 旧入口：保留以兼容菜单未改的环境，已改为只读（不再提供编辑/删除，避免写出旧格式）。新页面见 views/iot/panel，仅能经菜单访问，故此处只提示不跳转。
export default {
  name: 'PanelTable',
  components: { DictTable },
  inheritAttrs: false
}
</script>

<style scoped>
.panel-tip { margin-bottom: 12px; }
</style>

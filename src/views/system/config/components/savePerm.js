import { checkPermi } from '@/utils/permission'

// 配置专用弹窗的保存权限：新建 system:config:add，修改已有配置 system:config:edit。
// 没有权限时保存按钮不显示（表单在 config/index.vue 里整体只读）
export default {
  computed: {
    canSave() {
      return checkPermi([this.form && this.form.configId ? 'system:config:edit' : 'system:config:add'])
    }
  }
}

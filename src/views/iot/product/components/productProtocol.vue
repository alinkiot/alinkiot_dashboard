<template>
  <div class="product-protocol">
    <el-form inline size="small" class="proto-bar" @submit.native.prevent>
      <el-form-item label="协议标识">
        <el-select v-model="protocol" filterable placeholder="请选择协议标识" style="width:300px" :disabled="readonly">
          <el-option v-for="d in dict.type.iot_protocol_id" :key="d.value" :label="`${d.label}(${d.value})`" :value="d.value" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="!readonly">
        <el-button type="primary" :loading="saving" :disabled="!protocol || protocol === savedProtocol" @click="saveProtocol">保存协议标识</el-button>
      </el-form-item>
    </el-form>
    <el-alert v-if="readonly" class="ro-tip" type="info" show-icon :closable="false" title="没有产品编辑权限，只能查看。" />
    <component :is="editorComp" v-if="product.id && savedProtocol" :key="'pc-' + product.id + '-' + savedProtocol" inline
      :product="product" :protocol-name="protocolName" :help-html="helpHtml" :readonly="readonly" @saved="$emit('saved')" />
    <div v-else class="muted">请先选择协议标识并保存，再配置协议。</div>
  </div>
</template>
<script>
import ProtocolConfigEditor from './protocolConfigEditor.vue';
import { findProtocol, plainProtocolHelp } from './protocolRegistry';
import { saveProductProtocol } from './protocolConfigStore';

// 产品详情「协议配置」tab：协议标识（product.protocol）+ 该协议的配置编辑器（product.protocolConfig）
export default {
  name: 'ProductProtocol',
  dicts: ['iot_protocol_id'],
  props: {
    product: { type: Object, required: true },
    readonly: { type: Boolean, default: false }
  },
  data() {
    return { protocol: this.product.protocol || '', saving: false };
  },
  computed: {
    // 已保存的协议标识（来自产品对象）；下拉里改了但没保存时，编辑器仍按已保存的协议
    savedProtocol() {
      return this.product.protocol || '';
    },
    protocolHit() {
      return findProtocol(this.savedProtocol, this.dict.type.iot_protocol_id);
    },
    protocolName() {
      const hit = this.protocolHit.hit;
      return hit && hit.label ? hit.label : String(this.savedProtocol);
    },
    helpHtml() {
      const { entry, hit } = this.protocolHit;
      return entry ? entry.help : plainProtocolHelp(this.protocolName, this.savedProtocol, hit);
    },
    // 所有协议都内联显示：登记过的用各自的编辑器，未登记的用转换配置编辑器
    editorComp() {
      const entry = this.protocolHit.entry;
      return entry ? entry.editor : ProtocolConfigEditor;
    }
  },
  watch: {
    'product.protocol'(v) { this.protocol = v || ''; }
  },
  methods: {
    // 只改协议标识：protocolConfig 照常整列带回（先读最新值再写回，不改内容）
    saveProtocol() {
      this.saving = true;
      saveProductProtocol(this.product.id, { protocol: this.protocol }).then(() => {
        this.$modal.msgSuccess('保存成功');
        this.$emit('saved');
      }).finally(() => { this.saving = false; });
    }
  }
};
</script>
<style lang="scss" scoped>
.ro-tip { margin-bottom: 10px; }
.muted { color: var(--ui-text-tertiary, #909399); font-size: 13px; }
</style>

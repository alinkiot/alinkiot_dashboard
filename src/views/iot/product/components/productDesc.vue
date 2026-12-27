<template>
  <div class="product-desc">
    <div class="product-desc__bar">
      <template v-if="!editing">
        <el-button v-if="canEdit" v-hasPermi="['system:product:edit']" type="primary" size="mini" icon="el-icon-edit" @click="startEdit">编辑</el-button>
      </template>
      <template v-else>
        <span class="product-desc__count" :class="{ 'is-over': over }">{{ draft.length }} / {{ MAX_LEN }} 字</span>
        <el-radio-group v-model="pane" size="mini" class="product-desc__pane">
          <el-radio-button label="edit">编辑</el-radio-button>
          <el-radio-button label="preview">预览</el-radio-button>
        </el-radio-group>
        <el-button type="primary" size="mini" :loading="saving" :disabled="over" @click="save">保存</el-button>
        <el-button size="mini" :disabled="saving" @click="cancel">取消</el-button>
      </template>
    </div>
    <div v-if="over && editing" class="product-desc__warn">内容超过 {{ MAX_LEN }} 字符，无法保存，请精简后再保存。</div>

    <el-alert v-if="saveError && editing" class="product-desc__alert" type="error" show-icon :closable="false"
      title="保存失败，编辑内容已保留。若内容含单引号（'）或反斜杠（\），可能是后端尚未修复导致，可暂时去掉这些字符后重试，或联系后端。" />

    <div v-if="!editing" class="product-desc__view">
      <div v-if="value" class="md-body" v-html="html(value)"></div>
      <el-empty v-else description="暂无描述" :image-size="80">
        <el-button v-if="canEdit" v-hasPermi="['system:product:edit']" type="primary" size="small" @click="startEdit">编写描述</el-button>
      </el-empty>
    </div>
    <div v-else class="product-desc__split" :class="'is-' + pane">
      <el-input v-show="pane === 'edit' || wide" v-model="draft" class="product-desc__input" type="textarea" :rows="22" placeholder="使用 Markdown 编写产品描述" />
      <div v-show="pane === 'preview' || wide" class="product-desc__view product-desc__preview">
        <div v-if="draft" class="md-body" v-html="html(draft)"></div>
        <div v-else class="product-desc__empty">暂无描述</div>
      </div>
    </div>
  </div>
</template>
<script>
// 产品「描述」tab：doc 字段存 Markdown（老数据是纯 URL，linkify 渲染为可点击链接）。渲染用 markdown-it（html:false，原始 HTML 一律转义），
// 链接新窗口打开并加 rel=noopener；预览与编辑共用同一渲染实例。
import MarkdownIt from 'markdown-it';
import { updateObject } from '@/api/iot/table';
import { DESC_FIELD, DESC_MAX_LEN as MAX_LEN } from './productDescField';

const md = new MarkdownIt({ html: false, linkify: true, breaks: true });
const defaultLinkOpen = md.renderer.rules.link_open || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  tokens[idx].attrSet('target', '_blank');
  tokens[idx].attrSet('rel', 'noopener noreferrer');
  return defaultLinkOpen(tokens, idx, options, env, self);
};
// markdown-it 默认已拦截 javascript:/vbscript:/data: 链接；图片同样走 validateLink

export default {
  name: 'ProductDesc',
  props: {
    product: { type: Object, required: true },
    readonly: { type: Boolean, default: false }
  },
  data() {
    return { MAX_LEN, saveError: false, editing: false, draft: '', pane: 'edit', saving: false, wide: window.innerWidth > 768 };
  },
  computed: {
    value() { return this.product[DESC_FIELD] || ''; },
    canEdit() { return !this.readonly && !!this.product.id && this.$auth.hasPermi('system:product:edit'); },
    over() { return this.draft.length > MAX_LEN; }
  },
  mounted() { window.addEventListener('resize', this.onResize); },
  beforeDestroy() { window.removeEventListener('resize', this.onResize); },
  methods: {
    onResize() { this.wide = window.innerWidth > 768; },
    html(text) { return md.render(text || ''); },
    startEdit() {
      this.draft = this.value;
      this.pane = 'edit';
      this.saveError = false;
      this.editing = true;
    },
    cancel() {
      this.draft = this.value;
      this.saveError = false;
      this.editing = false;
    },
    save() {
      if (this.over || this.saving) return;
      this.saving = true;
      this.saveError = false;
      // 空内容传空串，绝不传 null；不对内容做任何转义
      const text = this.draft == null ? '' : String(this.draft);
      updateObject('product', { id: this.product.id, [DESC_FIELD]: text }).then(() => {
        this.$modal.msgSuccess('描述保存成功');
        this.editing = false;
        this.$emit('saved', this.draft);
      }).catch(() => {
        // 错误提示已由请求拦截器弹出，这里只保留编辑内容并显示行内说明
        this.saveError = true;
      }).finally(() => { this.saving = false; });
    }
  }
};
</script>
<style lang="scss" scoped>
.product-desc {
  &__bar { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-bottom: 8px; min-height: 28px; }
  &__count { margin-right: auto; font-size: 12px; color: var(--ui-text-tertiary, #909399); &.is-over { color: var(--ui-danger-text, #c02d26); } }
  &__alert { margin-bottom: 8px; }
  &__warn { margin-bottom: 8px; font-size: 12px; color: var(--ui-danger-text, #c02d26); }
  &__split { display: flex; gap: 12px; align-items: stretch; > * { flex: 1; min-width: 0; } }
  &__input ::v-deep textarea { font-family: Menlo, Consolas, 'Courier New', monospace; font-size: 13px; }
  &__view { padding: 8px 12px; border: 1px solid var(--ui-border, #ebeef5); border-radius: 6px; min-height: 120px; background: var(--ui-surface, #fff); }
  &__preview { overflow: auto; max-height: 560px; }
  &__empty { color: var(--ui-text-tertiary, #909399); font-size: 13px; }
}
@media (max-width: 768px) {
  .product-desc__pane { margin-right: 0; }
  .product-desc__bar { flex-wrap: wrap; }
}
@media (min-width: 769px) {
  .product-desc__pane { display: none; }
}
.md-body {
  font-size: 14px;
  line-height: 1.75;
  color: var(--ui-text-primary, #303133);
  word-break: break-word;
  ::v-deep {
    > :first-child { margin-top: 0; }
    > :last-child { margin-bottom: 0; }
    p { margin: 0 0 10px; }
    h1, h2, h3, h4, h5, h6 { margin: 18px 0 8px; font-weight: 600; color: var(--ui-text-primary, #303133); }
    h1 { font-size: 22px; } h2 { font-size: 18px; } h3 { font-size: 16px; }
    a { color: var(--current-color, #409eff); text-decoration: none; &:hover { text-decoration: underline; } }
    blockquote { margin: 0 0 12px; padding: 4px 0 4px 12px; border-left: 3px solid var(--current-color, #409eff); color: var(--ui-text-secondary, #606266); p { margin: 0; } }
    ul, ol { margin: 0 0 10px; padding-left: 22px; }
    code { padding: 1px 5px; border-radius: 4px; background: var(--ui-surface-2, #f5f7fa); color: var(--current-color, #409eff); font-family: Menlo, Consolas, 'Courier New', monospace; font-size: 12px; }
    pre { margin: 6px 0 12px; padding: 10px 12px; border-radius: 6px; background: var(--ui-surface-2, #f5f7fa); border: 1px solid var(--ui-border, #ebeef5); overflow-x: auto;
      code { padding: 0; background: none; color: var(--ui-text-primary, #303133); line-height: 1.7; white-space: pre; } }
    table { width: 100%; margin: 0 0 12px; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 6px 8px; border: 1px solid var(--ui-border, #ebeef5); text-align: left; }
    th { background: var(--ui-surface-2, #f5f7fa); font-weight: 600; }
    hr { border: 0; border-top: 1px solid var(--ui-border, #ebeef5); margin: 14px 0; }
    img { max-width: 100%; }
  }
}
</style>

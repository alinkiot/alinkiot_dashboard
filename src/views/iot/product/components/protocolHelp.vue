<template>
  <div class="protocol-tip-dialog" v-html="html"></div>
</template>
<script>
// 协议说明的展示容器：说明内容是 HTML 片段，样式在这里统一提供
export default {
  name: 'ProtocolHelp',
  props: { html: { type: String, default: '' } }
};
</script>
<style lang="scss">
.protocol-tip {
  font-size: 13px;
  line-height: 1.7;
  p { margin: 0 0 6px; }
  p:last-child { margin-bottom: 0; }
  code {
    background: var(--ui-surface-2, #f5f7fa);
    padding: 1px 4px;
    border-radius: 3px;
    color: #d14;
  }
  pre {
    margin: 6px 0;
    padding: 8px 10px;
    background: var(--ui-surface-2, #f5f7fa);
    border-radius: 4px;
    font-size: 12px;
    white-space: pre-wrap;
    word-break: break-all;
  }
  &__info { margin-bottom: 6px; }
}
.protocol-tip-dialog .protocol-tip { font-size: 14px; }
.theme-dark,
.theme-dark-blue,
.theme-green {
  .protocol-tip {
    color: #f5f5f7;
    code {
      background: rgba(255, 255, 255, 0.1);
      color: #ff9f9f;
    }
    pre {
      background: rgba(255, 255, 255, 0.06);
      color: #e5e5ea;
    }
  }
}
</style>

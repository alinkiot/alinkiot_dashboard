<template>
  <div class="protocol-tip-dialog md-body" v-html="rendered" @click="onClick"></div>
</template>
<script>
// 协议使用说明的展示容器。内容是 Markdown（见 protocolHelpMd.js），用 markdown-it 渲染：
// 不允许原始 HTML，链接新窗口打开，```json 代码块用 highlight.js 高亮并带「复制」按钮。
// 兼容：传入以 < 开头的 HTML 片段（产品详情里认证方式说明等）时原样显示。
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js/lib/highlight';
import json from 'highlight.js/lib/languages/json';

hljs.registerLanguage('json', json);

const md = new MarkdownIt({
  html: false,
  linkify: false,
  breaks: false,
  highlight(code, lang) {
    if (lang === 'json') {
      try { return hljs.highlight('json', code, true).value; } catch (e) { /* 回退为纯文本 */ }
    }
    return md.utils.escapeHtml(code);
  }
});

// 代码块：pre.md-code > button.md-copy + code
md.renderer.rules.fence = (tokens, idx, options) => {
  const token = tokens[idx];
  const lang = (token.info || '').trim().split(/\s+/)[0];
  const body = options.highlight(token.content, lang) || md.utils.escapeHtml(token.content);
  return '<pre class="md-code"><button type="button" class="md-copy">复制</button><code class="hljs' + (lang ? ' language-' + md.utils.escapeHtml(lang) : '') + '">' + body + '</code></pre>';
};

// 链接新窗口打开
const defaultLinkOpen = md.renderer.rules.link_open || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options));
md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  tokens[idx].attrSet('target', '_blank');
  tokens[idx].attrSet('rel', 'noopener');
  return defaultLinkOpen(tokens, idx, options, env, self);
};

export default {
  name: 'ProtocolHelp',
  props: { html: { type: String, default: '' } },
  computed: {
    rendered() {
      const text = this.html || '';
      return /^\s*</.test(text) ? text : md.render(text);
    }
  },
  methods: {
    // 代码块右上角「复制」：剪贴板不可用时静默忽略
    onClick(e) {
      const btn = e.target && e.target.closest ? e.target.closest('.md-copy') : null;
      if (!btn) return;
      const code = btn.parentNode.querySelector('code');
      if (!code) return;
      try {
        navigator.clipboard.writeText(code.textContent.replace(/\n$/, '')).then(() => {
          btn.textContent = '已复制';
          setTimeout(() => { btn.textContent = '复制'; }, 1500);
        }).catch(() => {});
      } catch (err) { /* 忽略 */ }
    }
  }
};
</script>
<style lang="scss" scoped>
.md-body {
  font-size: 13px;
  line-height: 1.75;
  color: var(--ui-text-primary, #303133);
  word-break: break-word;

  ::v-deep {
    > :first-child { margin-top: 0; }
    > :last-child { margin-bottom: 0; }
    p { margin: 0 0 8px; }
    strong { font-weight: 600; }
    a { color: var(--current-color, #409eff); text-decoration: none; &:hover { text-decoration: underline; } }

    // 标题：### 小节标题，上方浅分割线
    h1, h2, h3, h4 {
      margin: 18px 0 8px;
      font-weight: 600;
      color: var(--ui-text-primary, #303133);
    }
    h3 {
      padding-top: 14px;
      border-top: 1px solid var(--ui-border, #ebeef5);
      font-size: 14px;
    }
    h3:first-child { padding-top: 0; border-top: 0; margin-top: 0; }
    blockquote + h3 { margin-top: 4px; }

    // 引导文字（> 开头）：左侧主题色竖条
    blockquote {
      margin: 0 0 14px;
      padding: 4px 0 4px 12px;
      border-left: 3px solid var(--current-color, #409eff);
      color: var(--ui-text-primary, #303133);
      p { margin: 0; }
    }

    ul, ol { margin: 0 0 8px; padding-left: 20px; }
    li { margin: 0 0 6px; }
    li::marker { color: var(--ui-text-tertiary, #909399); }

    // 行内代码
    code {
      padding: 1px 5px;
      border-radius: 4px;
      background: var(--ui-surface-2, #f5f7fa);
      color: var(--current-color, #409eff);
      font-family: Menlo, Consolas, 'Courier New', monospace;
      font-size: 12px;
    }

    // 代码块：浅底圆角细边框，可横向滚动不折行
    pre.md-code {
      position: relative;
      margin: 6px 0 12px;
      padding: 10px 12px;
      border-radius: 6px;
      background: var(--ui-surface-2, #f5f7fa);
      border: 1px solid var(--ui-border, #ebeef5);
      overflow-x: auto;
      code {
        display: block;
        padding: 0;
        background: none;
        color: var(--ui-text-primary, #303133);
        font-size: 12px;
        line-height: 1.8;
        white-space: pre;
      }
    }
    .md-copy {
      position: sticky;
      float: right;
      top: 0;
      right: 0;
      margin: -4px -4px 0 8px;
      padding: 0 8px;
      height: 22px;
      border: 1px solid var(--ui-border, #dcdfe6);
      border-radius: 4px;
      background: var(--ui-surface-raised, #fff);
      color: var(--ui-text-secondary, #606266);
      font-size: 12px;
      line-height: 20px;
      cursor: pointer;
      opacity: 0;
      transition: opacity .15s;
    }
    pre.md-code:hover .md-copy { opacity: 1; }

    // JSON 高亮：全部走主题变量
    .hljs-attr { color: var(--current-color, #409eff); }
    .hljs-string { color: var(--ui-success-text, #248a3d); }
    .hljs-number { color: var(--ui-warning-text, #a65d00); }
    .hljs-literal, .hljs-keyword { color: var(--ui-danger-text, #c02d26); }
    .hljs-punctuation { color: var(--ui-text-tertiary, #909399); }

    table { width: 100%; margin: 0 0 10px; border-collapse: collapse; font-size: 12px; }
    th, td { padding: 6px 8px; border: 1px solid var(--ui-border, #ebeef5); text-align: left; }
    th { background: var(--ui-surface-2, #f5f7fa); font-weight: 600; }
    hr { border: 0; border-top: 1px solid var(--ui-border, #ebeef5); margin: 14px 0; }
  }
}
@media (max-width: 768px) {
  .md-body ::v-deep .md-copy { opacity: 1; }
}
// 旧 HTML 片段（认证方式说明等）沿用的样式
.protocol-tip-dialog.md-body { font-size: 14px; }
</style>
<style lang="scss">
.protocol-tip {
  font-size: 13px;
  line-height: 1.7;
  color: var(--ui-text-primary, #303133);
  p { margin: 0 0 6px; }
  p:last-child { margin-bottom: 0; }
  code {
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--ui-surface-2, #f5f7fa);
    color: var(--current-color, #409eff);
  }
  &__info { margin-bottom: 6px; }
}
.protocol-tip-dialog .protocol-tip { font-size: 14px; }
</style>

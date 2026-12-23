<template>
  <div class="protocol-tip-dialog protocol-help" v-html="rendered" @click="onClick"></div>
</template>
<script>
// 协议说明的展示容器：说明内容是 HTML 片段（<p>/<pre>/<code>），这里按固定约定整理成层级清楚的版式：
//  · 只含粗体的段落（"1. 取值路径"）→ 小节标题，带序号徽标
//  · 以"作用"开头的段落 → 引导文字（左侧主题色竖条）
//  · 以"· "开头的段落 → 列表项
//  · <pre> → 代码示例块，代码与说明文字分开显示
// 内容文字不改，只加 class。
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CJK = /[\u3400-\u9fff]/;

function renderPre(text) {
  const lines = String(text).replace(/\n$/, '').split('\n').map(line => {
    if (!line.trim()) return '<span class="pt-line pt-line--blank"></span>';
    const m = line.match(/^(.*?\S)\s{3,}(\S.*)$/);
    if (m && CJK.test(m[2])) return '<span class="pt-line"><span class="pt-k">' + esc(m[1]) + '</span><span class="pt-c">' + esc(m[2]) + '</span></span>';
    if (CJK.test(line.charAt(line.search(/\S/)))) return '<span class="pt-line"><span class="pt-c">' + esc(line.trim()) + '</span></span>';
    return '<span class="pt-line"><span class="pt-k">' + esc(line) + '</span></span>';
  });
  return '<pre class="pt-code"><button type="button" class="pt-copy">复制</button><code>' + lines.join('') + '</code></pre>';
}

function decorate(html) {
  if (!html || typeof DOMParser === 'undefined') return html || '';
  const doc = new DOMParser().parseFromString('<div id="r">' + html + '</div>', 'text/html');
  const root = doc.getElementById('r');
  Array.prototype.slice.call(root.querySelectorAll('pre')).forEach(pre => {
    const holder = doc.createElement('div');
    holder.innerHTML = renderPre(pre.textContent);
    pre.parentNode.replaceChild(holder.firstChild, pre);
  });
  Array.prototype.slice.call(root.querySelectorAll('p')).forEach(p => {
    const first = p.firstElementChild;
    const text = p.textContent.trim();
    if (first && first.tagName === 'B' && p.firstChild === first) {
      const bt = first.textContent.trim();
      const num = bt.match(/^(\d+)\.\s*(.*)$/);
      const only = text === bt;
      if (only || num) {
        // 小节标题；"6. xxx：说明" 这类标题后面带正文的，把正文拆成下一段
        const rest = only ? '' : p.innerHTML.slice(first.outerHTML.length).replace(/^[：:]\s*/, '');
        const h = doc.createElement('div');
        h.className = 'pt-h';
        h.innerHTML = (num ? '<span class="pt-n">' + esc(num[1]) + '</span>' : '') + '<span class="pt-t">' + esc(num ? num[2] : bt) + '</span>';
        p.parentNode.insertBefore(h, p);
        if (rest.trim()) { p.innerHTML = rest; } else { p.parentNode.removeChild(p); }
        return;
      }
      if (bt === '作用') { p.className = 'pt-lead'; return; }
    }
    if (/^·\s/.test(text)) {
      const fc = p.firstChild;
      if (fc && fc.nodeType === 3) fc.nodeValue = fc.nodeValue.replace(/^\s*·\s*/, '');
      p.className = 'pt-li';
    }
  });
  return root.innerHTML;
}

export default {
  name: 'ProtocolHelp',
  props: { html: { type: String, default: '' } },
  computed: {
    rendered() { return decorate(this.html); }
  },
  methods: {
    // 代码块右上角「复制」：只复制代码部分（不含说明文字），剪贴板不可用时静默忽略
    onClick(e) {
      const btn = e.target && e.target.closest ? e.target.closest('.pt-copy') : null;
      if (!btn) return;
      const lines = btn.parentNode.querySelectorAll('.pt-line');
      const text = Array.prototype.map.call(lines, l => {
        const k = l.querySelector('.pt-k');
        return k ? k.textContent : '';
      }).join('\n').replace(/\n+$/, '');
      try {
        navigator.clipboard.writeText(text).then(() => {
          btn.textContent = '已复制';
          setTimeout(() => { btn.textContent = '复制'; }, 1500);
        }).catch(() => {});
      } catch (err) { /* 忽略 */ }
    }
  }
};
</script>
<style lang="scss">
.protocol-help .protocol-tip,
.protocol-tip {
  font-size: 13px;
  line-height: 1.7;
  color: var(--ui-text-primary, #303133);
  p { margin: 0 0 6px; }
  p:last-child { margin-bottom: 0; }
  b { font-weight: 600; }
  // 行内代码：统一浅底圆角等宽，主题色文字
  code {
    padding: 1px 5px;
    border-radius: 4px;
    background: var(--ui-surface-2, #f5f7fa);
    color: var(--current-color, #409eff);
    font-family: Menlo, Consolas, 'Courier New', monospace;
    font-size: 12px;
  }
  .pt-lead {
    margin: 0 0 14px;
    padding: 4px 0 4px 12px;
    border-left: 3px solid var(--current-color, #409eff);
    color: var(--ui-text-primary, #303133);
  }
  .pt-h {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 18px 0 8px;
    padding-top: 14px;
    border-top: 1px solid var(--ui-border, #ebeef5);
    font-size: 14px;
    font-weight: 600;
    color: var(--ui-text-primary, #303133);
  }
  .pt-lead + .pt-h { margin-top: 4px; }
  .pt-n {
    flex: none;
    min-width: 20px;
    height: 20px;
    padding: 0 6px;
    box-sizing: border-box;
    border-radius: 10px;
    background: var(--current-color, #409eff);
    color: #fff;
    font-size: 12px;
    line-height: 20px;
    text-align: center;
  }
  .pt-li {
    position: relative;
    margin: 0 0 6px;
    padding-left: 14px;
    &::before {
      content: '';
      position: absolute;
      left: 2px;
      top: 0.72em;
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: var(--ui-text-tertiary, #909399);
    }
  }
  .pt-code {
    position: relative;
    margin: 6px 0 10px;
    padding: 10px 12px;
    border-radius: 6px;
    background: var(--ui-surface-2, #f5f7fa);
    border: 1px solid var(--ui-border, #ebeef5);
    font-family: Menlo, Consolas, 'Courier New', monospace;
    font-size: 12px;
    line-height: 1.8;
    overflow-x: auto;
    code { display: block; padding: 0; background: none; color: inherit; font-size: inherit; }
    .pt-copy {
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
    &:hover .pt-copy { opacity: 1; }
    @media (max-width: 768px) { .pt-copy { opacity: 1; } }
  }
  .pt-line { display: block; white-space: pre; }
  .pt-line--blank { height: 0.9em; }
  .pt-k { color: var(--ui-text-primary, #303133); }
  .pt-c { margin-left: 2em; color: var(--ui-text-tertiary, #909399); font-family: inherit; }
  .pt-line > .pt-c:only-child { margin-left: 0; }
  &__info { margin-bottom: 6px; }
}
.protocol-tip-dialog .protocol-tip { font-size: 14px; }
</style>

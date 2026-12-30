<template>
  <!-- 登录 / 注册共用外壳：一比一还原 highway-command 参考主题（night-cyan）的登录页，颜色固定，不随系统主题变 -->
  <div class="auth-shell">
    <theme-picker style="visibility: hidden; width: 0px;" />
    <header class="auth-top">
      <div class="auth-brand">
        <el-image v-if="logo" :src="logo" fit="contain" class="auth-logo">
          <el-image slot="error" :src="defLogo" fit="contain" class="auth-logo" />
        </el-image>
        <span class="auth-name">{{title}}</span>
      </div>
    </header>
    <main class="auth-main">
    <div class="auth-layout">
      <div class="auth-story">
        <p class="auth-eyebrow">{{eyebrow}}</p>
        <h1><span v-for="(line, i) in headline" :key="i" class="auth-hl">{{line}}</span></h1>
        <p class="auth-desc">{{desc}}</p>
        <div class="auth-features">
          <span v-for="f in features" :key="f">{{f}}</span>
        </div>
      </div>
      <div class="auth-card" v-loading="loading">
        <p class="auth-eyebrow">{{cardEyebrow}}</p>
        <h2>{{cardTitle}}</h2>
        <p class="auth-card-sub">{{title}}</p>
        <slot />
      </div>
    </div>
    </main>
    <footer class="auth-footer">{{copyright}}</footer>
  </div>
</template>

<script>
import ThemePicker from "@/components/ThemePicker/index.vue";

export default {
  name: "AuthShell",
  components: { ThemePicker },
  props: {
    title: { type: String, default: '' },
    logo: { type: String, default: undefined },
    defLogo: { type: String, default: '' },
    copyright: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    eyebrow: { type: String, default: '' },
    headline: { type: Array, default: () => [] },
    desc: { type: String, default: '' },
    features: { type: Array, default: () => [] },
    cardEyebrow: { type: String, default: '' },
    cardTitle: { type: String, default: '' }
  }
}
</script>

<style rel="stylesheet/scss" lang="scss">
// 令牌与尺寸均取自 highway-command/theme.css（night-cyan 与 .login-* 规则）
.auth-shell {
  --bg: #060b1a;
  --panel: rgba(16, 30, 66, .55);
  --panel-br: rgba(64, 120, 255, .22);
  --txt: #dce6ff;
  --sub: #99acd6;
  --cyan: #2bd4ff;
  --red: #ff4d5e;
  box-sizing: border-box;
  // 一屏放下：固定为视口高度（dvh 兜底 iOS 地址栏），不出现页面滚动
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  padding: 28px max(24px, 6vw) 0;
  background: repeating-linear-gradient(90deg, transparent 0 59px, #2bd4ff06 59px 60px), radial-gradient(ellipse at 15% 70%, #163465, transparent 65%), var(--bg);
  color: var(--txt);
  font-family: "PingFang SC", "Microsoft YaHei", -apple-system, "Segoe UI", sans-serif;
  font-size: 13px;
  line-height: 1.6;
  color-scheme: dark;
  *, *::before, *::after { box-sizing: border-box; }
  h1, h2, p { margin: 0; }
}
.auth-top { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.auth-brand { display: flex; align-items: center; gap: 12px; min-width: 0; max-width: 100%; }
.auth-logo { width: 46px; height: 46px; flex: none; display: block; }
.auth-name { font-size: 34px; line-height: 1.3; font-weight: 750; color: var(--cyan); letter-spacing: 2px; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.auth-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 420px);
  align-items: center;
  gap: 7vw;
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
}
// 主体占满顶部品牌行与底部版权之间的剩余高度，并垂直居中
.auth-main { flex: 1; min-height: 0; display: flex; align-items: center; padding: 12px 0; }
.auth-story {
  min-width: 0;
  h1 {
    font-size: clamp(32px, 4vw, 56px);
    font-weight: 800;
    line-height: 1.3;
    letter-spacing: 1px;
    margin: 20px 0;
    background: linear-gradient(90deg, #fff, #67b6ff);
    background-clip: text;
    -webkit-background-clip: text;
    color: transparent;
  }
  > p:not(.auth-eyebrow) { max-width: 470px; color: var(--sub); line-height: 1.9; }
}
.auth-hl { display: block; }
.auth-eyebrow { font-size: 10px; letter-spacing: 2px; color: var(--cyan); }
.auth-features { display: grid; gap: 14px; margin-top: 32px; color: var(--sub); span { border-left: 3px solid var(--cyan); padding-left: 14px; } }

.auth-card {
  min-width: 0;
  padding: 32px 36px;
  // 极矮屏幕兜底：卡片内部滚动，页面本身不滚
  max-height: 100%;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: var(--panel-br) transparent;
  border: 1px solid var(--panel-br);
  background: var(--panel);
  border-radius: 14px;
  box-shadow: inset 0 1px 0 #2bd4ff22, 0 16px 48px #0003;
  color: var(--txt);
  h2 { font-size: 25px; font-weight: 700; margin: 12px 0; letter-spacing: 0; color: var(--txt); display: block; }
  .auth-card-sub { color: var(--sub); font-size: 12px; }
  // 以下所有表单类样式加 !important：全局深色主题（theme-dark / dark-blue / green）里的 .el-input__inner、
  // .el-form、.el-checkbox__inner、.el-tabs__item.is-active 等规则本身带 !important 或更高优先级，不加会污染本页
  .el-loading-mask { background: rgba(6, 11, 26, .6) !important; }
  // theme-dark.scss 在 .theme-dark / .theme-dark-blue / .theme-green 下把 .register-form 当卡片：
  // 深色底（#0d1526 / #101e42 / #152a29）+ 阴影 + 12px 圆角 + 描边，表现为输入框背后一块深色底板。这里整块重置
  .auth-shell & .el-form { background: transparent !important; color: var(--txt) !important; box-shadow: none !important; border: 0 !important; border-radius: 0 !important; }

  // 表单：标签在上（参考页 label 24px 0 8px），输入框 12px 内边距、7px 圆角、底色同页面底色
  .el-form-item { margin: 0; }
  .el-form-item__label {
    display: block;
    float: none;
    padding: 0;
    margin: 18px 0 6px;
    line-height: 1.6;
    color: var(--sub) !important;
    font-size: 12px;
  }
  .el-form-item.is-required:not(.is-no-asterisk) > .el-form-item__label:before { display: none; }
  .el-form-item__content { line-height: 1.6; }
  .el-form-item.reg-actions { margin-top: 20px; }
  .el-tabs { margin-top: 12px; }
  // 校验提示绝对定位在标签留白处，出现时不撑高卡片
  .el-form-item__error { color: var(--red) !important; font-size: 11px; line-height: 1; padding-top: 2px; }
  .el-input__inner {
    height: auto;
    line-height: 1.6;
    padding: 10px 12px;
    font-size: 13px;
    color: var(--txt) !important;
    background: var(--bg) !important;
    border: 1px solid var(--panel-br) !important;
    border-radius: 7px;
    box-shadow: none !important;
    &::placeholder { color: rgba(153, 172, 214, .75) !important; }
    // hover / focus 只改 1px 描边颜色：不加 outline、不加 box-shadow 光晕、不改尺寸，避免外扩碰到上方标签
    // （之前 focus 用 2px outline + 4px offset，向外扩 6px，压住了标签底部 2px）
    &:hover { border-color: rgba(64, 120, 255, .5) !important; outline: none; box-shadow: none !important; }
    &:focus { border-color: var(--cyan) !important; outline: none; box-shadow: none !important; }
  }
  // 校验错误态：四种交互状态下四边都保持红色描边
  .el-form-item.is-error .el-input__inner,
  .el-form-item.is-error .el-input__inner:hover,
  .el-form-item.is-error .el-input__inner:focus { border-color: var(--red) !important; }
  // Element 的 tabs 内容区默认 overflow:hidden，保持 visible，避免裁掉输入框描边左右两侧
  .el-tabs__content { overflow: visible; }
  .el-input--suffix .el-input__inner { padding-right: 44px; }
  .el-input__suffix { right: 8px; }
  .el-input__icon { color: var(--cyan) !important; line-height: 1.6; }
  .el-input .el-input__clear { color: var(--sub); }
  // 「输入框 + 获取验证码」
  .el-input-group { display: flex; align-items: stretch; }
  .el-input-group > .el-input__inner { flex: 1; min-width: 0; border-top-right-radius: 0; border-bottom-right-radius: 0; }
  .el-input-group__append {
    flex: 0 0 auto;
    width: auto;
    display: flex;
    align-items: center;
    padding: 0;
    background: var(--bg) !important;
    color: var(--cyan) !important;
    border: 1px solid var(--panel-br) !important;
    border-left: none !important;
    border-radius: 0 7px 7px 0;
    .el-button { margin: 0; padding: 0 14px; height: 100%; border: 0 !important; background: transparent !important; color: var(--cyan) !important; font-size: 12px; white-space: nowrap; border-radius: 0; }
  }
  // 深色主题全局把输入框组改成「外层整体描边、内部去边、append 透明底」，红框色也不同（#ff3b30）；
  // 这里用更高优先级恢复参考页的「输入框 + 后缀按钮」两段描边，错误态两段都标红
  .auth-shell & .el-input-group,
  .auth-shell & .el-form-item.is-error .el-input-group { border: 0 currentColor !important; border-radius: 0 !important; }
  .auth-shell & .el-input-group > .el-input__inner { border: 1px solid var(--panel-br) !important; border-right: 1px solid var(--panel-br) !important; }
  .auth-shell & .el-input-group > .el-input__inner:hover { border-color: rgba(64, 120, 255, .5) !important; }
  .auth-shell & .el-input-group > .el-input__inner:focus { border-color: var(--cyan) !important; }
  .auth-shell & .el-input-group > .el-input-group__append { border: 1px solid var(--panel-br) !important; border-left: none !important; background: var(--bg) !important; }
  .auth-shell & .el-form-item.is-error .el-input-group > .el-input__inner,
  .auth-shell & .el-form-item.is-error .el-input-group > .el-input-group__append { border-color: var(--red) !important; }
  .auth-shell & .el-form-item.is-error .el-input-group > .el-input__inner { border-right-color: var(--panel-br) !important; }
  .el-checkbox { margin: 20px 0 20px !important; }
  .el-checkbox__label { color: var(--sub) !important; font-size: 12px; }
  .el-checkbox__inner { background: var(--bg) !important; border-color: var(--panel-br) !important; }
  .el-checkbox__input.is-checked .el-checkbox__inner { background: var(--cyan) !important; border-color: var(--cyan) !important; }
  .el-checkbox__input.is-checked .el-checkbox__inner::after { border-color: var(--bg) !important; }
  .el-checkbox__input.is-focus .el-checkbox__inner { border-color: var(--cyan); }
  .el-checkbox__input.is-checked + .el-checkbox__label { color: var(--sub) !important; }

  // 主按钮：参考页 .login-submit
  .el-button--primary {
    width: 100%;
    padding: 12px;
    margin-top: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--bg) !important;
    background: var(--cyan) !important;
    border: 1px solid var(--cyan) !important;
    border-radius: 7px;
    &:hover, &:focus, &:active { color: var(--bg) !important; background: var(--cyan) !important; border-color: var(--cyan) !important; }
  }
  .el-button--primary.is-loading::before { background: rgba(43, 212, 255, .3); }
  // 文字按钮（立即注册 / 返回登录 / 微信登录）：参考页 .login-eye 的青色小字
  .el-button--text { color: var(--cyan) !important; background: transparent !important; border-color: transparent !important; font-size: 12px; padding: 5px; }
  .el-button--text:hover, .el-button--text:focus { color: var(--cyan) !important; }

  // Tab：青色激活，细分隔线用面板描边色
  .el-tabs__header { margin: 0; border-color: currentColor !important; }
  .el-checkbox, .el-checkbox__input { color: var(--sub) !important; }
  .el-tabs__nav-wrap::after { height: 1px; background-color: var(--panel-br); }
  .el-tabs__item { height: 36px; line-height: 36px; padding: 0 20px 0 0; font-size: 13px; color: var(--sub) !important; &.is-active { color: var(--cyan) !important; } &:hover { color: var(--txt) !important; } }
  .el-tabs__active-bar { background-color: var(--cyan); }
  .el-divider { background-color: var(--panel-br); }
}

.auth-footer { flex: none; text-align: center; color: var(--sub); font-size: 11px; line-height: 1.6; padding: 6px 0 10px; min-height: 30px; }

@media (prefers-reduced-motion: reduce) { .auth-shell *, .auth-shell *::before, .auth-shell *::after { animation: none !important; transition: none !important; } }

// 矮屏（<=800）与手机：收紧卡片内部间距，保证注册卡在 1366x768 / 1280x720 和 390x844 一屏放下
@media (max-height: 800px), (max-width: 760px) {
  .auth-shell { padding-top: 16px; }
  .auth-main { padding: 8px 0; }
  .auth-card { padding: 22px 28px; }
  .auth-card h2 { font-size: 22px; margin: 6px 0; }
  .auth-card .el-form-item__label { margin: 14px 0 4px; }
  .auth-card .el-input__inner { padding: 8px 12px; }
  .auth-card .el-button--primary { padding: 9px; }
  .auth-card .el-form-item.reg-actions { margin-top: 14px; }
  .auth-card .el-checkbox { margin: 12px 0 12px !important; }
  .auth-name { font-size: 30px; }
  .auth-logo { width: 40px; height: 40px; }
  .auth-story h1 { margin: 12px 0; font-size: clamp(28px, 3.4vw, 44px); }
  .auth-features { margin-top: 20px; gap: 10px; }
}
@media (max-height: 700px) {
  .auth-features { display: none; }
  .auth-card { padding: 18px 24px; }
  .auth-card .el-form-item__label { margin: 8px 0 3px; }
  .auth-card .el-tabs { margin-top: 6px; }
}

// 矮屏（<=700）：页面允许整体纵向滚动（min-height + dvh），卡片不再内部滚动，避免底部内容被裁切
@media (max-height: 700px) {
  .auth-shell { height: auto; min-height: 100vh; min-height: 100dvh; overflow: visible; }
  .auth-card { max-height: none; overflow: visible; }
}

// 平板/小笔记本（<=1024）：触控目标约 40px，输入框 16px
@media (max-width: 1024px) {
  .auth-card .el-input__inner { font-size: 16px; line-height: 1.4; }
  .auth-card .el-tabs__item { height: 40px; line-height: 40px; }
  .auth-card .el-button--primary { min-height: 40px; }
}

// 手机：单列、页面整体可滚动；输入框字号 16px（防 iOS 聚焦放大）、触控目标约 40px
@media (max-width: 760px) {
  .auth-shell { padding: 12px 16px 0; height: auto; min-height: 100vh; min-height: 100dvh; overflow-x: hidden; overflow-y: visible; }
  .auth-top { gap: 8px; }
  .auth-brand { gap: 8px; }
  .auth-name { font-size: 24px; line-height: 1.2; letter-spacing: 1px; white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; word-break: break-all; }
  .auth-logo { width: 32px; height: 32px; }
  .auth-main { overflow: visible; padding: 8px 0; }
  .auth-layout { grid-template-columns: minmax(0, 1fr); gap: 0; margin: 0 auto; max-width: 480px; }
  // 手机端隐藏左侧标题与要点，让表单卡尽量一屏放下
  .auth-story { display: none; }
  .auth-card { padding: 16px 18px; max-height: none; overflow: visible; }
  .auth-card h2 { font-size: 20px; margin: 4px 0 0; }
  .auth-card .auth-card-sub { display: none; }
  .auth-card .el-form-item__label { margin: 6px 0 2px; }
  .auth-card .el-input__inner { font-size: 16px; line-height: 1.4; padding: 8px 12px; min-height: 40px; }
  .auth-card .el-input--suffix .el-input__inner { padding-right: 44px; }
  .auth-card .el-input__icon { line-height: 1.4; }
  // 校验报错时给提示文字留出一行，避免压在下一项标签上（页面可纵向滚动）
  .auth-card .el-form-item.is-error { margin-bottom: 14px; }
  .auth-card .el-input-group__append .el-button { font-size: 13px; min-height: 38px; padding: 0 12px; }
  .auth-card .el-button--primary { min-height: 40px; font-size: 14px; padding: 9px; }
  .auth-card .el-button--text { min-height: 36px; font-size: 13px; }
  .auth-card .el-tabs__item { height: 40px; line-height: 40px; font-size: 14px; }
  .auth-card .el-checkbox { margin: 10px 0 !important; }
  .auth-card .el-checkbox__label { font-size: 13px; }
  .auth-card .el-form-item.reg-actions { margin-top: 12px; }
  .auth-footer { padding: 4px 0 8px; word-break: break-all; }
}
// 极窄屏（320）：再收紧左右留白
@media (max-width: 340px) {
  .auth-shell { padding-left: 12px; padding-right: 12px; }
  .auth-name { font-size: 20px; }
  .auth-card { padding: 14px; }
}
</style>

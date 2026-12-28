<template>
  <!-- 登录 / 注册共用外壳：参考主题背景 + 左品牌区 + 右表单卡（卡片配色跟随系统主题） -->
  <div :class="'auth-shell ' + sideTheme" :style="rootCss">
    <theme-picker style="visibility: hidden; width: 0px;" />
    <div class="auth-layout">
      <section class="auth-story">
        <div class="auth-brand">
          <el-image v-if="logo" :src="logo" fit="contain" class="auth-logo">
            <el-image slot="error" :src="defLogo" fit="contain" class="auth-logo" />
          </el-image>
          <div class="auth-name">{{title}}</div>
        </div>
        <p class="auth-eyebrow">{{eyebrow}}</p>
        <h1 class="auth-headline"><span v-for="(line, i) in headline" :key="i" class="auth-hl">{{line}}</span></h1>
        <p class="auth-desc">{{desc}}</p>
        <div class="auth-features">
          <span v-for="f in features" :key="f">{{f}}</span>
        </div>
      </section>
      <div class="auth-card" v-loading="loading" :style="'color:' + hdColor">
        <slot />
      </div>
    </div>
    <!--  底部  -->
    <div class="auth-footer">
      <span>{{copyright}}</span>
    </div>
  </div>
</template>

<script>
import ThemePicker from "@/components/ThemePicker/index.vue";
import { ensureContrastWithWhite, mixWithWhite, toRgba } from '@/utils/contrast'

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
    features: { type: Array, default: () => [] }
  },
  computed: {
    theme() {
      return this.$store.state.settings.theme;
    },
    sideTheme() {
      return this.$store.state.settings.sideTheme;
    },
    bgColor() {
      return this.$store.state.settings.headerBgColor;
    },
    hdColor() {
      return this.$store.state.settings.rightToolbarColor;
    },
    // 把当前主题配色注入为 CSS 变量，供表单卡/输入框/按钮使用（背景与品牌区固定取参考主题，不随主题变）
    rootCss() {
      const accent = this.theme || '#0071e3'
      // 主按钮 / 激活 Tab / 焦点环都是「填充色承载白字」，主题色过亮时压暗到达标
      const accentStrong = ensureContrastWithWhite(accent)
      const accentFocus = mixWithWhite(accent, 0.35)
      return '--login-accent:' + accentStrong +
        ';--current-color:' + accent +
        ';--current-color-strong:' + accentStrong +
        ';--current-color-focus:' + accentFocus +
        ';--current-color-ring:' + toRgba(accentFocus, 0.26) +
        ';--login-panel:' + (this.bgColor || '#1d1d1f') +
        ';--login-text:' + (this.hdColor || '#f5f5f7') + ';'
    }
  }
}
</script>

<style rel="stylesheet/scss" lang="scss">
.auth-shell {
  position: relative;
  box-sizing: border-box;
  height: 100%;
  overflow-y: auto;
  padding: 36px max(24px, 6vw) 60px;
  // 背景固定取自 highway-command 参考主题（night-cyan），不随系统主题变化，也不使用 siteInfo 背景图
  background:
    repeating-linear-gradient(90deg, transparent 0 59px, #2bd4ff14 59px 60px),
    radial-gradient(ellipse at 15% 70%, #163465, transparent 65%),
    #060b1a;
  --auth-sub: #99acd6;
  --auth-cyan: #2bd4ff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.auth-layout {
  box-sizing: border-box;
  width: 100%;
  max-width: 1080px;
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 440px);
  align-items: center;
  gap: 6vw;
}
.auth-story {
  min-width: 0;
  color: #dce6ff;
  animation: authFadeUp 0.6s ease both;
}
.auth-brand {
  display: flex;
  align-items: center;
  gap: 14px;
}
.auth-logo {
  width: 48px;
  height: 48px;
  flex: none;
  object-fit: contain;
  filter: drop-shadow(0 6px 16px rgba(0, 0, 0, 0.3));
}
.auth-name {
  font-size: 26px;
  font-weight: 500;
  line-height: 1.2;
  letter-spacing: -0.02em;
  word-break: break-all;
}
.auth-eyebrow {
  margin: 56px 0 0;
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--auth-cyan);
}
.auth-headline {
  margin: 18px 0;
  font-size: clamp(30px, 3.6vw, 46px);
  line-height: 1.3;
  font-weight: 600;
  color: #fff;
}
.auth-hl { display: block; }
.auth-desc {
  max-width: 440px;
  margin: 0;
  line-height: 1.9;
  color: var(--auth-sub);
}
.auth-features {
  display: grid;
  gap: 14px;
  margin-top: 32px;
  color: var(--auth-sub);
  span {
    border-left: 3px solid var(--auth-cyan);
    padding-left: 14px;
  }
}

// 表单卡：底色取系统主题面板色，浅色主题换白底深字
.auth-card {
  position: relative;
  box-sizing: border-box;
  min-width: 0;
  padding: 36px;
  border-radius: 20px;
  background: color-mix(in srgb, var(--login-panel, #1d1d1f) 82%, transparent);
  backdrop-filter: saturate(180%) blur(24px);
  -webkit-backdrop-filter: saturate(180%) blur(24px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.06) inset,
    0 20px 60px rgba(0, 0, 0, 0.45),
    0 8px 24px rgba(0, 0, 0, 0.3);
  overflow: hidden;
  animation: authFadeUp 0.6s ease 0.08s both;
  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, transparent, var(--login-accent, #0071e3), var(--current-color, #3b82f6), transparent);
    opacity: 0.9;
  }
  .el-form-item { margin-bottom: 20px; }
  .el-input {
    height: 48px;
    input {
      height: 48px;
      background: color-mix(in srgb, var(--login-accent, #ffffff) 10%, rgba(255, 255, 255, 0.04));
      border-color: color-mix(in srgb, var(--login-accent, #ffffff) 25%, rgba(255, 255, 255, 0.1));
      color: var(--login-text, #f5f5f7);
      border-radius: 10px;
      transition: border-color 0.3s, box-shadow 0.3s;
      &:focus {
        border-color: var(--current-color-focus, #2997ff);
        box-shadow: 0 0 0 3px var(--current-color-ring, rgba(41, 151, 255, 0.2));
      }
      &::placeholder { color: rgba(255, 255, 255, 0.35); }
    }
  }
  // 前缀图标（svg 与字体图标）统一用次要文字色；深色卡上必须足够亮
  .input-icon,
  .el-input__icon {
    color: rgba(255, 255, 255, 0.6) !important;
  }
  .input-icon {
    height: 48px;
    width: 14px;
    margin-left: 2px;
  }
  .el-button--primary {
    height: 48px;
    border-radius: 10px;
    font-size: 16px;
    font-weight: 500;
    background-color: var(--login-accent, #0071e3);
    border-color: var(--login-accent, #0071e3);
    box-shadow: none;
    transition: filter .18s ease, transform .12s ease;
    &:hover, &:focus {
      background-color: var(--login-accent, #0071e3);
      border-color: var(--login-accent, #0071e3);
      filter: brightness(1.07);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 4px 14px rgba(0, 0, 0, 0.24);
    }
    &:active { filter: brightness(0.95); transform: translateY(1px); }
  }
}

.auth-footer {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 40px;
  line-height: 40px;
  text-align: center;
  color: var(--auth-sub);
  font-size: 12px;
}

.auth-shell.theme-light,
.auth-shell.theme-blue {
  .auth-card {
    background: rgba(255, 255, 255, 0.9);
    border-color: rgba(0, 0, 0, 0.08);
    box-shadow:
      0 1px 0 rgba(255, 255, 255, 0.7) inset,
      0 20px 60px rgba(0, 0, 0, 0.18),
      0 8px 24px rgba(0, 0, 0, 0.1);
    // 浅底卡片强制深色文字，盖过内联的浅色 hdColor
    color: #1d1d1f !important;
    .el-input input {
      background: color-mix(in srgb, var(--login-accent, #0071e3) 6%, rgba(0, 0, 0, 0.02));
      border-color: color-mix(in srgb, var(--login-accent, #0071e3) 25%, rgba(0, 0, 0, 0.1));
      color: #1d1d1f;
      &:focus { border-color: var(--login-accent, #0071e3); }
      &::placeholder { color: rgba(0, 0, 0, 0.35); }
    }
    .input-icon,
    .el-input__icon { color: rgba(0, 0, 0, 0.45) !important; }
  }
}

@keyframes authFadeUp {
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .auth-story, .auth-card { animation: none; }
}

@media screen and (max-width: 768px) {
  .auth-shell { padding: 24px 20px 56px; align-items: flex-start; }
  .auth-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    max-width: 480px;
  }
  .auth-eyebrow,
  .auth-desc,
  .auth-features { display: none; }
  .auth-headline { margin: 20px 0 0; font-size: 28px; }
  .auth-card { padding: 28px 20px 20px; }
}
</style>

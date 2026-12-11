<template>
  <div id="app">
    <router-view v-if="isRouterAlive" />
    <!-- 主题切换：一层柔和的主题色光晕短暂淡入淡出，不遮挡内容 -->
    <div v-if="themeRevealing" class="theme-reveal" aria-hidden="true"></div>
  </div>
</template>

<script>
const THEME_CLASSES = ['theme-light', 'theme-dark', 'theme-dark-blue', 'theme-blue', 'theme-green']

// Element UI 初始化时会把 background-color 作为内联样式写到 table 容器上，
// 内联 style 优先级高于任何外部 CSS（即使加了 !important），只有更晚注入的
// <style> + !important 才能覆盖。每次切主题时重写这个 style 标签即可，不需要刷新。
//
// 所有主题都需要处理：深色主题用自身背景色，亮色主题也需要显式覆盖（防止残留）。
const TABLE_BG = {
  'theme-light':     '#ffffff',
  'theme-blue':      '#ffffff',
  'theme-dark':      '#0d1526',
  'theme-dark-blue': '#060b1a',
  'theme-green':     '#0d1b1b'
}
// 表头使用独立的表面色，与表格主体拉开层次，同时沿用各主题的输入框底色。
const TABLE_HEADER_BG = {
  'theme-light':     '#eaf1fb',
  'theme-blue':      '#f5f7fa',
  'theme-dark':      '#121c30',
  'theme-dark-blue': '#16305e',
  'theme-green':     '#1d3935'
}

function buildTableStyle(theme) {
  const bg = TABLE_BG[theme]
  const headerBg = TABLE_HEADER_BG[theme]
  if (!bg) return ''
  return `
    .${theme} .el-table,
    .${theme} .el-table__header-wrapper,
    .${theme} .el-table__body-wrapper,
    .${theme} .el-table__footer-wrapper,
    .${theme} .el-table__fixed,
    .${theme} .el-table__fixed-right,
    .${theme} .el-table__fixed .el-table__fixed-body-wrapper,
    .${theme} .el-table__fixed-right .el-table__fixed-body-wrapper {
      background-color: ${bg} !important;
    }
    .${theme} .el-table th.el-table__cell {
      background-color: ${headerBg} !important;
    }
    /* 深色主题把背景画在 td 上；切回亮色后 td 变成 transparent，背景本应由 tr 的白色透出，
       但 Chrome 不会重绘 tr 的背景，单元格会一直保留深色，直到刷新。
       给 td 一个明确的背景（继承 tr）让单元格自己重绘。不加 !important，
       斑马纹、hover、当前行等规则照常覆盖它。 */
    .${theme} .el-table td.el-table__cell {
      background-color: inherit;
    }
  `
}

export default  {
    name:  'App',
    provide() {
      return {
        reload: this.reload
      }
    },
    data() {
      return {
        isRouterAlive: true,
        // 主题切换柔和光晕过渡（只由 settings/themeSwitchSeq 触发）
        themeRevealing: false,
        _themeRevealTimer: null
      }
    },
    computed: {
      sideTheme() {
        return this.$store.state.settings.sideTheme
      },
      themeSwitchSeq() {
        return this.$store.state.settings.themeSwitchSeq || 0
      }
    },
    watch: {
      sideTheme: {
        immediate: true,
        handler(val) {
          this.applyThemeClass(val)
          this.applyDarkTableStyle(val)
        }
      },
      // 只在用户主动切换主题（导航栏主题菜单 / 设置抽屉主题卡片）时播放光晕。
      // 初始化时 SET_SITE 恢复主题不会递增这个计数，避免非切换场景误触发。
      themeSwitchSeq() {
        this.playThemeReveal()
      }
    },
    methods: {
      // 同步 body 的主题类名：先移除所有已知主题类，再加当前主题类，
      // 避免切主题后旧类残留，导致表格行背景等依赖 body class 的样式不刷新
      applyThemeClass(val) {
        const body = document.body
        THEME_CLASSES.forEach(c => body.classList.remove(c))
        if (val) {
          body.classList.add(val)
        }
      },
      // 动态注入/更新覆盖表格内联背景色的 <style> 标签。
      // Element UI 初始化时会把 background-color 作为内联样式写到 table 容器上，
      // 普通 CSS（即使 !important）无法覆盖内联样式，必须用同样晚注入的 <style> + !important。
      // 所有主题都注入：深色用深色背景，亮色显式写白色，防止从深色切回来时残留。
      applyDarkTableStyle(val) {
        const id = '__dark-table-override__'
        let el = document.getElementById(id)
        if (!el) {
          el = document.createElement('style')
          el.id = id
          document.head.appendChild(el)
        }
        el.textContent = buildTableStyle(val)
      },
      // 主题切换：播放一层柔和光晕过渡（淡入淡出，不遮挡内容）
      playThemeReveal() {
        this.themeRevealing = false
        this.$nextTick(() => {
          this.themeRevealing = true
          clearTimeout(this._themeRevealTimer)
          this._themeRevealTimer = setTimeout(() => {
            this.themeRevealing = false
          }, 450)
        })
      },
      reload() {
        this.isRouterAlive = false;
        this.$nextTick(function() {
          this.isRouterAlive = true;
        });
      }
    },
    metaInfo() {
        return {
            title: this.$store.state.settings.dynamicTitle && this.$store.state.settings.title,
            titleTemplate: title => {
                const site_title = this.$store.state.settings.siteInfo && this.$store.state.settings.siteInfo.site_title;
                const site = site_title ? site_title : process.env.VUE_APP_TITLE
                return title ? `${title} - ${site}` : site
            }
        }
    }
}
</script>

<style lang="scss">
/* 主题切换：一层柔和的主题色光晕短暂淡入淡出，动静小、不遮挡内容。 */
.theme-reveal {
  position: fixed;
  inset: 0;
  z-index: 3001;
  pointer-events: none;
  background: radial-gradient(circle at 50% 50%,
    var(--current-color-ring, rgba(40, 97, 196, 0.18)) 0%,
    transparent 60%);
  animation: themeSoftGlow 0.45s ease-in-out both;
}

@keyframes themeSoftGlow {
  0%   { opacity: 0; }
  45%  { opacity: 1; }
  100% { opacity: 0; }
}

/* 尊重减少动态效果的系统偏好 */
@media (prefers-reduced-motion: reduce) {
  .theme-reveal { animation-duration: 0.01ms; }
}
</style>

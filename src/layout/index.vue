<template>
  <div
    :class="classObj"
    class="app-wrapper"
    :style="{
      '--current-color': theme,
      '--current-color-strong': accentStrong,
      '--current-color-focus': accentFocus,
      '--current-color-ring': accentRing
    }"
  >
    <div v-if="device==='mobile'&&sidebar.opened" class="drawer-bg" @click="handleClickOutside" />
    <sidebar v-if="!sidebar.hide" class="sidebar-container" />
    <div :class="{hasTagsView:needTagsView,sidebarHide:sidebar.hide}" class="main-container">
      <div :class="{'fixed-header':fixedHeader}" :style="'background-color:'+ headerBgColor + ';color:' + rightToolbarColor + ';'">
        <navbar />
        <tags-view v-if="needTagsView" />
      </div>
      <app-main :style="'background-color:'+ bodyBgColor + ';'" />
      <right-panel>
        <settings />
      </right-panel>
    </div>
  </div>
</template>

<script>
import RightPanel from '@/components/RightPanel'
import { AppMain, Navbar, Settings, Sidebar, TagsView } from './components'
import ResizeMixin from './mixin/ResizeHandler'
import { mapState } from 'vuex'
import { getToken } from '@/utils/auth'
import variables from '@/assets/styles/variables.scss'
import { ensureContrastWithWhite, mixWithWhite, toRgba } from '@/utils/contrast'

export default {
  name: 'Layout',
  components: {
    AppMain,
    Navbar,
    RightPanel,
    Settings,
    Sidebar,
    TagsView
  },
  mixins: [ResizeMixin],
  computed: {
    ...mapState({
      theme: state => state.settings.theme,
      sidebarWidth: state => state.settings.sidebarWidth,
      titleSize: state => state.settings.titleSize,
      headerBgColor: state => state.settings.headerBgColor,
      rightToolbarColor: state => state.settings.rightToolbarColor,
      bodyBgColor: state => state.settings.bodyBgColor,
      sideTheme: state => state.settings.sideTheme,
      sidebar: state => state.app.sidebar,
      device: state => state.app.device,
      needTagsView: state => state.settings.tagsView,
      fixedHeader: state => state.settings.fixedHeader
    }),
    marginLeft() {
      if (this.sidebar.hide) {
        return '0px'
      } else {
        return this.sidebarWidth + 'px'
      }
    },
    // 承载白字的填充色：主题色若过亮（如工业青绿 #6ce9b2）会被压暗到达标，
    // 避免主按钮 / 激活标签出现「白字压浅底」读不清的问题
    accentStrong() {
      return ensureContrastWithWhite(this.theme || '#0071e3')
    },
    isDarkTheme() {
      return ['theme-dark', 'theme-dark-blue', 'theme-green'].indexOf(this.sideTheme) > -1
    },
    // 聚焦描边色：深色主题下把主题色提亮一档，否则深底上看不出描边
    accentFocus() {
      const accent = this.theme || '#0071e3'
      return this.isDarkTheme ? mixWithWhite(accent, 0.38) : accent
    },
    // 描边外的 3px 光晕。半透明 + 同色相，视觉上是一个焦点框而不是两层
    accentRing() {
      const accent = this.theme || '#0071e3'
      return this.isDarkTheme
        ? toRgba(mixWithWhite(accent, 0.38), 0.26)
        : toRgba(accent, 0.16)
    },
    classObj() {
      return {
        hideSidebar: !this.sidebar.opened,
        openSidebar: this.sidebar.opened,
        withoutAnimation: this.sidebar.withoutAnimation,
        mobile: this.device === 'mobile'
      }
    },
    variables() {
      return variables
    }
  },
  created() {
    this.getSiteInfo()
  },
  watch: {
    // 弹窗 / 下拉面板是 append 到 body 的，拿不到 .app-wrapper 上的变量，
    // 会退回 var() 里的兜底值（旧主题蓝）。所以同步一份到 body 上。
    accentFocus: {
      immediate: true,
      handler() {
        this.syncRootVars()
      }
    }
  },
  methods: {
    syncRootVars() {
      const body = document.body
      if (!body) return
      body.style.setProperty('--current-color', this.theme || '#0071e3')
      body.style.setProperty('--current-color-strong', this.accentStrong)
      body.style.setProperty('--current-color-focus', this.accentFocus)
      body.style.setProperty('--current-color-ring', this.accentRing)
    },
    getStyle(key) {
      const css = this.sideTheme ? this.sideTheme + '-' + key : key
      return variables[css] ? variables[css] : variables[key]
    },
    async getSiteInfo() {
      const project = this.$route.params.project
      // 布局只在登录后挂载（登录跳转或刷新页面已有 token），带 token 请求一次以获取私密配置
      await this.$store.dispatch(getToken() ? 'settings/SiteInfoAuth' : 'settings/SiteInfo', project)
      const body = document.getElementsByTagName('body')[0]
      body.className = this.sideTheme
    },
    handleClickOutside() {
      this.$store.dispatch('app/closeSideBar', { withoutAnimation: false })
    }
  }
}
</script>

<style lang="scss" scoped>
  @import "~@/assets/styles/mixin.scss";
  @import "~@/assets/styles/variables.scss";

  .app-wrapper {
    @include clearfix;
    position: relative;
    height: 100%;
    width: 100%;

    &.mobile.openSidebar {
      position: fixed;
      top: 0;
    }
  }

  // Dark theme header frosted glass — distinct per theme
  .theme-dark .fixed-header {
    background: rgba(6, 11, 22, 0.72) !important;
    border-bottom-color: rgba(102, 146, 224, 0.15);
  }
  .theme-dark-blue .fixed-header {
    background: rgba(6, 11, 26, 0.72) !important;
    border-bottom-color: rgba(64, 120, 255, 0.16);
  }
  .theme-green .fixed-header {
    background: rgba(13, 27, 27, 0.72) !important;
    border-bottom-color: rgba(108, 233, 178, 0.08);
  }

  .drawer-bg {
    background: #000;
    opacity: 0.4;
    width: 100%;
    top: 0;
    height: 100%;
    position: absolute;
    z-index: 999;
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
  }

  .fixed-header {
    position: fixed;
    top: 0;
    right: 0;
    z-index: 9;
    width: calc(100% - #{$sidebar-width});
    transition: width 0.28s;
    backdrop-filter: saturate(180%) blur(20px);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
    background: rgba(251, 251, 253, 0.72);
    border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  }

  .hideSidebar .fixed-header {
    width: calc(100% - 72px);
  }

  .sidebarHide .fixed-header {
    width: 100%;
  }

  .mobile .fixed-header {
    width: 100%;
    transition: none;
  }

  // 刷新首帧 device 先为 desktop，mounted 后才切 mobile；此时 withoutAnimation 生效，
  // 需禁用 .fixed-header 的 width 过渡（scoped 样式后加载，在此保证优先级）。
  .withoutAnimation .fixed-header {
    transition: none;
  }
</style>

<style lang="scss">
// App-wrapper background per theme (non-scoped, body class is outside component)
.theme-light .app-wrapper { background-color: #f2f6fc; }
.theme-dark .app-wrapper { background-color: #050810; }
.theme-dark-blue .app-wrapper { background-color: #060b1a; }
.theme-blue .app-wrapper { background-color: #f5f5f7; }
.theme-green .app-wrapper { background-color: #0d1b1b; }
</style>

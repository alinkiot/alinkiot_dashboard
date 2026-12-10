<template>
  <div class="sidebar-logo-container" :class="{'collapse':collapse, 'is-light': sideTheme === 'theme-light'}" :style="{ backgroundColor: getStyle('menuBackground') }">
    <transition name="sidebarLogoFade">
      <router-link key="logo" class="sidebar-logo-link" to="#">
        <div class="brand-mark" :style="{ color: getStyle('logoTitleColor') }">
          <el-image v-if="site.logo" :src="site.logo" class="sidebar-logo" fit="cover">
            <!-- 配置的 logo 加载失败时显示默认 logo -->
            <img slot="error" :src="defLogo" class="sidebar-logo-fallback"/>
          </el-image>
          <el-image v-else :src="defLogo" class="sidebar-logo" fit="cover"/>
        </div>
        <div class="brand-text" :style="{ color: getStyle('logoTitleColor') }">
          <span class="brand-name" :style="{ 'font-size': titleSize + 'px' }">{{ siteName }}</span>
          <small class="brand-subtitle">{{ siteSubtitle }}</small>
        </div>
      </router-link>
    </transition>
  </div>
</template>

<script>
import logoImg from '@/assets/logo/logo.png'
import variables from '@/assets/styles/variables.scss'
import {mapState} from "vuex";


export default {
  name: 'SidebarLogo',
  components:{},
  props: {
    collapse: {
      type: Boolean,
      required: true
    }
  },
  computed: {
    ...mapState(["settings"]),
    site() {
      const site = this.$store.state.settings.siteInfo
      return site ? site : {}
    },
    // 主标题：新的 site_name（站点名称）优先；旧配置没有该字段时回退到写死的 AlinkIoT
    siteName() {
      const siteInfo = this.getSite().siteInfo;
      return (siteInfo && siteInfo.site_name) ? siteInfo.site_name : 'AlinkIoT'
    },
    // 副标题：新的 site_subtitle 优先；从项目访问（URL 带项目）且没配置副标题时用项目名称；
    // 再回退到旧配置里的 site_title（"智慧物联网平台"）
    siteSubtitle() {
      const siteInfo = this.getSite().siteInfo;
      if (siteInfo && siteInfo.site_subtitle) {
        return siteInfo.site_subtitle
      }
      const projectInfo = this.$store.state.settings.projectInfo;
      if (this.$store.state.settings.project && projectInfo && projectInfo.title) {
        return projectInfo.title
      }
      if (siteInfo && siteInfo.site_title) {
        return siteInfo.site_title
      }
      return process.env.VUE_APP_TITLE
    },
    title() {
      const siteInfo = this.getSite().siteInfo;
      if(siteInfo && siteInfo.site_title){
        return siteInfo.site_title
      }else{
        return process.env.VUE_APP_TITLE
      }
    },
    titleSize() {
      const site = this.getSite();
      return site.titleSize ? site.titleSize : 17;
    },
    variables() {
      return variables;
    },
    sideTheme() {
      return this.$store.state.settings.sideTheme
    }
  },
  data() {
    return {
      defLogo: logoImg
    }
  },
  created() {
    // 从项目访问时查出项目记录（含项目名称），供副标题兜底使用
    if (this.$store.state.settings.project) {
      this.$store.dispatch('settings/ResolveProject')
    }
  },
  methods:{
    getSite() {
      const site = this.$store.state.settings;
      return site ? site : {}
    },
    getStyle(key){
      let css = this.settings.sideTheme ? this.settings.sideTheme + '-' + key : key;
      return variables[css] ? variables[css] : variables[key];
    }
  }
}
</script>

<style lang="scss" scoped>
.sidebarLogoFade-enter-active {
  transition: opacity 1.5s;
}

.sidebarLogoFade-enter,
.sidebarLogoFade-leave-to {
  opacity: 0;
}

.sidebar-logo-container {
  position: relative;
  width: 100%;
  height: 80px;
  background: #2b2f3a;
  overflow: hidden;
  padding-left: 20px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);

  .sidebar-logo-link {
    // sidebar.scss 的 `#app .sidebar-container a { display: inline-block }` 权重 (1,2,1)
    // 高于 scoped 的 `.sidebar-logo-link[data-v]` (0,2,0)，会把 flex 覆盖成 inline-block，
    // 导致 logo 方块与文字上下堆叠。必须 !important 才能保证左右分栏。
    display: flex !important;
    align-items: center;
    gap: 12px;
    height: 100%;
    width: 100%;
    text-decoration: none;
  }

  // 参考页 .brand-mark：38px 方块 + 12px 圆角 + 1px 同色描边
  .brand-mark {
    width: 38px;
    height: 38px;
    flex-shrink: 0;
    display: grid;
    place-items: center;
    border: 1px solid currentColor;
    border-radius: 12px;
    overflow: hidden;

    // 明亮主题不描边（.is-light 在容器自身上，所以用 & 的父级写法）
    @at-root .sidebar-logo-container.is-light .brand-mark {
      border: none;
    }

    .sidebar-logo {
      display: block;
      width: 100%;
      height: 100%;
    }
    .sidebar-logo-fallback {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  .brand-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    overflow: hidden;
  }

  .brand-name {
    font-weight: 500;
    letter-spacing: -0.5px;
    line-height: 1.1;
    white-space: nowrap;
  }

  .brand-subtitle {
    font-size: 12px;
    font-weight: 500;
    letter-spacing: 1.3px;
    line-height: 1.3;
    opacity: 0.85;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &.collapse {
    // 收起宽 90px，方块 46px -> (90 - 46) / 2 = 22px，让 logo 方块水平居中
    padding-left: 22px;

    .brand-mark {
      width: 46px;
      height: 46px;
    }

    .brand-text {
      display: none;
    }
  }
}
</style>

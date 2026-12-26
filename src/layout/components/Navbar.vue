<template>
  <div class="navbar">
    <hamburger id="hamburger-container" :is-active="sidebar.opened" class="hamburger-container" @toggleClick="toggleSideBar" />

    <breadcrumb id="breadcrumb-container" class="breadcrumb-container" v-if="!topNav"/>
    <top-nav id="topmenu-container" class="topmenu-container" v-if="topNav"/>

    <div class="right-menu">
      <template v-if="device!=='mobile'">
        <search id="header-search" class="right-menu-item" />
        <el-tooltip content="文档地址" effect="dark" placement="bottom" v-if="site.site_help">
          <div class="right-menu-item hover-effect">
            <svg-icon icon-class="question" @click="gotoDoc(site.site_help)" />
          </div>
        </el-tooltip>
        <screenfull id="screenfull" class="right-menu-item hover-effect" />
      </template>
      <MsgBox id="header-msgbox" class="right-menu-item" />
      <el-dropdown content="主题切换" class="right-menu-item hover-effect" trigger="click">
        <div class="theme-trigger">
          <i class="el-icon-loading" style="color: goldenrod" v-if="changeThemeLoading"/>
          <i class="el-icon-sunny" v-else/>
        </div>
        <el-dropdown-menu slot="dropdown">
          <el-dropdown-item
            v-for="theme in site.layout_setting" :key="theme.id"
            @click.native="changeTheme(theme)">
            <div style="display: inline-block; width: 20px;">
              <el-button type="text" v-if="theme.id===currTheme">
                <i class="el-icon-view"/>
              </el-button>
            </div>
            <span>{{theme.name}}</span>
          </el-dropdown-item>
          <el-dropdown-item @click.native="changeTheme('default')">
            <div style="display: inline-block; width: 20px;">
              <i class="el-icon-refresh-left"></i>
            </div>
            恢复默认
          </el-dropdown-item>
        </el-dropdown-menu>
        <theme-picker style="visibility: hidden; width: 0px;" />
      </el-dropdown>
      <el-dropdown class="avatar-container right-menu-item hover-effect" trigger="click">
        <div class="avatar-wrapper">
          <el-image fit="cover" :src="avatar" class="user-avatar">
            <el-image slot="error" fit="cover" :src="defAvatar" class="user-avatar" />
          </el-image>
          <i class="el-icon-caret-bottom" />
        </div>
        <el-dropdown-menu slot="dropdown">
          <el-dropdown-item @click.native="goProfile">个人中心</el-dropdown-item>
          <el-dropdown-item v-if="$route.params.project" divided @click.native="exitProject">
            <span>退出项目</span>
          </el-dropdown-item>
          <el-dropdown-item :divided="!$route.params.project" @click.native="logout">
            <span>退出登录</span>
          </el-dropdown-item>
        </el-dropdown-menu>
      </el-dropdown>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import Breadcrumb from '@/components/Breadcrumb'
import TopNav from '@/components/TopNav'
import Hamburger from '@/components/Hamburger'
import Screenfull from '@/components/Screenfull'
import Search from '@/components/HeaderSearch'
import MsgBox from '@/components/HeaderMsgBox'
import ThemePicker from "@/components/ThemePicker/index.vue";

export default {
  components: {
    ThemePicker,
    Breadcrumb,
    TopNav,
    Hamburger,
    Screenfull,
    MsgBox,
    Search,
  },
  computed: {
    ...mapGetters([
      'sidebar',
      'avatar',
      'device'
    ]),
    site() {
      const site = this.$store.state.settings.siteInfo
      return site ? site : {}
    },
    currTheme() {
      return this.$store.state.settings.currentTheme;
    },
    setting: {
      get() {
        return this.$store.state.settings.showSettings
      },
      set(val) {
        this.$store.dispatch('settings/changeSetting', {
          key: 'showSettings',
          value: val
        })
      }
    },
    topNav: {
      get() {
        return this.$store.state.settings.topNav
      }
    }
  },
  data() {
    return {
      defAvatar : require("@/assets/images/profile.png"),
      changeThemeLoading: false
    }
  },
  created() {
  },
  methods: {
    changeTheme(theme) {
      this.changeThemeLoading = true;
      if(theme ==='default'){
        this.$modal.loading("正在清除设置缓存并刷新，请稍候...");
        this.$cache.local.remove("layout-theme-id");
        setTimeout("window.location.reload()", 1000)
      }else{
        this.$modal.loading("正在切换主题，请稍候...", "el-icon-sunny", "theme-switch-loading");
        for(let key in theme){
          const value = theme[key]
          if(key === 'topNav' && !value){
            this.$store.dispatch('app/toggleSideBarHide', false);
            this.$store.commit("SET_SIDEBAR_ROUTERS", this.$store.state.permission.defaultRoutes);
          }
        }
        const that = this;
        setTimeout(()=>{
          // 只 dispatch store，body class 由 App.vue 的 sideTheme watch 统一维护，
          // 不要在这里直接赋值 body.className，否则会绕过 App.vue 的动态样式注入逻辑
          that.$store.dispatch('settings/changeTheme', theme);
          that.changeThemeLoading = false
          that.$modal.closeLoading()
        }, 500)
      }
    },
    gotoDoc(url) {
      window.open(url)
    },
    toggleSideBar() {
      this.$store.dispatch('app/toggleSideBar')
    },
    goProfile() {
      // 前缀由 permission.js 全局守卫统一补全，这里只写干净路径。
      // 平台视角跳 /userCenter/profile，项目视角守卫自动补成 /p-xxx/userCenter/profile。
      this.$router.push({ path: "/userCenter/profile" });
    },
    exitProject() {
      // 与项目列表中的“退出”一致：保留登录状态，回到平台首页。
      if (!this.$route.params.project) return
      location.href = '/index'
    },
    // 仅用于 location.href 硬跳转（不走 vue-router 守卫，需手动拼前缀）
    getPath(path) {
      if(this.$route.params.project){
        return '/' + this.$route.params.project +  path
      }
      return path;
    },
    async logout() {
      this.$confirm('确定注销并退出系统吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }).then(() => {
        this.$store.dispatch('LogOut').then(() => {
          location.href = this.getPath('/login');
        })
      }).catch(() => {});
    }
  }
}
</script>

<style lang="scss" scoped>


::v-deep .el-dropdown{
  color: unset;
}

// Dark theme navbar adjustments
.theme-dark,
.theme-dark-blue,
.theme-blue,
.theme-green {
  .navbar {
    border-bottom-color: rgba(255, 255, 255, 0.06);
    .hamburger-container:hover {
      background: rgba(255, 255, 255, 0.06);
    }
    .right-menu-item {
      color: rgba(255, 255, 255, 0.55);
      &.hover-effect:hover {
        background: rgba(255, 255, 255, 0.06);
      }
    }
    .avatar-container .avatar-wrapper .el-icon-caret-bottom {
      color: rgba(255, 255, 255, 0.35);
    }
  }
}

// 科技蓝顶栏纯色背景
.theme-blue {
  .navbar {
    background: #0a2a5e;
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    box-shadow: none;

    // 汉堡菜单图标
    .hamburger-container {
      color: rgba(255, 255, 255, 0.85);
      &:hover {
        background: rgba(64, 158, 255, 0.18);
      }
    }

    // 右侧按钮组
    .right-menu {
      .right-menu-item {
        color: rgba(255, 255, 255, 0.85);
        transition: color 0.2s ease, background 0.2s ease;
        .svg-icon {
          fill: currentColor;
        }
        &.hover-effect:hover {
          color: #7fc4ff;
          background: rgba(64, 158, 255, 0.18);
        }
      }
      .avatar-container .avatar-wrapper .el-icon-caret-bottom {
        color: rgba(255, 255, 255, 0.6);
      }
    }
  }
}

// 顶栏用 flex 行布局：汉堡按钮和右侧菜单不收缩，面包屑占满中间剩余空间并在内部省略，
// 避免面包屑过长时把右侧菜单（搜索/消息/主题/头像）挤到下一行被 overflow:hidden 裁掉。
.navbar {
  display: flex;
  align-items: center;
  height: 64px;
  overflow: hidden;
  position: relative;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);

  .hamburger-container {
    // 只有按钮本身高度参与 hover，而不是整条顶栏
    height: 40px;
    line-height: 40px;
    margin: 12px 4px 12px 8px;
    border-radius: 8px;
    flex-shrink: 0;
    cursor: pointer;
    transition: background .2s ease;
    -webkit-tap-highlight-color:transparent;

    &:hover {
      background: rgba(0, 0, 0, .03)
    }
  }

  .breadcrumb-container {
    flex: 1 1 0;
    min-width: 0;
    overflow: hidden;
  }

  .topmenu-container {
    position: absolute;
    left: 50px;
  }

  .errLog-container {
    display: inline-block;
    vertical-align: top;
  }

  .right-menu {
    flex-shrink: 0;
    margin-left: auto;
    height: 100%;
    display: flex;
    align-items: center;

    &:focus {
      outline: none;
    }

    .right-menu-item {
      display: flex;
      align-items: center;
      padding: 0 12px;
      // 与汉堡按钮一致：hover 背景只覆盖按钮本身，不占满整条顶栏高度
      height: 40px;
      border-radius: 8px;
      font-size: 17px;
      line-height: 1;
      color: #6e6e73;

      // 各图标组件自带的 vertical-align 是给旧 line-height 布局的补偿，
      // flex 居中后会把图标推离水平线，统一归零。
      ::v-deep .svg-icon,
      ::v-deep i[class^="el-icon-"] {
        vertical-align: middle;
      }

      // 主题按钮：el-icon 是字体图标，20px 字号视觉上比 20px 的 SVG 图标显小，
      // 放大到 24px 与其余图标观感一致；flex 居中保证放大后不偏离水平线。
      .theme-trigger {
        display: flex;
        align-items: center;
        font-size: 24px;
        line-height: 1;
      }

      &.hover-effect {
        cursor: pointer;
        transition: background .2s ease;

        &:hover {
          background: rgba(0, 0, 0, .03)
        }
      }
    }

    .avatar-container {
      margin-right: 24px;

      .avatar-wrapper {
        position: relative;
        display: flex;
        align-items: center;

        .user-avatar {
          display: block;
          cursor: pointer;
          width: 28px;
          height: 28px;
          border-radius: 50%;
        }

        .el-icon-caret-bottom {
          cursor: pointer;
          margin-left: 4px;
          font-size: 12px;
          color: #86868b;
        }
      }
    }
  }
}
</style>

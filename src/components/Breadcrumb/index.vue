<template>
  <el-breadcrumb class="app-breadcrumb" separator="/">
    <transition-group name="breadcrumb">
      <el-breadcrumb-item v-for="(item,index) in levelList" :key="item.path">
        <span v-if="item.redirect === 'noRedirect' || index == levelList.length - 1" class="no-redirect">{{ item.meta.title }}</span>
        <a class="redirect" v-else @click.prevent="handleLink(item)">{{ item.meta.title }}</a>
      </el-breadcrumb-item>
    </transition-group>
  </el-breadcrumb>
</template>

<script>
export default {
  data() {
    return {
      levelList: null
    }
  },
  watch: {
    $route(route) {
      // if you go to the redirect page, do not update the breadcrumbs
      if (route.path.startsWith('/redirect/')) {
        return
      }
      this.getBreadcrumb()
    }
  },
  created() {
    this.getBreadcrumb()
  },
  methods: {
    getBreadcrumb() {
      // only show routes with meta.title
      let matched = this.$route.matched.filter(item => item.meta && item.meta.title)
      const first = matched[0]

      if (!this.isDashboard(first)) {
        // 项目内路由带 :project 前缀，首页链接也要带上，否则跳到无前缀的 /index 会 404
        const project = this.$route.params.project
        const indexPath = project ? '/' + project + '/index' : '/index'
        matched = [{ path: indexPath, meta: { title: '首页' }}].concat(matched)
      }

      this.levelList = matched.filter(item => item.meta && item.meta.title && item.meta.breadcrumb !== false)
    },
    isDashboard(route) {
      const name = route && route.name
      if (!name) {
        return false
      }
      return name.trim() === 'Index'
    },
    handleLink(item) {
      const { redirect, path } = item
      if (redirect) {
        this.$router.push(redirect)
        return
      }
      this.$router.push(path)
    }
  }
}
</script>

<style lang="scss" scoped>
.app-breadcrumb.el-breadcrumb {
  display: block;
  font-size: 13px;
  line-height: 64px;
  margin-left: 8px;
  letter-spacing: 0;
  white-space: nowrap;

  // 层级单行排列；过长时前面的层级各自省略，最后一级保持完整可见
  > span {
    display: flex;
    flex-wrap: nowrap;
    min-width: 0;
  }
  ::v-deep .el-breadcrumb__item {
    display: flex;
    float: none;
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    // 前面的层级至少保留约两个字 + 省略号，不会被压成只剩分隔符
    &:not(:last-child) {
      min-width: 4.5em;
    }
    &:last-child {
      flex-shrink: 0;
      max-width: 100%;
    }
  }
  ::v-deep .el-breadcrumb__inner {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  ::v-deep .el-breadcrumb__separator {
    flex-shrink: 0;
  }

  .redirect {
    color: #86868b;
    &:hover {
      color: #0071e3;
    }
  }
  .no-redirect {
    color: #1d1d1f;
    font-weight: 500;
    cursor: text;
  }
}

// 窄屏（顶栏只剩约 160px）放不下多级，只保留当前页，保证它完整可见
@media (max-width: 768px) {
  .app-breadcrumb.el-breadcrumb ::v-deep .el-breadcrumb__item:not(:last-child) {
    display: none;
  }
}

// Dark theme breadcrumb
.theme-dark,
.theme-dark-blue,
.theme-blue,
.theme-green {
  .app-breadcrumb.el-breadcrumb {
    .redirect {
      color: rgba(255, 255, 255, 0.35);
      &:hover {
        color: var(--current-color, #3b82f6);
      }
    }
    .no-redirect {
      color: #f5f5f7;
    }
  }
}
</style>

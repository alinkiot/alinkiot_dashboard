<template>
  <section class="app-main">
    <transition name="fade-transform" mode="out-in">
      <keep-alive :include="cachedViews">
        <router-view :key="$route.path" />
      </keep-alive>
    </transition>
  </section>
</template>

<script>
export default {
  name: 'AppMain',
  computed: {
    cachedViews() {
      return this.$store.state.tagsView.cachedViews
    }
  },
  mounted() {
    // 记录浏览器滚动条宽度，供弹窗打开时给固定顶栏补偿用
    const probe = document.createElement('div')
    probe.style.cssText = 'position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll'
    document.body.appendChild(probe)
    const width = probe.offsetWidth - probe.clientWidth
    document.body.removeChild(probe)
    document.documentElement.style.setProperty('--scrollbar-width', width + 'px')
  }
}
</script>

<style lang="scss" scoped>

.app-main {
  /* 52= navbar  52  */
  min-height: calc(100vh - 80px);
  width: 100%;
  position: relative;
  overflow: hidden;
}

/* 大屏仪表盘内嵌在 app-main 时，填满去掉顶栏后的可视高度，
   让其内部固定布局（flex）正常收缩、不塌陷也不溢出。
   独立的 /screen 路由不在 app-main 内，仍使用自身的 100vh。 */
.app-main ::v-deep .dashboard-screen {
  height: calc(100vh - 80px);
  width: 100%;
  margin: 0;
  border-radius: 0;
  overflow: hidden;
}

.fixed-header+.app-main {
  padding-top: 80px;
}

.hasTagsView {
  .app-main {
    /* 118 = navbar + tags-view = 80 + 38 */
    min-height: calc(100vh - 118px);
  }

  .app-main ::v-deep .dashboard-screen {
    height: calc(100vh - 118px);
    width: 100%;
    margin: 0;
    border-radius: 0;
    overflow: hidden;
  }

  .fixed-header+.app-main {
    padding-top: 118px;
  }
}

::v-deep .el-drawer__header {
  font-weight: 500;
}

</style>

<style lang="scss">
// 弹窗打开时 Element 会隐藏 body 滚动条，并只在页面原本有滚动条时给 body 加 padding-right。
// 固定顶栏按视口宽度计算，滚动条消失会让它变宽、内容右移，所以同样只在
// body 带 padding-right 时补偿，且补偿量等于真实的滚动条宽度。
// 页面本来没有滚动条（如仪表盘）时不补偿，顶栏不会跳动。
.el-popup-parent--hidden[style*="padding-right"] {
  .fixed-header {
    padding-right: var(--scrollbar-width, 15px);
  }
}
</style>

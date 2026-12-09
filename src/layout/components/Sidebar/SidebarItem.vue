<template>
  <div v-if="!item.hidden && (item.component || item.children)" :style="wrapperStyle">
    <!-- 展开式：父级为纯文字小标题（不可点击），所有子项平铺展示 -->
    <template v-if="isExpand && visibleChildren.length">
      <div class="nav-group">
        <div v-if="item.meta && item.meta.title" class="nav-group-title">{{ item.meta.title }}</div>
        <div class="nav-group-items">
          <sidebar-item
            v-for="child in visibleChildren"
            :key="child.path"
            :item="child"
            :base-path="resolvePath(child.path)"
          />
        </div>
      </div>
    </template>

    <template v-else-if="hasOneShowingChild(item.children,item) && (!onlyOneChild.children||onlyOneChild.noShowingChildren)&&(!item.alwaysShow || onlyOneChild.noShowingChildren)">
      <app-link v-if="onlyOneChild.meta" :to="resolvePath(onlyOneChild.path, onlyOneChild.query)">
        <el-menu-item :index="resolvePath(onlyOneChild.path)" :class="{'submenu-title-noDropdown':!isNest}">
          <item :icon="onlyOneChild.meta.icon||(item.meta&&item.meta.icon)" :title="onlyOneChild.meta.title" />
        </el-menu-item>
      </app-link>
    </template>

    <!-- 折叠式：默认的 el-submenu，点击展开 -->
    <el-submenu v-else ref="subMenu" :index="resolvePath(item.path)" popper-append-to-body>
      <template slot="title">
        <item  v-if="item.meta" :icon="item.meta && item.meta.icon" :title="item.meta.title" />
      </template>
      <sidebar-item
        v-for="child in item.children"
        :key="child.path"
        :is-nest="true"
        :item="child"
        :base-path="resolvePath(child.path)"
        class="nest-menu"
      />
    </el-submenu>
  </div>
</template>

<script>
import path from 'path'
import { isExternal } from '@/utils/validate'
import Item from './Item'
import AppLink from './Link'
import FixiOSBug from './FixiOSBug'
import variables from "@/assets/styles/variables.scss";
import {mapState} from "vuex";

export default {
  name: 'SidebarItem',
  components: { Item, AppLink },
  mixins: [FixiOSBug],
  props: {
    // route object
    item: {
      type: Object,
      required: true
    },
    isNest: {
      type: Boolean,
      default: false
    },
    basePath: {
      type: String,
      default: ''
    }
  },
  computed: {
    ...mapState(["settings"]),
    titleSize() {
      const site = this.settings;
      const size = site.titleSize ? site.titleSize - 3 : 14;
      return size + 'px';
    },
    // 菜单样式来自站点信息配置：expand=展开式（父级纯标题、子项平铺），否则折叠式
    menuStyle() {
      const siteInfo = this.$store.state.settings.siteInfo;
      return (siteInfo && siteInfo.menuStyle) || 'collapse';
    },
    isExpand() {
      return this.menuStyle === 'expand';
    },
    // 展开式下需要平铺的可见子项：排除隐藏项和无组件的权限节点
    visibleChildren() {
      return (this.item.children || []).filter(child => !child.hidden && child.component);
    },
    // 展开式下不套用 subMenuHover 背景，让分组标题与子项保持参考页的平铺观感
    wrapperStyle() {
      if (this.isExpand) {
        return {};
      }
      return { backgroundColor: this.getStyle('subMenuHover') };
    }
  },
  data() {
    this.onlyOneChild = null
    return {}
  },
  methods: {
    getStyle(key){
      let css = this.settings.sideTheme ? this.settings.sideTheme + '-' + key : key;
      return variables[css] ? variables[css] : variables[key];
    },
    hasOneShowingChild(children = [], parent) {
      if (!children) {
        children = [];
      }
      const showingChildren = children.filter(item => {
        if (item.hidden) {
          return false
        }
        // 按钮权限节点不应出现在导航栏：没有页面组件（目录有Layout，菜单有具体路径）
        if (!item.component) {
          return false
        }
        // Temp set(will be used if only has one showing child)
        this.onlyOneChild = item
        return true
      })

      // When there is only one child router, the child router is displayed by default
      if (showingChildren.length === 1) {
        return true
      }

      // Show parent if there are no child router to display
      if (showingChildren.length === 0) {
        this.onlyOneChild = { ... parent, path: '', noShowingChildren: true }
        return true
      }

      return false
    },
    resolvePath(routePath, routeQuery) {
      if (isExternal(routePath)) {
        return routePath
      }
      if (isExternal(this.basePath)) {
        return this.basePath
      }
      if (routeQuery) {
        let query = JSON.parse(routeQuery);
        return { path: path.resolve(this.basePath, routePath), query: query }
      }
      return path.resolve(this.basePath, routePath)
    }
  }
}
</script>

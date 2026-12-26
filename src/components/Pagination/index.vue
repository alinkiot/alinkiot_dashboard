<template>
  <div :class="{'hidden':hidden}" class="pagination-container">
    <el-pagination
      :background="background"
      :current-page.sync="currentPage"
      :page-size.sync="pageSize"
      :layout="innerLayout"
      :page-sizes="pageSizes"
      :pager-count="innerPagerCount"
      :total="total"
      v-bind="$attrs"
      @size-change="handleSizeChange"
      @current-change="handleCurrentChange"
    />
  </div>
</template>

<script>
import { scrollTo } from '@/utils/scroll-to'

export default {
  name: 'Pagination',
  props: {
    total: {
      required: true,
      type: Number
    },
    page: {
      type: Number,
      default: 1
    },
    limit: {
      type: Number,
      default: 20
    },
    pageSizes: {
      type: Array,
      default() {
        return [10, 20, 30, 50]
      }
    },
    // 移动端页码按钮的数量端默认值5
    pagerCount: {
      type: Number,
      default: document.body.clientWidth < 992 ? 5 : 7
    },
    layout: {
      type: String,
      default: 'total, sizes, prev, pager, next, jumper'
    },
    background: {
      type: Boolean,
      default: true
    },
    autoScroll: {
      type: Boolean,
      default: false
    },
    hidden: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      isSmall: false
    };
  },
  computed: {
    // 小屏去掉 sizes / jumper，避免超出屏幕宽度
    innerLayout() {
      if (!this.isSmall) return this.layout
      return this.layout.split(',').map(s => s.trim())
        .filter(s => s && s !== 'sizes' && s !== 'jumper').join(', ')
    },
    innerPagerCount() {
      return this.isSmall ? Math.min(this.pagerCount, 5) : this.pagerCount
    },
    currentPage: {
      get() {
        return this.page
      },
      set(val) {
        this.$emit('update:page', val)
      }
    },
    pageSize: {
      get() {
        return this.limit
      },
      set(val) {
        this.$emit('update:limit', val)
      }
    }
  },
  created() {
    if (typeof window !== 'undefined' && window.matchMedia) {
      this.mql = window.matchMedia('(max-width: 768px)')
      this.isSmall = this.mql.matches
      this.onMediaChange = e => { this.isSmall = e.matches }
      if (this.mql.addEventListener) this.mql.addEventListener('change', this.onMediaChange)
      else this.mql.addListener(this.onMediaChange)
    }
  },
  beforeDestroy() {
    if (!this.mql) return
    if (this.mql.removeEventListener) this.mql.removeEventListener('change', this.onMediaChange)
    else this.mql.removeListener(this.onMediaChange)
  },
  methods: {
    handleSizeChange(val) {
      if (this.currentPage * val > this.total) {
        this.currentPage = 1
      }
      this.$emit('pagination', { page: this.currentPage, limit: val })
      if (this.autoScroll) {
        scrollTo(0, 800)
      }
    },
    handleCurrentChange(val) {
      this.$emit('pagination', { page: val, limit: this.pageSize })
      if (this.autoScroll) {
        scrollTo(0, 800)
      }
    }
  }
}
</script>

<style scoped>
.pagination-container {
  padding: 32px 16px;
}
.pagination-container.hidden {
  display: none;
}
</style>

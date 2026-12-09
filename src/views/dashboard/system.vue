<template>
  <div class="node-dashboard" v-loading="loading">
    <div class="dashboard-header">
      <div class="header-left">
        <span class="page-title">集群监控</span>
        <span class="update-time">{{ lastUpdate }}</span>
      </div>
      <div class="header-right">
        <el-select v-model="name" size="mini" placeholder="选择节点" @change="changeNode" style="width: 200px;">
          <el-option v-for="item in brokers" :key="item.node" :label="item.node" :value="item.node" />
        </el-select>
        <el-button size="mini" icon="el-icon-refresh" :loading="refreshing" @click="refreshAll">刷新</el-button>
        <el-select v-model="refreshInterval" size="mini" placeholder="自动刷新" style="width: 110px;" @change="changeInterval">
          <el-option label="关闭自动" :value="0" />
          <el-option label="5秒自动" :value="5" />
          <el-option label="10秒自动" :value="10" />
          <el-option label="30秒自动" :value="30" />
        </el-select>
      </div>
    </div>

    <div class="stats-row">
      <div class="stat-card" v-for="item in statCards" :key="item.key">
        <div class="stat-info">
          <span class="stat-label">{{ item.label }}</span>
          <span class="stat-value">{{ item.value }}</span>
        </div>
      </div>
    </div>

    <div class="grid-row two-col">
      <div class="panel node-info-panel">
        <div class="panel-header">
          <span class="panel-title">当前节点</span>
          <el-tag size="mini" :type="broker.node_status === 'Running' ? 'success' : 'danger'" effect="light">
            {{ broker.node_status === 'Running' ? '运行中' : '离线' }}
          </el-tag>
        </div>
        <div class="info-row">
          <div class="info-item" v-for="field in nodeFields" :key="field.key">
            <span class="info-label">{{ field.label }}</span>
            <span class="info-value" :class="{ highlight: field.key === 'node' }" :title="fieldValue(field.key)">{{ fieldValue(field.key) }}</span>
          </div>
        </div>
      </div>
      <div class="panel topo-panel">
        <div class="panel-header">
          <span class="panel-title">集群拓扑</span>
          <el-tag size="mini" :type="allOnline ? 'success' : 'warning'" effect="light">
            {{ allOnline ? '集群健康' : '部分异常' }}
          </el-tag>
        </div>
        <div class="topology">
          <!-- 连接线层：中心到各节点 -->
          <svg class="topo-lines" width="300" height="240" viewBox="-150 -120 300 240">
            <line
              v-for="(node, index) in nodes"
              :key="'line-' + node.node"
              x1="0"
              y1="0"
              :x2="getLineEnd(index).x"
              :y2="getLineEnd(index).y"
              :class="['topo-line', { offline: node.node_status !== 'Running' }]"
            />
          </svg>
          <div class="topo-center">
            <div class="center-ring"></div>
            <div class="center-icon"><i class="el-icon-s-platform"></i></div>
            <span class="center-label">Cluster</span>
          </div>
          <div
            class="topo-node"
            v-for="(node, index) in nodes"
            :key="node.node"
            :style="getNodePosition(index)"
            :class="{ offline: node.node_status !== 'Running' }"
          >
            <div class="node-icon">
              <svg viewBox="0 0 24 24" class="server-svg" width="22" height="22">
                <rect x="3" y="3" width="18" height="7" rx="1.5" />
                <rect x="3" y="14" width="18" height="7" rx="1.5" />
                <circle class="led" cx="7" cy="6.5" r="1" />
                <line x1="10" y1="6.5" x2="18" y2="6.5" />
                <circle class="led" cx="7" cy="17.5" r="1" />
                <line x1="10" y1="17.5" x2="18" y2="17.5" />
              </svg>
              <div class="node-pulse" v-if="node.node_status === 'Running'"></div>
            </div>
            <div class="node-detail">
              <span class="node-name">{{ node.node }}</span>
              <span class="node-sub">{{ formatMemory(node.memory_used) }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="grid-row two-col chart-row">
      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">CPU 负载趋势</span>
        </div>
        <div class="chart-container" ref="cpuChart"></div>
      </div>
      <div class="panel">
        <div class="panel-header">
          <span class="panel-title">内存使用趋势</span>
        </div>
        <div class="chart-container" ref="memChart"></div>
      </div>
    </div>

    <div class="panel">
      <el-tabs v-model="activeTab">
        <el-tab-pane label="节点信息" name="nodes">
          <el-table :data="nodes" size="small">
            <el-table-column label="节点" min-width="180">
              <template slot-scope="{ row }">
                <div class="node-cell">
                  <span class="dot" :class="row.node_status === 'Running' ? 'on' : 'off'"></span>
                  {{ row.node }}
                </div>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="80" align="center">
              <template slot-scope="{ row }">
                <el-tag size="mini" :type="row.node_status === 'Running' ? 'success' : 'danger'" effect="light">
                  {{ row.node_status === 'Running' ? '在线' : '离线' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="进程 (used/avail)" width="140" align="center">
              <template slot-scope="{ row }">{{ row.process_used }} / {{ row.process_available }}</template>
            </el-table-column>
            <el-table-column label="CPU (1/5/15)" width="140" align="center">
              <template slot-scope="{ row }">{{ row.load1 }} / {{ row.load5 }} / {{ row.load15 }}</template>
            </el-table-column>
            <el-table-column label="内存" width="180" align="center">
              <template slot-scope="{ row }">
                <div class="mem-bar">
                  <el-progress :percentage="getMemPercent(row)" :stroke-width="5" :show-text="false" :color="getProgressColor(getMemPercent(row))" />
                  <span class="mem-text">{{ formatMemory(row.memory_used) }} / {{ formatMemory(row.memory_total) }}</span>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="句柄" prop="max_fds" width="80" align="center" />
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="状态统计" name="stats">
          <el-table :data="stats" size="small">
            <el-table-column label="节点" min-width="180">
              <template slot-scope="{ row }">
                <div class="node-cell"><span class="dot on"></span>{{ row.node }}</div>
              </template>
            </el-table-column>
            <el-table-column label="连接数" width="120" align="center">
              <template slot-scope="{ row }">
                <span class="val">{{ row['connections.count'] }}</span><span class="max"> / {{ row['connections.max'] }}</span>
              </template>
            </el-table-column>
            <el-table-column label="主题" width="120" align="center">
              <template slot-scope="{ row }">
                <span class="val">{{ row['topics.count'] }}</span><span class="max"> / {{ row['topics.max'] }}</span>
              </template>
            </el-table-column>
            <el-table-column label="会话" width="120" align="center">
              <template slot-scope="{ row }">
                <span class="val">{{ row['sessions.count'] }}</span><span class="max"> / {{ row['sessions.max'] }}</span>
              </template>
            </el-table-column>
            <el-table-column label="订阅" width="120" align="center">
              <template slot-scope="{ row }">
                <span class="val">{{ row['suboptions.count'] }}</span><span class="max"> / {{ row['suboptions.max'] }}</span>
              </template>
            </el-table-column>
            <el-table-column label="保留消息" width="120" align="center">
              <template slot-scope="{ row }">
                <span class="val">{{ row['retained.count'] }}</span><span class="max"> / {{ row['retained.max'] }}</span>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="监听端口" name="listeners">
          <el-table :data="listens" size="small">
            <el-table-column label="端口" prop="listen_on" min-width="160">
              <template slot-scope="{ row }"><code class="port">{{ row.listen_on }}</code></template>
            </el-table-column>
            <el-table-column label="协议" width="120" align="center">
              <template slot-scope="{ row }">
                <el-tag size="mini" effect="plain">{{ row.protocol }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="连接数" width="100" align="center" prop="current_conns" />
            <el-table-column label="最大连接" width="100" align="center" prop="max_conns" />
            <el-table-column label="使用率" width="180" align="center">
              <template slot-scope="{ row }">
                <el-progress
                  v-if="row.max_conns > 0"
                  :percentage="Math.min(100, Math.round(row.current_conns / row.max_conns * 100))"
                  :stroke-width="5"
                  :color="getProgressColor(Math.round(row.current_conns / row.max_conns * 100))"
                />
                <span v-else class="max">-</span>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </div>
  </div>
</template>

<script>
import { get_nodes, get_brokers, get_stats, get_listen } from "@/api/iot/metrics"
import * as echarts from 'echarts'

export default {
  name: "SystemDashboard",
  data() {
    return {
      loading: false,
      refreshing: false,
      refreshInterval: 30,
      refreshTimer: null,
      lastUpdate: '',
      broker: {},
      brokers: [],
      name: undefined,
      nodes: [],
      stats: [],
      listens: [],
      activeTab: 'nodes',
      cpuChart: null,
      memChart: null,
      historyData: { time: [], cpu: {}, mem: {} },
      nodeFields: [
        { key: 'node', label: '名称' },
        { key: 'version', label: '版本' },
        { key: 'otp_release', label: 'OTP' },
        { key: 'uptime', label: '运行时间' },
        { key: 'datetime', label: '系统时间' }
      ]
    }
  },
  computed: {
    sideTheme() {
      return this.$store.state.settings.sideTheme
    },
    allOnline() {
      return this.nodes.length > 0 && this.nodes.every(n => n.node_status === 'Running')
    },
    statCards() {
      const totalConn = this.stats.reduce((sum, s) => sum + (s['connections.count'] || 0), 0)
      const totalTopics = this.stats.reduce((sum, s) => sum + (s['topics.count'] || 0), 0)
      const totalSessions = this.stats.reduce((sum, s) => sum + (s['sessions.count'] || 0), 0)
      const totalSubs = this.stats.reduce((sum, s) => sum + (s['suboptions.count'] || 0), 0)
      const onlineCount = this.nodes.filter(n => n.node_status === 'Running').length

      return [
        { key: 'nodes', label: '节点', value: this.nodes.length },
        { key: 'online', label: '在线', value: onlineCount + '/' + this.nodes.length },
        { key: 'connections', label: '连接', value: this.formatNum(totalConn) },
        { key: 'topics', label: '主题', value: this.formatNum(totalTopics) },
        { key: 'sessions', label: '会话', value: this.formatNum(totalSessions) },
        { key: 'subscriptions', label: '订阅', value: this.formatNum(totalSubs) }
      ]
    }
  },
  created() {
    this.loadAll()
    this.startAutoRefresh()
  },
  mounted() {
    this.$nextTick(() => {
      this.initCharts()
      setTimeout(() => { this.renderCharts() }, 300)
    })
  },
  beforeDestroy() {
    this.clearTimer()
    if (this.cpuChart) this.cpuChart.dispose()
    if (this.memChart) this.memChart.dispose()
    window.removeEventListener('resize', this.handleResize)
  },
  watch: {
    // 主题切换时，图表重新按新主题配色渲染
    sideTheme() {
      this.$nextTick(() => {
        // 等待 CSS 变量在 DOM 上应用后再读取
        setTimeout(() => { this.renderCharts() }, 60)
      })
    }
  },
  methods: {
    // 节点信息展示值。otp_release 来自后端写入的 BUILT_ON，新版后端为 "24.3.4.17 (ERTS 12.3.2.17)"；
    // 旧版后端写的是两行 "OTP Version: <ERTS 版本>\nOS Type: ..."，只能按 ERTS 主版本换算出 OTP 主版本
    fieldValue(key) {
      const value = this.broker[key]
      if (value === undefined || value === null || value === '') return '-'
      if (key === 'otp_release') {
        const text = String(value)
        const legacy = text.match(/OTP Version:\s*(\d+)([^\s]*)/)
        if (legacy) {
          // ERTS 10 → OTP 22，11 → 23，12 → 24，13 → 25，14 → 26，15 → 27
          const erts = legacy[1] + legacy[2]
          const major = Number(legacy[1]) >= 10 ? Number(legacy[1]) + 12 : ''
          return major ? major + ' (ERTS ' + erts + ')' : 'ERTS ' + erts
        }
        return text.replace(/\s+/g, ' ').trim()
      }
      return value
    },
    loadAll() {
      this.loading = true
      return Promise.all([this.getNodeList(), this.getBrokers(), this.getStats()]).finally(() => {
        this.loading = false
        this.lastUpdate = this.formatTime(new Date())
        // 刷新后重新同步当前选中节点的信息（系统时间/运行时间等随之更新）
        if (this.name) this.changeNode()
        this.recordHistory()
        this.renderCharts()
      })
    },
    refreshAll() {
      this.refreshing = true
      this.loadAll().finally(() => { this.refreshing = false })
    },
    changeInterval() {
      this.startAutoRefresh()
    },
    startAutoRefresh() {
      this.clearTimer()
      if (this.refreshInterval > 0) {
        this.refreshTimer = setInterval(() => { this.loadAll() }, this.refreshInterval * 1000)
      }
    },
    clearTimer() {
      if (this.refreshTimer) { clearInterval(this.refreshTimer); this.refreshTimer = null }
    },
    getNodeList() {
      return get_nodes().then(res => { this.nodes = res.data || [] }).catch(() => {})
    },
    getBrokers() {
      return get_brokers().then(res => {
        this.brokers = res.data || []
        if (this.brokers.length > 0 && !this.name) { this.name = this.brokers[0].node; this.changeNode() }
      }).catch(() => {})
    },
    getStats() {
      return get_stats().then(res => { this.stats = res.data || [] }).catch(() => {})
    },
    getListens() {
      return get_listen({ node: this.name }).then(res => { this.listens = res.data || [] }).catch(() => {})
    },
    changeNode() {
      const b = this.brokers.find(item => item.node === this.name)
      if (b) this.broker = { ...b }
      const n = this.nodes.find(item => item.node === this.name)
      if (n) this.broker = { ...this.broker, otp_release: n.otp_release }
      this.getListens()
    },
    getNodePosition(index) {
      const total = this.nodes.length
      const angle = (360 / total) * index - 90
      const r = 90
      return { transform: `translate(${Math.cos(angle * Math.PI / 180) * r}px, ${Math.sin(angle * Math.PI / 180) * r}px)` }
    },
    getLineEnd(index) {
      const total = this.nodes.length
      const angle = (360 / total) * index - 90
      const r = 90
      return {
        x: +(Math.cos(angle * Math.PI / 180) * r).toFixed(2),
        y: +(Math.sin(angle * Math.PI / 180) * r).toFixed(2)
      }
    },
    getMemPercent(row) {
      if (!row.memory_total) return 0
      return Math.round((row.memory_used / row.memory_total) * 100)
    },
    getProgressColor(p) {
      if (p > 80) return '#ff3b30'
      if (p > 60) return '#ff9f0a'
      return '#34c759'
    },
    formatMemory(bytes) {
      if (!bytes) return '0'
      const mb = bytes / 1024 / 1024
      return mb >= 1024 ? (mb / 1024).toFixed(1) + 'G' : mb.toFixed(0) + 'M'
    },
    formatNum(num) {
      if (!num) return '0'
      if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M'
      if (num >= 1000) return (num / 1000).toFixed(1) + 'K'
      return num.toString()
    },
    formatTime(d) {
      const p = n => String(n).padStart(2, '0')
      return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
    },
    initCharts() {
      const opts = { renderer: 'canvas' }
      if (this.$refs.cpuChart) this.cpuChart = echarts.init(this.$refs.cpuChart, null, opts)
      if (this.$refs.memChart) this.memChart = echarts.init(this.$refs.memChart, null, opts)
      if (this.cpuChart) this.cpuChart.setOption({ backgroundColor: 'transparent' })
      if (this.memChart) this.memChart.setOption({ backgroundColor: 'transparent' })
      window.addEventListener('resize', this.handleResize)
    },
    handleResize() {
      if (this.cpuChart) this.cpuChart.resize()
      if (this.memChart) this.memChart.resize()
    },
    recordHistory() {
      if (!this.nodes.length) return
      const now = this.formatTime(new Date())
      const maxPoints = 20

      this.historyData.time.push(now)
      if (this.historyData.time.length > maxPoints) this.historyData.time.shift()

      this.nodes.forEach(node => {
        if (!this.historyData.cpu[node.node]) this.historyData.cpu[node.node] = []
        if (!this.historyData.mem[node.node]) this.historyData.mem[node.node] = []

        this.historyData.cpu[node.node].push(parseFloat(node.load1) || 0)
        this.historyData.mem[node.node].push(this.getMemPercent(node))

        if (this.historyData.cpu[node.node].length > maxPoints) this.historyData.cpu[node.node].shift()
        if (this.historyData.mem[node.node].length > maxPoints) this.historyData.mem[node.node].shift()
      })
    },
    renderCharts() {
      if (!this.cpuChart || !this.memChart) {
        this.$nextTick(() => {
          this.initCharts()
          this.renderCharts()
        })
        return
      }

      // 从当前主题的 CSS 变量读取配色，跟随主题切换
      const theme = this.readThemeColors()
      const axisColor = theme.axis
      const labelColor = theme.label
      const splitColor = theme.split
      const legendColor = theme.legend

      // 以主题强调色为主，叠加几个和谐色相，适配多节点
      const colors = theme.series
      const timeData = this.historyData.time

      const makeSeries = (dataMap) => this.nodes.map((node, i) => {
        const c = colors[i % colors.length]
        return {
          name: node.node,
          type: 'line',
          smooth: true,
          symbol: 'none',
          lineStyle: {
            width: 2.5,
          },
          itemStyle: { color: c },
          areaStyle: {
            opacity: 1,
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: this.colorAlpha(c, theme.isDark ? 0.2 : 0.12) },
              { offset: 1, color: this.colorAlpha(c, 0) }
            ])
          },
          data: dataMap[node.node] || []
        }
      })

      const cpuSeries = makeSeries(this.historyData.cpu)
      const memSeries = makeSeries(this.historyData.mem)

      const baseOption = {
        backgroundColor: 'transparent',
        color: colors,
        tooltip: {
          trigger: 'axis',
          backgroundColor: theme.tooltipBg,
          borderColor: theme.tooltipBorder,
          borderWidth: 1,
          padding: [8, 12],
          textStyle: { color: theme.tooltipText, fontSize: 12 },
          extraCssText: 'border-radius: 8px; box-shadow: 0 4px 16px rgba(0,0,0,0.16);'
        },
        legend: { show: true, bottom: 0, textStyle: { fontSize: 11, color: legendColor }, itemWidth: 12, itemHeight: 8 },
        grid: { top: 12, right: 16, bottom: 50, left: 40 },
        xAxis: { type: 'category', boundaryGap: false, data: timeData, axisLabel: { fontSize: 10, color: labelColor }, axisLine: { lineStyle: { color: axisColor } }, axisTick: { show: false } },
        yAxis: { type: 'value', axisLabel: { fontSize: 10, color: labelColor }, splitLine: { lineStyle: { color: splitColor } }, axisLine: { show: false } }
      }

      this.cpuChart.setOption({ ...baseOption, series: cpuSeries }, true)
      this.memChart.setOption({ ...baseOption, yAxis: { ...baseOption.yAxis, max: 100, axisLabel: { fontSize: 10, color: labelColor, formatter: '{value}%' } }, series: memSeries }, true)
    },
    // 读取当前主题 CSS 变量，推导图表配色
    readThemeColors() {
      const el = this.$el && this.$el.classList ? this.$el : document.querySelector('.node-dashboard')
      const cs = el ? getComputedStyle(el) : null
      const accent = (cs && cs.getPropertyValue('--nd-accent').trim()) || '#0071e3'
      const accentRgb = (cs && cs.getPropertyValue('--nd-accent-rgb').trim()) || '0, 113, 227'
      const isDark = /theme-(dark|dark-blue|green)/.test(document.body.className + ' ' + document.documentElement.className)
      // 以强调色为首，补几个和谐节点色
      const series = isDark
        ? [accent, '#5fd68a', '#6fc3df', '#e0b655', '#e58aa0', '#a69be0']
        : [accent, '#34c759', '#2fa8c4', '#d99a2b', '#e5655f', '#8478d6']
      return {
        isDark,
        series,
        axis: `rgba(${accentRgb}, ${isDark ? 0.15 : 0.18})`,
        label: isDark ? 'rgba(220, 230, 245, 0.5)' : 'rgba(29, 29, 31, 0.5)',
        split: `rgba(${accentRgb}, ${isDark ? 0.06 : 0.08})`,
        legend: isDark ? 'rgba(220, 230, 245, 0.65)' : 'rgba(29, 29, 31, 0.6)',
        tooltipBg: isDark ? 'rgba(13, 22, 41, 0.88)' : 'rgba(255, 255, 255, 0.92)',
        tooltipBorder: `rgba(${accentRgb}, 0.35)`,
        tooltipText: isDark ? '#e8f0fb' : '#1d1d1f'
      }
    },
    // 颜色转带透明度 rgba，支持 #hex 与 rgb()/颜色关键字
    colorAlpha(color, alpha) {
      if (color && color.charAt(0) === '#') {
        const h = color.replace('#', '')
        const full = h.length === 3 ? h.split('').map(x => x + x).join('') : h
        const r = parseInt(full.substring(0, 2), 16)
        const g = parseInt(full.substring(2, 4), 16)
        const b = parseInt(full.substring(4, 6), 16)
        return `rgba(${r}, ${g}, ${b}, ${alpha})`
      }
      // rgb(...) -> rgba
      const m = color && color.match(/rgba?\(([^)]+)\)/)
      if (m) {
        const parts = m[1].split(',').slice(0, 3).map(s => s.trim())
        return `rgba(${parts.join(', ')}, ${alpha})`
      }
      return color
    }
  }
}
</script>

<style lang="scss" scoped>
/* ============================================================
   MQTT 集群监控 —— 主题自适应（CSS 变量驱动）
   默认值 = 明亮白(浅色)。深色主题在页面底部的非 scoped 块里
   仅覆盖这组变量即可，结构样式全部引用 var()。
   ============================================================ */
.node-dashboard {
  /* ---- 默认（浅色）变量；深色主题只覆盖这组变量 ---- */
  --nd-accent: #0071e3;            // 强调色
  --nd-accent-rgb: 0, 113, 227;    // 强调色 rgb（做半透明）
  --nd-bg: #f5f5f7;
  --nd-surface: #ffffff;
  --nd-surface-border: rgba(0, 0, 0, 0.08);
  --nd-text: #1d1d1f;              // 主文字
  --nd-text-sub: rgba(29, 29, 31, 0.56);  // 次文字
  --nd-text-soft: rgba(29, 29, 31, 0.84);
  --nd-row-soft: rgba(0, 0, 0, 0.03);      // 信息项底
  --nd-hover: rgba(0, 0, 0, 0.04);         // hover 高亮
  --nd-th-bg: rgba(0, 0, 0, 0.03);         // 表头底
  --nd-border-soft: rgba(0, 0, 0, 0.08);
  --nd-success: #34c759;
  --nd-danger: #ff3b30;

  padding: 24px;
  min-height: 100%;
  color: var(--nd-text);
  background: var(--nd-bg);
}

/* ---------- 顶部栏 ---------- */
.dashboard-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.header-left { display: flex; align-items: baseline; gap: 12px; }

.page-title {
  font-size: 20px;
  font-weight: 500;
  color: var(--nd-text);
}

.update-time { font-size: 12px; color: var(--nd-text-sub); font-variant-numeric: tabular-nums; }

.header-right { display: flex; align-items: center; gap: 10px; }

/* ---------- 统计卡片 ---------- */
.stats-row {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 16px;
  margin-bottom: 16px;
}

.stat-card {
  padding: 16px 20px;
  border-radius: 12px;
  background: var(--nd-surface);
  border: 1px solid var(--nd-surface-border);
}

.stat-info { display: flex; flex-direction: column; gap: 4px; }
.stat-label { font-size: 12px; color: var(--nd-text-sub); }

.stat-value {
  font-size: 24px;
  font-weight: 500;
  line-height: 1.2;
  color: var(--nd-text);
  font-variant-numeric: tabular-nums;
}

/* ---------- 栅格 / 面板 ---------- */
.grid-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  margin-bottom: 16px;
  &.two-col { grid-template-columns: 360px 1fr; }
}

.panel {
  padding: 20px;
  margin-bottom: 16px;
  border-radius: 12px;
  background: var(--nd-surface);
  border: 1px solid var(--nd-surface-border);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--nd-border-soft);
}

.panel-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--nd-text);
}

.panel-count { font-size: 12px; color: var(--nd-text-sub); }

/* ---------- 当前节点信息 ---------- */
.info-row { display: flex; flex-direction: column; gap: 8px; }

.info-row .info-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--nd-row-soft);
  transition: background-color 0.15s ease;

  &:hover { background: var(--nd-hover); }
}

.info-label { font-size: 12px; color: var(--nd-text-sub); }

.info-value {
  min-width: 0;
  margin-left: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
  font-size: 12px;
  color: var(--nd-text-soft);
  &.highlight {
    color: var(--nd-accent);
    font-weight: 500;
  }
}

/* ---------- 拓扑 ---------- */
.topology {
  position: relative;
  height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.topo-lines {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 0;
  overflow: visible;
}

.topo-line {
  stroke: rgba(var(--nd-accent-rgb), 0.5);
  stroke-width: 1.5;
  stroke-dasharray: 4 6;
  animation: dashFlow 1s linear infinite;

  &.offline {
    stroke: var(--nd-danger);
    opacity: 0.5;
    animation: none;
  }
}

@keyframes dashFlow { to { stroke-dashoffset: -20; } }

.topo-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
  z-index: 1;
}

.center-ring {
  position: absolute;
  top: 10px;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  border: 1px solid rgba(var(--nd-accent-rgb), 0.3);
}

.center-icon {
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: var(--nd-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  i { font-size: 24px; color: #fff; }
}

.center-label {
  margin-top: 8px;
  font-size: 12px;
  font-weight: 500;
  color: var(--nd-text-sub);
}

.topo-node {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 8px;
  z-index: 1;

  &.offline {
    .node-icon {
      background: var(--nd-danger);
    }
    .server-svg { color: #fff; }
    .node-name { color: var(--nd-danger); }
  }
}

.node-icon {
  position: relative;
  width: 32px;
  height: 32px;
  border-radius: 8px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--nd-accent);
}

.server-svg {
  position: relative;
  z-index: 1;
  color: #fff;

  rect { fill: none; stroke: currentColor; stroke-width: 1.6; }
  line { stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; opacity: 0.85; }
  .led { fill: #eafff8; stroke: none; }
}

.node-pulse {
  position: absolute;
  inset: -5px;
  border-radius: 11px;
  border: 1px solid rgba(var(--nd-accent-rgb), 0.6);
  animation: pulse 2.4s ease-in-out infinite;
}

.node-detail { display: flex; flex-direction: column; }
.node-name { font-size: 12px; font-weight: 500; color: var(--nd-text); white-space: nowrap; }
.node-sub { font-size: 11px; color: var(--nd-text-sub); }

/* ---------- 表格内通用小元素 ---------- */
.node-cell { display: flex; align-items: center; gap: 6px; color: var(--nd-text); }

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  &.on { background: var(--nd-success); }
  &.off { background: var(--nd-danger); }
}

.val { font-weight: 500; font-variant-numeric: tabular-nums; color: var(--nd-text); }
.max { color: var(--nd-text-sub); font-size: 12px; }

.mem-bar { display: flex; flex-direction: column; gap: 3px; }
.mem-text { font-size: 11px; color: var(--nd-text-sub); }

.port {
  font-size: 12px;
  color: var(--nd-text-soft);
  background: var(--nd-row-soft);
  border: 1px solid var(--nd-border-soft);
  padding: 2px 8px;
  border-radius: 4px;
}

/* ---------- 图表容器 ---------- */
.chart-container { height: 230px; }
.chart-row .panel { margin-bottom: 0; }

/* ---------- Element 表格深色/浅色自适应（变量驱动） ---------- */
.panel ::v-deep .el-table {
  background-color: transparent !important;
  color: var(--nd-text);
  &::before, &::after { display: none; }

  .el-table__body-wrapper,
  .el-table__header-wrapper,
  .el-table__footer-wrapper,
  .el-table__fixed,
  .el-table__fixed-right,
  .el-table__body,
  .el-table__header { background-color: transparent !important; }

  th.el-table__cell {
    background-color: var(--nd-th-bg) !important;
    color: var(--nd-text-sub);
    font-weight: 500;
    border-bottom-color: var(--nd-border-soft) !important;
  }
  tr { background-color: transparent !important; }
  td.el-table__cell {
    background-color: transparent !important;
    border-bottom-color: var(--nd-border-soft) !important;
    color: var(--nd-text-soft);
  }
  .el-table__row--striped td.el-table__cell { background-color: var(--nd-row-soft) !important; }
  tbody tr:hover > td.el-table__cell { background-color: var(--nd-hover) !important; }
  .el-table__empty-block { background-color: transparent !important; }
  .el-table__empty-text { color: var(--nd-text-sub); }
}

.panel ::v-deep .el-tabs {
  .el-tabs__item {
    color: var(--nd-text-sub);
    &.is-active { color: var(--nd-accent); }
    &:hover { color: var(--nd-text); }
  }
  .el-tabs__active-bar { background: var(--nd-accent); height: 2px; }
  .el-tabs__nav-wrap::after { background-color: var(--nd-border-soft); }
}

.header-right ::v-deep {
  .el-input__inner {
    background: var(--nd-row-soft);
    border-color: var(--nd-surface-border);
    color: var(--nd-text);
    &::placeholder { color: var(--nd-text-sub); }
    &:focus { border-color: var(--nd-accent); }
  }
  .el-button {
    background: var(--nd-row-soft);
    border-color: var(--nd-surface-border);
    color: var(--nd-text);
    &:hover { border-color: var(--nd-accent); color: var(--nd-accent); }
  }
  .el-switch__label { color: var(--nd-text-sub); }
  .el-switch__label.is-active { color: var(--nd-accent); }
}

/* ---------- 动画 ---------- */
@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0; transform: scale(1.7); }
}

/* ---------- 响应式 ---------- */
@media (max-width: 1400px) {
  .stats-row { grid-template-columns: repeat(3, 1fr); }
  .grid-row.two-col { grid-template-columns: 1fr; }
}
@media (max-width: 900px) {
  .stats-row { grid-template-columns: repeat(2, 1fr); }
}
</style>

<style lang="scss">
/* ============================================================
   各主题变量覆盖（非 scoped：主题 class 在 body 上）
   浅色和科技蓝沿用默认变量；深色主题只替换表面、文字和强调色。
   ============================================================ */

// 明亮蓝白（day-blue）
.theme-light .node-dashboard {
  --nd-accent: #2861c4;
  --nd-accent-rgb: 40, 97, 196;
  --nd-bg: #f2f6fc;
  --nd-surface: #ffffff;
  --nd-surface-border: #cbd9ed;
  --nd-text: #193351;
  --nd-text-sub: #516985;
  --nd-text-soft: rgba(25, 51, 81, 0.84);
  --nd-row-soft: rgba(40, 97, 196, 0.05);
  --nd-hover: rgba(40, 97, 196, 0.09);
  --nd-th-bg: rgba(40, 97, 196, 0.06);
  --nd-border-soft: #dbe5f2;
}

.theme-dark .node-dashboard {
  --nd-accent: #2997ff;
  --nd-accent-rgb: 41, 151, 255;
  --nd-bg: #1d1d1f;
  --nd-surface: #242426;
  --nd-surface-border: rgba(255, 255, 255, 0.08);
  --nd-text: #f5f5f7;
  --nd-text-sub: rgba(245, 245, 247, 0.56);
  --nd-text-soft: rgba(245, 245, 247, 0.85);
  --nd-row-soft: rgba(255, 255, 255, 0.04);
  --nd-hover: rgba(255, 255, 255, 0.07);
  --nd-th-bg: rgba(255, 255, 255, 0.04);
  --nd-border-soft: rgba(255, 255, 255, 0.08);
  --nd-danger: #ff453a;
}

.theme-dark-blue .node-dashboard {
  --nd-accent: #2bd4ff;
  --nd-accent-rgb: 43, 212, 255;
  --nd-bg: #060b1a;
  --nd-surface: #101e42;
  --nd-surface-border: rgba(64, 120, 255, 0.22);
  --nd-text: #dce6ff;
  --nd-text-sub: rgba(153, 172, 214, 0.85);
  --nd-text-soft: rgba(220, 230, 255, 0.88);
  --nd-row-soft: rgba(61, 123, 255, 0.06);
  --nd-hover: rgba(43, 212, 255, 0.12);
  --nd-th-bg: rgba(61, 123, 255, 0.08);
  --nd-border-soft: rgba(64, 120, 255, 0.16);
  --nd-danger: #ff4d5e;
}

.theme-green .node-dashboard {
  --nd-accent: #6ce9b2;
  --nd-accent-rgb: 108, 233, 178;
  --nd-bg: #0d1b1b;
  --nd-surface: #152a29;
  --nd-surface-border: rgba(54, 86, 76, 0.55);
  --nd-text: #e9f8f1;
  --nd-text-sub: rgba(163, 196, 184, 0.62);
  --nd-text-soft: rgba(214, 241, 231, 0.85);
  --nd-row-soft: rgba(255, 255, 255, 0.04);
  --nd-hover: rgba(255, 255, 255, 0.07);
  --nd-th-bg: rgba(255, 255, 255, 0.04);
  --nd-border-soft: rgba(54, 86, 76, 0.4);
  --nd-danger: #ff453a;
}
</style>

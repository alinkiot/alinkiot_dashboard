<template>
  <div class="node-dashboard" v-loading="loading">
    <!-- 顶部栏：与大屏 header 一致 -->
    <div class="dashboard-header">
      <div class="header-left">
        <i class="el-icon-cpu header-icon"></i>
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

    <!-- 主体网格：中间集群拓扑（对应大屏的地图区），左右为卡片 -->
    <el-empty v-if="allForbidden" description="当前账号无权查看集群监控（仅管理员可见）" />
    <div class="node-body" v-show="!allForbidden">
      <!-- 左1：当前节点 -->
      <div class="grid-cell cell-l1">
        <div class="panel" v-show="!forbid.brokers">
          <div class="panel-header">
            <span class="panel-title">当前节点</span>
            <el-tag size="mini" :type="broker.node_status === 'Running' ? 'success' : 'danger'" effect="light">
              {{ broker.node_status === 'Running' ? '运行中' : '离线' }}
            </el-tag>
          </div>
          <div class="panel-body">
            <div class="info-row">
              <div class="info-item" v-for="field in nodeFields" :key="field.key">
                <span class="info-label">{{ field.label }}</span>
                <span class="info-value" :class="{ highlight: field.key === 'node' }" :title="fieldValue(field.key)">{{ fieldValue(field.key) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 左2：节点信息卡片 -->
      <div class="grid-cell cell-l2">
        <div class="panel" v-show="!forbid.nodes">
          <div class="panel-header">
            <span class="panel-title">节点信息</span>
            <span class="panel-count">{{ onlineCount }} / {{ nodes.length }} 在线</span>
          </div>
          <div class="panel-body">
            <div class="node-cards">
              <div
                class="node-card"
                v-for="row in nodes"
                :key="row.node"
                :class="{ 'is-offline': row.node_status !== 'Running' }"
              >
                <div class="nc-head">
                  <span class="dot" :class="row.node_status === 'Running' ? 'on' : 'off'"></span>
                  <span class="nc-name" :title="row.node">{{ row.node }}</span>
                  <span class="nc-status">{{ row.node_status === 'Running' ? '在线' : '离线' }}</span>
                </div>
                <div class="nc-grid">
                  <div class="nc-item">
                    <span class="nc-label">进程</span>
                    <span class="nc-value">{{ row.process_used }} / {{ row.process_available }}</span>
                  </div>
                  <div class="nc-item">
                    <span class="nc-label">句柄</span>
                    <span class="nc-value">{{ row.max_fds }}</span>
                  </div>
                  <div class="nc-item nc-item-wide">
                    <span class="nc-label">负载 1/5/15</span>
                    <span class="nc-value">{{ row.load1 }} / {{ row.load5 }} / {{ row.load15 }}</span>
                  </div>
                </div>
                <div class="nc-mem">
                  <div class="nc-mem-top">
                    <span class="nc-label">内存</span>
                    <span class="nc-value">{{ getMemPercent(row) }}%</span>
                  </div>
                  <el-progress
                    :percentage="getMemPercent(row)"
                    :stroke-width="4"
                    :show-text="false"
                    :color="getProgressColor(getMemPercent(row))"
                  />
                  <span class="nc-mem-text">{{ formatMemory(row.memory_used) }} / {{ formatMemory(row.memory_total) }}</span>
                </div>
              </div>
              <div class="node-card is-empty" v-if="!nodes.length">暂无节点数据</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 左3：状态统计 -->
      <!-- 中间：集群拓扑（跨两行，占据大屏里地图的位置） -->
      <div class="grid-cell cell-center" v-show="!forbid.nodes">
        <div class="panel topo-panel">
          <div class="panel-header">
            <span class="panel-title">集群拓扑</span>
            <el-tag size="mini" :type="allOnline ? 'success' : 'warning'" effect="light">
              {{ allOnline ? '集群健康' : '部分异常' }}
            </el-tag>
          </div>
          <div class="panel-body topology-body">
            <div class="topology" ref="topology">
              <!-- 整组（枢纽 + 连线 + 节点）一起纵向平移，让节点环在面板里上下居中 -->
              <div class="topo-group" :style="{ transform: 'translateY(' + topoShiftY + 'px)' }">
                <!-- 连接线层：中心到各节点 -->
                <svg class="topo-lines" width="480" height="360" viewBox="-240 -180 480 360">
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
                  :class="{ offline: node.node_status !== 'Running', selected: node.node === name }"
                  role="button"
                  tabindex="0"
                  :aria-label="'选择节点 ' + node.node"
                  :aria-pressed="node.node === name"
                  @click.stop="selectTopologyNode(node)"
                  @keydown.enter.stop.prevent="selectTopologyNode(node)"
                  @keydown.space.stop.prevent="selectTopologyNode(node)"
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
        </div>
      </div>

      <!-- 右1：CPU 负载趋势 -->
      <div class="grid-cell cell-r1">
        <div class="panel" v-show="!forbid.nodes">
          <div class="panel-header">
            <span class="panel-title">CPU 负载趋势</span>
          </div>
          <div class="panel-body">
            <div class="chart-container" ref="cpuChart"></div>
          </div>
        </div>
      </div>

      <!-- 右2：内存使用趋势 -->
      <div class="grid-cell cell-r2">
        <div class="panel" v-show="!forbid.nodes">
          <div class="panel-header">
            <span class="panel-title">内存使用趋势</span>
          </div>
          <div class="panel-body">
            <div class="chart-container" ref="memChart"></div>
          </div>
        </div>
      </div>

      <!-- 底部一行：状态统计(55) + 监听端口(45) -->
      <div class="grid-cell cell-bottom">
        <div class="panel" v-show="!forbid.stats">
          <div class="panel-header">
            <span class="panel-title">状态统计</span>
          </div>
          <div class="panel-body">
            <el-table :data="stats" size="small">
              <el-table-column label="节点" min-width="150">
                <template slot-scope="{ row }">
                  <div class="node-cell"><span class="dot on"></span>{{ row.node }}</div>
                </template>
              </el-table-column>
              <el-table-column label="连接" width="100" align="center">
                <template slot-scope="{ row }">
                  <span class="val">{{ row['connections.count'] }}</span><span class="max"> / {{ row['connections.max'] }}</span>
                </template>
              </el-table-column>
              <el-table-column label="主题" width="100" align="center">
                <template slot-scope="{ row }">
                  <span class="val">{{ row['topics.count'] }}</span><span class="max"> / {{ row['topics.max'] }}</span>
                </template>
              </el-table-column>
              <el-table-column label="会话" width="100" align="center">
                <template slot-scope="{ row }">
                  <span class="val">{{ row['sessions.count'] }}</span><span class="max"> / {{ row['sessions.max'] }}</span>
                </template>
              </el-table-column>
              <el-table-column label="订阅" width="100" align="center">
                <template slot-scope="{ row }">
                  <span class="val">{{ row['suboptions.count'] }}</span><span class="max"> / {{ row['suboptions.max'] }}</span>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </div>
        <div class="panel" v-show="!forbid.listens">
          <div class="panel-header">
            <span class="panel-title">监听端口 <small class="panel-sub">已用 / 剩余</small></span>
            <span class="panel-count">{{ listens.length }} 个端口</span>
          </div>
          <div class="panel-body chart-body">
            <div class="chart-container" ref="portChart"></div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { get_nodes, get_brokers, get_stats, get_listen } from "@/api/iot/metrics"
import * as echarts from 'echarts'

// 拓扑图中心到节点的半径（px）。svg 的 viewBox 与之一致，保证连线与节点严格对齐。
const TOPO_RADIUS = 165

export default {
  name: "SystemDashboard",
  data() {
    return {
      loading: false,
      refreshing: false,
      topologyWidth: 480,
      refreshInterval: 30,
      refreshTimer: null,
      lastUpdate: '',
      broker: {},
      brokers: [],
      name: undefined,
      // 接口返回 403 的数据块：对应卡片隐藏，不弹错误
      forbid: { nodes: false, brokers: false, stats: false, listens: false },
      nodes: [],
      stats: [],
      listens: [],
      cpuChart: null,
      memChart: null,
      portChart: null,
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
    allForbidden() {
      return this.forbid.nodes && this.forbid.brokers && this.forbid.stats && this.forbid.listens
    },
    sideTheme() {
      return this.$store.state.settings.sideTheme
    },
    allOnline() {
      return this.nodes.length > 0 && this.nodes.every(n => n.node_status === 'Running')
    },
    onlineCount() {
      return this.nodes.filter(n => n.node_status === 'Running').length
    },
    /* 节点环的纵向补偿。
       节点从正上方（-90°）开始均分，节点数不是 2/4/6 时，最下面的节点不会出现在
       +r 处，环的墨迹中心就比圆心偏高，看起来「贴着头顶上沿、下面一大片空」。
       这里算出墨迹中心相对圆心的偏移，整组下移同样的距离，让环在面板里上下居中。 */
    topoShiftY() {
      const total = this.nodes.length
      if (total < 2) return 0
      let maxSin = -1
      for (let i = 0; i < total; i++) {
        maxSin = Math.max(maxSin, Math.sin(((360 / total) * i - 90) * Math.PI / 180))
      }
      return +(this.topoRadius * (1 - maxSin) / 2).toFixed(1)
    },
    topoRadius() {
      // 窄屏时收小节点环，给节点卡片留出边距，避免面板裁掉节点名称。
      return Math.min(TOPO_RADIUS, Math.max(72, (this.topologyWidth - 150) / 2))
    }
  },
  created() {
    this.loadAll()
    this.startAutoRefresh()
  },
  mounted() {
    this.$nextTick(() => {
      this.updateTopologyWidth()
      this.initCharts()
      setTimeout(() => { this.renderCharts() }, 300)
    })
  },
  beforeDestroy() {
    this.clearTimer()
    if (this.cpuChart) this.cpuChart.dispose()
    if (this.memChart) this.memChart.dispose()
    if (this.portChart) this.portChart.dispose()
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
    // 403（无权访问，节点类接口仅管理员）：隐藏对应卡片；其他错误保持原有的静默处理
    onLoadError(key, e) {
      if (e && e.code === 403) this.forbid[key] = true
    },
    getNodeList() {
      return get_nodes().then(res => { this.nodes = res.data || [] }).catch(e => this.onLoadError('nodes', e))
    },
    getBrokers() {
      return get_brokers().then(res => {
        this.brokers = res.data || []
        if (this.brokers.length > 0 && !this.name) { this.name = this.brokers[0].node; this.changeNode() }
      }).catch(e => this.onLoadError('brokers', e))
    },
    getStats() {
      return get_stats().then(res => { this.stats = res.data || [] }).catch(e => this.onLoadError('stats', e))
    },
    getListens() {
      return get_listen({ node: this.name }).then(res => {
        this.listens = res.data || []
        // 端口数据比其它接口回来得晚，回来后单独补一次渲染，否则首屏柱状图是空的
        this.$nextTick(() => this.renderPortChart(this.readThemeColors()))
      }).catch(e => this.onLoadError('listens', e))
    },
    changeNode() {
      const b = this.brokers.find(item => item.node === this.name)
      if (b) this.broker = { ...b }
      const n = this.nodes.find(item => item.node === this.name)
      if (n) this.broker = { ...this.broker, otp_release: n.otp_release }
      this.getListens()
    },
    selectTopologyNode(node) {
      if (!node || !node.node || node.node === this.name) return
      this.name = node.node
      this.changeNode()
    },
    getNodePosition(index) {
      const total = this.nodes.length || 1
      const angle = (360 / total) * index - 90
      const r = this.topoRadius
      const x = Math.cos(angle * Math.PI / 180) * r
      const y = Math.sin(angle * Math.PI / 180) * r
      return {
        left: `calc(50% + ${x.toFixed(2)}px)`,
        top: `calc(50% + ${y.toFixed(2)}px)`,
        transform: 'translate(-50%, -50%)'
      }
    },
    getLineEnd(index) {
      const total = this.nodes.length || 1
      const angle = (360 / total) * index - 90
      const r = this.topoRadius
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
      if (this.$refs.portChart) this.portChart = echarts.init(this.$refs.portChart, null, opts)
      if (this.cpuChart) this.cpuChart.setOption({ backgroundColor: 'transparent' })
      if (this.memChart) this.memChart.setOption({ backgroundColor: 'transparent' })
      if (this.portChart) this.portChart.setOption({ backgroundColor: 'transparent' })
      // 可能被重复调用（容器尺寸变化后补渲染），先摘再挂，避免监听器叠加
      window.removeEventListener('resize', this.handleResize)
      window.addEventListener('resize', this.handleResize)
    },
    handleResize() {
      this.updateTopologyWidth()
      if (this.cpuChart) this.cpuChart.resize()
      if (this.memChart) this.memChart.resize()
      if (this.portChart) this.portChart.resize()
    },
    updateTopologyWidth() {
      if (this.$refs.topology) this.topologyWidth = this.$refs.topology.clientWidth || 480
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
          // tooltip 挂到 body，避免被 .panel 的 overflow:hidden 裁掉；
          // z-index 提到最前，盖住相邻卡片。
          appendToBody: true,
          extraCssText: 'z-index: 9999; border-radius: 8px; box-shadow: 0 6px 20px rgba(0,0,0,0.22);'
        },
        legend: { show: true, bottom: 0, textStyle: { fontSize: 11, color: legendColor }, itemWidth: 12, itemHeight: 8 },
        grid: { top: 12, right: 16, bottom: 50, left: 40 },
        xAxis: { type: 'category', boundaryGap: false, data: timeData, axisLabel: { fontSize: 10, color: labelColor }, axisLine: { lineStyle: { color: axisColor } }, axisTick: { show: false } },
        yAxis: { type: 'value', axisLabel: { fontSize: 10, color: labelColor }, splitLine: { lineStyle: { color: splitColor } }, axisLine: { show: false } }
      }

      this.cpuChart.setOption({ ...baseOption, series: cpuSeries }, true)
      this.memChart.setOption({ ...baseOption, yAxis: { ...baseOption.yAxis, max: 100, axisLabel: { fontSize: 10, color: labelColor, formatter: '{value}%' } }, series: memSeries }, true)

      this.renderPortChart(theme)
    },
    /* 使用率格式化：数值很小，保留 4 位小数并去掉尾部的 0 */
    formatRate(v) {
      const n = Number(v) || 0
      if (n === 0) return '0%'
      return parseFloat(n.toFixed(4)) + '%'
    },
    /* X 轴标签：优先用接口给的 name；否则从 listen_on（可能是 0.0.0.0:1883）里取纯端口号 */
    portLabel(item) {
      if (item.name) return String(item.name)
      const raw = String(item.listen_on || '')
      const port = raw.indexOf(':') >= 0 ? raw.split(':').pop() : raw
      return port || '-'
    },
    /* 监听端口：等高堆叠柱。整根代表 max_conns，底部一段是已用连接，上方是剩余连接。 */
    renderPortChart(theme) {
      if (!this.portChart) {
        this.$nextTick(() => {
          this.initCharts()
          this.renderPortChart(theme || this.readThemeColors())
        })
        return
      }

      const list = this.listens || []
      const ports = list.map(item => this.portLabel(item))
      // 真实数值（用于标签 / tooltip）
      const current = list.map(item => Math.max(0, Number(item.current_conns) || 0))
      const maximum = list.map(item => Math.max(0, Number(item.max_conns) || 0))
      // 统一刻度：柱子总高固定 100（百分比），已用段 = 使用率，剩余段 = 100 - 使用率。
      // 这样无论各端口 max_conns 是多少，柱子都严格等高，段长直接表示使用率。
      const yMax = 100
      const rates = list.map((item, i) => maximum[i] > 0 ? (current[i] / maximum[i]) * 100 : 0)
      const used = rates
      const remain = list.map((item, i) => 100 - used[i])

      const accent = theme.series[0]
      const option = {
        backgroundColor: 'transparent',
        grid: { top: 26, right: 14, bottom: 26, left: 42 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: theme.tooltipBg,
          borderColor: theme.tooltipBorder,
          borderWidth: 1,
          padding: [8, 12],
          textStyle: { color: theme.tooltipText, fontSize: 12 },
          // tooltip 挂到 body，避免被 .panel 的 overflow:hidden 裁掉；
          // z-index 提到最前，盖住相邻卡片。
          appendToBody: true,
          extraCssText: 'z-index: 9999; border-radius: 8px; box-shadow: 0 6px 20px rgba(0,0,0,0.22);',
          formatter: (params) => {
            const i = params[0].dataIndex
            const item = list[i] || {}
            const max = maximum[i]
            return `端口 ${this.portLabel(item)}（${item.protocol || '-'}）<br/>`
              + `监听：${item.listen_on || '-'}<br/>`
              + `已用：${current[i]}　剩余：${max - current[i]}<br/>`
              + `使用率：${this.formatRate(max > 0 ? (current[i] / max) * 100 : 0)}`
          }
        },
        xAxis: {
          type: 'category',
          data: ports,
          axisTick: { show: false },
          axisLine: { lineStyle: { color: theme.axis } },
          axisLabel: {
            fontSize: 10,
            color: theme.label,
            interval: 0,
            // 端口多了斜着放，避免挤在一起
            rotate: ports.length > 6 ? 35 : 0
          }
        },
        yAxis: {
          type: 'value',
          min: 0,
          max: yMax,
          splitNumber: 4,
          axisLine: { show: false },
          splitLine: { lineStyle: { color: theme.split } },
          axisLabel: { fontSize: 10, color: theme.label, formatter: (v) => v + '%' }
        },
        series: [
          {
            // 底部：已用连接。实际占比往往极小，给个最小可视高度并把标签压在最上层
            name: '已用',
            type: 'bar',
            stack: 'usage',
            data: used,
            barMaxWidth: 46,
            barMinHeight: 3,
            itemStyle: { color: accent },
            label: {
              show: true,
              position: 'top',
              z: 10,
              fontSize: 10,
              fontWeight: 500,
              color: theme.isDark ? '#fff' : accent,
              formatter: (p) => (current[p.dataIndex] > 0 ? String(current[p.dataIndex]) : '')
            }
          },
          {
            // 上方：剩余连接，浅色填充，圆角只在整根柱子的顶端
            name: '剩余',
            type: 'bar',
            stack: 'usage',
            data: remain,
            barMaxWidth: 46,
            itemStyle: {
              borderRadius: [5, 5, 0, 0],
              color: this.colorAlpha(accent, theme.isDark ? 0.16 : 0.14)
            },
            label: { show: false }
          }
        ]
      }

      if (!list.length) {
        option.graphic = {
          type: 'text',
          left: 'center',
          top: 'middle',
          style: { text: '暂无监听端口数据', fill: theme.label, fontSize: 12 }
        }
      }

      this.portChart.setOption(option, true)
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
   MQTT 集群监控 —— 布局对齐仪表盘大屏
   中间集群拓扑承担大屏地图的位置，四周为信息卡片。
   主题自适应：结构样式全部引用 var(--nd-*)，深色主题在页面
   底部的非 scoped 块里只覆盖这组变量。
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

  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 16px;
  color: var(--nd-text);
  background: var(--nd-bg);
  overflow-y: auto;
  overflow-x: hidden;
}

/* ---------- 顶部栏 ---------- */
.dashboard-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 0 4px 14px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--nd-border-soft);
}

.header-left { display: flex; align-items: baseline; gap: 10px; }

.header-icon {
  font-size: 18px;
  color: var(--nd-accent);
  align-self: center;
}

.page-title {
  font-size: 18px;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--nd-text);
}

.update-time { font-size: 12px; color: var(--nd-text-sub); font-variant-numeric: tabular-nums; }

.header-right { display: flex; align-items: center; gap: 10px; }

/* ---------- 主体网格（与大屏 screen-body 同构） ---------- */
.node-body {
  flex: 1;
  display: grid;
  grid-template-columns: 25% 1fr 25%;
  // 上两行设上限：视口再高指标卡也不会被无限拉伸；
  // 最后一行不设上限，由状态统计 / 监听端口两栏吸收剩余高度，页面不留白。
  grid-template-rows: minmax(200px, 220px) minmax(200px, 220px) minmax(190px, 1fr);
  grid-template-areas:
    "l1 center r1"
    "l2 center r2"
    "bottom bottom bottom";
  gap: 16px;
  margin-top: 16px;
  min-height: 622px;
}

.grid-cell {
  min-width: 0;
  min-height: 0;
  display: flex;
}

.cell-l1 { grid-area: l1; }
.cell-l2 { grid-area: l2; }
.cell-r1 { grid-area: r1; }
.cell-r2 { grid-area: r2; }
.cell-center { grid-area: center; }

/* 底部一行：状态统计 / 监听端口 各占一半 */
.grid-cell.cell-bottom {
  grid-area: bottom;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

/* ---------- 面板 ---------- */
.panel {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 12px;
  background: var(--nd-surface);
  border: 1px solid var(--nd-surface-border);
}

.panel-header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid var(--nd-border-soft);
}

.panel-sub {
  margin-left: 4px;
  font-size: 10px;
  font-weight: 400;
  color: var(--nd-text-sub);
}

.panel-title {
  position: relative;
  padding-left: 10px;
  font-size: 14px;
  font-weight: 500;
  color: var(--nd-text);

  // 标题前的竖条，与大屏 card-title 的 title-bar 一致
  &::before {
    content: "";
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    width: 3px;
    height: 13px;
    border-radius: 2px;
    background: var(--nd-accent);
  }
}

.panel-count { font-size: 12px; color: var(--nd-text-sub); }

.panel-body {
  flex: 1;
  min-height: 0;
  padding: 14px 16px;
  overflow: auto;
}

/* ---------- 图表 ---------- */
.chart-container {
  width: 100%;
  height: 100%;
  min-height: 120px;
}

/* 图表型面板：收紧内边距、不滚动，把空间留给绘图区 */
.chart-body {
  padding: 8px 10px 6px;
  overflow: hidden;
}

/* ---------- 拓扑（占据中间大区，当作地图用） ---------- */
.topology-body { padding: 8px; overflow: hidden; }

.topology {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 300px;
}

/* 整组一起平移：枢纽、连线、节点共用同一个坐标系，
   平移量由 topoShiftY 计算，保证节点环在面板里上下居中。 */
.topo-group {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
}

.topo-lines {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;
  overflow: visible;
  z-index: 0;
}

.topo-line {
  stroke: rgba(var(--nd-accent-rgb), 0.45);
  stroke-width: 1.5;
  stroke-dasharray: 5 7;
  animation: dashFlow 1.2s linear infinite;

  &.offline {
    stroke: var(--nd-danger);
    opacity: 0.55;
    animation: none;
  }
}

@keyframes dashFlow { to { stroke-dashoffset: -24; } }

/* 枢纽：盒子锁成 56×56（正好是圆的尺寸），圆心就落在轨道圆心上。
   Cluster 文字改成绝对定位，不参与盒子高度 —— 否则整块垂直居中时
   会把圆顶高 12px，连线汇聚点跑到圆心的下方。 */
.topo-center {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 56px;
  height: 56px;
  transform: translate(-50%, -50%);
  z-index: 2;
}

.center-ring {
  position: absolute;
  top: -8px;
  left: -8px;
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
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 10px;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 500;
  color: var(--nd-text-sub);
}

.topo-node {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  max-width: min(190px, 44%);
  border-radius: 10px;
  background: var(--nd-surface);
  border: 1px solid var(--nd-surface-border);
  white-space: nowrap;
  z-index: 2;
  cursor: pointer;
  transition: border-color .16s ease, box-shadow .16s ease, background-color .16s ease;

  &:hover,
  &:focus-visible {
    border-color: var(--nd-accent);
    outline: none;
    box-shadow: 0 0 0 2px rgba(var(--nd-accent-rgb), 0.18);
  }

  &.selected {
    border-color: var(--nd-accent);
    box-shadow: 0 0 0 2px rgba(var(--nd-accent-rgb), 0.2), 0 4px 14px rgba(var(--nd-accent-rgb), 0.16);

    &::after {
      content: '当前';
      position: absolute;
      top: -9px;
      right: 7px;
      padding: 1px 5px;
      border-radius: 8px;
      background: var(--nd-accent);
      color: var(--nd-bg);
      font-size: 10px;
      line-height: 14px;
    }
  }

  &.offline {
    .node-icon { background: var(--nd-danger); }
    .server-svg { color: #fff; }
    .node-name { color: var(--nd-danger); }
  }
}

.node-icon {
  position: relative;
  width: 30px;
  height: 30px;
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

.node-detail { display: flex; flex-direction: column; min-width: 0; }
.node-name {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 500;
  color: var(--nd-text);
}
.node-sub { font-size: 11px; color: var(--nd-text-sub); }

/* ---------- 节点信息卡片 ---------- */
.node-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 10px;
  align-content: start;
}

.node-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 10px;
  background: var(--nd-row-soft);
  border: 1px solid var(--nd-border-soft);
  transition: background-color 0.15s ease, border-color 0.15s ease;

  &:hover {
    background: var(--nd-hover);
    border-color: var(--nd-surface-border);
  }

  &.is-offline {
    border-color: rgba(255, 59, 48, 0.35);
    .nc-status { color: var(--nd-danger); }
  }

  &.is-empty {
    grid-column: 1 / -1;
    align-items: center;
    justify-content: center;
    min-height: 80px;
    color: var(--nd-text-sub);
    font-size: 12px;
  }
}

.nc-head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.nc-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
  color: var(--nd-text);
}

.nc-status {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--nd-success);
}

.nc-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 8px;
}

.nc-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  &.nc-item-wide { grid-column: 1 / -1; }
}

.nc-label { font-size: 11px; color: var(--nd-text-sub); }

.nc-value {
  font-size: 12px;
  color: var(--nd-text-soft);
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.nc-mem { display: flex; flex-direction: column; gap: 3px; }

.nc-mem-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.nc-mem-text { font-size: 11px; color: var(--nd-text-sub); }

/* ---------- 当前节点信息 ---------- */
.info-row { display: flex; flex-direction: column; gap: 4px; }

.info-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 3px 10px;
  border-radius: 6px;
  background: var(--nd-row-soft);
  line-height: 1.5;
  transition: background-color 0.15s ease;

  &:hover { background: var(--nd-hover); }
}

/* 标签不允许换行、也不参与压缩：数值再长也只压缩数值那一侧，
   否则「运行时间」这类四字标签会被挤成两行。 */
.info-label {
  flex-shrink: 0;
  white-space: nowrap;
  font-size: 11px;
  color: var(--nd-text-sub);
}

.info-value {
  flex: 0 1 auto;
  min-width: 0;
  margin-left: 10px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: right;
  font-size: 11px;
  color: var(--nd-text-soft);
  &.highlight {
    color: var(--nd-accent);
    font-weight: 500;
  }
}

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

/* ---------- Element 表格 / 下拉自适应（变量驱动） ---------- */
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
}

.panel ::v-deep .el-progress-bar__outer { background-color: var(--nd-border-soft) !important; }
.panel ::v-deep .el-tag { border-color: var(--nd-border-soft); }

/* ---------- 动画 ---------- */
@keyframes pulse {
  0%, 100% { opacity: 1; transform: scale(1); }
  50% { opacity: 0; transform: scale(1.7); }
}

/* ---------- 响应式 ---------- */
@media (max-width: 1500px) {
  .node-body { grid-template-columns: 27% 1fr 27%; }
}

@media (max-width: 1280px) {
  .node-body {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto;
    grid-template-areas:
      "center center"
      "l1 r1"
      "l2 r2"
      "bottom bottom";
  }
  .cell-center { min-height: 400px; }
}

@media (max-width: 900px) {
  .dashboard-header {
    flex-wrap: wrap;
    gap: 10px;
  }

  .header-right {
    width: 100%;
    flex-wrap: wrap;
    gap: 8px;
    ::v-deep .el-select { width: auto !important; flex: 1 1 180px; }
  }

  .node-body {
    grid-template-columns: 1fr;
    grid-template-areas:
      "center"
      "l1"
      "l2"
      "r1"
      "r2"
      "bottom";
  }
  .grid-cell.cell-bottom { grid-template-columns: 1fr; }
}

@media (max-width: 540px) {
  .node-dashboard { padding: 10px; }
  .dashboard-header { padding-bottom: 10px; }
  .header-left { flex-wrap: wrap; gap: 6px; }
  .update-time { flex-basis: 100%; margin-left: 28px; }
  .header-right {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    ::v-deep .el-select { width: 100% !important; min-width: 0; }
    ::v-deep .el-button { padding-left: 10px; padding-right: 10px; }
  }
  .panel-header { padding: 9px 12px; }
  .panel-body { padding: 10px 12px; }
  .topology-body { padding: 4px; }
  .topo-node { gap: 5px; padding: 5px 7px; }
  .node-icon { width: 26px; height: 26px; }
  .server-svg { width: 19px; height: 19px; }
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
  --nd-accent: #3b82f6;
  --nd-accent-rgb: 59, 130, 246;
  --nd-bg: #050810;
  --nd-surface: #0d1526;
  --nd-surface-border: rgba(102, 146, 224, 0.22);
  --nd-text: #e9eff9;
  --nd-text-sub: rgba(159, 176, 204, 0.85);
  --nd-text-soft: rgba(233, 239, 249, 0.88);
  --nd-row-soft: rgba(59, 130, 246, 0.06);
  --nd-hover: rgba(59, 130, 246, 0.12);
  --nd-th-bg: rgba(59, 130, 246, 0.08);
  --nd-border-soft: rgba(102, 146, 224, 0.16);
  --nd-danger: #fb7185;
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

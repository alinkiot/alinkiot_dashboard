<template>
  <div class="dashboard-screen" :class="[themeClass, { 'is-fullscreen': isFullscreen }]">
    <div class="screen-container">
      <!-- 顶部标题栏 -->
      <div class="screen-header">
        <div class="header-left">
          <i class="el-icon-time clock-icon" />
          <span class="datetime">{{ now }}</span>
        </div>
        <div class="header-center">
          <h1 class="main-title" @click="handleSelectProject">
            <span class="title-text">{{ projectTitle }}</span>
            <i class="el-icon-caret-bottom title-caret" />
          </h1>
        </div>
        <div class="header-right">
          <el-button type="text" class="fullscreen-btn" @click="toggleFullscreen">
            <i :class="isFullscreen ? 'el-icon-close' : 'el-icon-full-screen'" />
            {{ isFullscreen ? '退出全屏' : '全屏' }}
          </el-button>
        </div>
      </div>

      <!-- 主体内容 -->
      <div class="screen-body">
        <!-- 左列第1格：设备概览（4指标合并一格） -->
        <div class="grid-cell cell-l1">
          <div class="panel-card">
            <div class="card-title"><span class="title-bar" />设备概览</div>
            <div class="card-body stat-body">
              <div class="stat-grid stat-grid-4">
                <div class="stat-item is-online">
                  <div class="stat-info">
                    <div class="stat-value online">{{ stats.deviceOnline }}</div>
                    <div class="stat-label">在线设备 · {{ stats.onlineRate }}%</div>
                  </div>
                </div>
                <div class="stat-item is-offline">
                  <div class="stat-info">
                    <div class="stat-value offline">{{ stats.deviceOffline }}</div>
                    <div class="stat-label">离线设备</div>
                  </div>
                </div>
                <div class="stat-item is-total">
                  <div class="stat-info">
                    <div class="stat-value total">{{ stats.deviceTotal }}</div>
                    <div class="stat-label">设备总数 · 今日 +{{ stats.todayNew }}</div>
                  </div>
                </div>
                <div class="stat-item is-product">
                  <div class="stat-info">
                    <div class="stat-value product">{{ stats.productTotal }}</div>
                    <div class="stat-label">产品数</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 左列第2格：设备上线趋势 -->
        <div class="grid-cell cell-l2">
          <div class="panel-card">
            <div class="card-title"><span class="title-bar" />设备在线趋势(24h)</div>
            <div class="card-body">
              <div ref="deviceTrendChart" class="chart-container" />
            </div>
          </div>
        </div>

        <!-- 左列第3格：产品分布 -->
        <div class="grid-cell cell-l3">
          <div class="panel-card">
            <div class="card-title"><span class="title-bar" />产品分布</div>
            <div class="card-body">
              <div ref="productChart" class="chart-container" />
            </div>
          </div>
        </div>

        <!-- 中间列：地图（跨3行） -->
        <div class="grid-cell cell-center">
          <div class="panel-card full-height">
            <div class="card-body map-body">
              <div class="amap-wrapper">
                <el-amap
                  v-if="mapReady"
                  vid="dashboardMap"
                  :amap-manager="amapManager"
                  :zoom="zoom"
                  :center="mapCenter"
                  :map-style="mapStyle"
                  :plugin="mapPlugins"
                >
                  <el-amap-marker
                    v-for="marker in deviceMarkers"
                    :key="marker.id"
                    :position="marker.position"
                    :icon="marker.icon"
                    :events="markerEvents(marker)"
                  />
                  <el-amap-info-window
                    v-if="hoverMarker"
                    :position="hoverMarker.position"
                    :visible="showInfoWindow"
                    :offset="[0, -30]"
                    :close-when-click-map="true"
                    :is-custom="true"
                    :events="infoWindowEvents"
                  >
                    <div class="marker-tip">
                      <div class="marker-tip-name">{{ hoverMarker.name }}</div>
                      <div class="marker-tip-info" v-if="hoverMarker.location">位置: {{ hoverMarker.location }}</div>
                      <div class="marker-tip-info">状态: <span :class="hoverMarker.online === 1 ? 'status-online' : 'status-offline'">{{ hoverMarker.online === 1 ? '在线' : hoverMarker.online === 0 ? '离线' : '查询中...' }}</span></div>
                    </div>
                  </el-amap-info-window>
                </el-amap>
              </div>
            </div>
          </div>
        </div>

        <!-- 右列第1格：实时告警 -->
        <div class="grid-cell cell-r1">
          <div class="panel-card">
            <div class="card-title">
              <span class="title-bar" />实时告警
              <span class="alarm-badge">{{ alarmList.length }}</span>
            </div>
            <div class="card-body">
              <div ref="alarmScroll" class="alarm-scroll-wrapper" @mouseenter="pauseScroll" @mouseleave="resumeScroll">
                <div class="alarm-scroll-content" :style="{ transform: `translateY(${scrollTop}px)` }">
                  <el-tooltip
                    v-for="(alarm, index) in alarmList"
                    :key="index"
                    placement="left"
                    effect="dark"
                    :popper-class="'alarm-tooltip ' + themeClass"
                    :open-delay="200"
                  >
                    <div slot="content" class="alarm-tooltip-content">
                      <div class="alarm-tip-row"><span class="alarm-tip-label">设备：</span>{{ alarm.device }}</div>
                      <div class="alarm-tip-row"><span class="alarm-tip-label">位置：</span>{{ alarm.location }}</div>
                      <div class="alarm-tip-row"><span class="alarm-tip-label">状态：</span>{{ alarm.status }}</div>
                      <div class="alarm-tip-row"><span class="alarm-tip-label">时间：</span>{{ alarm.createTime }}</div>
                      <div class="alarm-tip-remark">
                        <p v-for="(line, i) in alarm.remark" :key="i">{{ line }}</p>
                      </div>
                    </div>
                    <div
                      class="alarm-item"
                      :class="['alarm-level-' + alarm.level, { 'alarm-item-hover': hoverIndex === index }]"
                      @mouseenter="hoverIndex = index"
                      @mouseleave="hoverIndex = -1"
                    >
                      <span class="alarm-left">
                        <span class="alarm-level-tag">{{ alarm.levelText }}</span>
                        <span class="alarm-time">{{ alarm.time }}</span>
                        <span class="alarm-device">{{ alarm.device }}</span>
                      </span>
                      <span class="alarm-content">{{ alarm.content }}</span>
                    </div>
                  </el-tooltip>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 右列第2格：告警统计 -->
        <div class="grid-cell cell-r2">
          <div class="panel-card">
            <div class="card-title"><span class="title-bar" />告警统计
              <span class="alarm-sub">今日 {{ stats.alarmToday }} · 待确认 {{ stats.alarmUnconfirmed }}</span>
            </div>
            <div class="card-body">
              <div ref="alarmChart" class="chart-container" />
            </div>
          </div>
        </div>

        <!-- 右列第3格：7日告警趋势 -->
        <div class="grid-cell cell-r3">
          <div class="panel-card">
            <div class="card-title"><span class="title-bar" />告警趋势(7天)</div>
            <div class="card-body">
              <div ref="alarmTrendChartSide" class="chart-container" />
            </div>
          </div>
        </div>
      </div>

      <!-- 底部面板 -->
      <div class="screen-footer">
        <div class="footer-card">
          <div class="card-title"><span class="title-bar" />每日设备新增(30天)</div>
          <div class="card-body">
            <div ref="deviceDailyChart" class="chart-container" />
          </div>
        </div>
        <div class="footer-card">
          <div class="card-title"><span class="title-bar" />设备地区分布</div>
          <div class="card-body">
            <div ref="areaChart" class="chart-container" />
          </div>
        </div>
        <div class="footer-card">
          <div class="card-title"><span class="title-bar" />消息上报统计(7天)</div>
          <div class="card-body">
            <div ref="messageTrendChart" class="chart-container" />
          </div>
        </div>
      </div>
    </div>

    <!-- 项目选择弹窗 -->
    <el-dialog title="选择项目" :visible.sync="openSelector" append-to-body width="700px" :custom-class="'screen-project-dialog ' + themeClass">
      <TableSelect table="project" :column="projectColumn" @selectDone="selectProjectDone" />
    </el-dialog>
  </div>
</template>

<script>
import '@/assets/digit.scss'
import echarts from 'echarts'
import 'echarts/theme/macarons'
import screenfull from 'screenfull'
import { AMapManager } from 'vue-amap'
import { get_dashboard_info } from '@/api/iot/metrics'
import { getObject, queryDevStatus } from '@/api/iot/table'
import { mapInit } from '@/api/iot/system'
import TableSelect from '@/components/TableSelect/index.vue'
import { projectColumns } from '@/components/TableSelect/presetColumns'
import dayjs from 'dayjs'
import { amapStyle } from '@/utils/builtinThemes'

const amapManager = new AMapManager()

export default {
  name: 'DashboardScreen',
  components: { TableSelect },
  data() {
    return {
      amapManager,
      zoom: 5,
      mapCenter: [116.397428, 39.90923],
      mapPlugins: ['ToolBar'],
      now: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      isFullscreen: false,
      openSelector: false,
      project: null,
      // 大屏选项目只按项目名称搜索，不提供公司搜索
      projectColumn: projectColumns({ searchCompany: false }),
      stats: {
        deviceOnline: 0,
        deviceTotal: 0,
        deviceOffline: 0,
        productTotal: 0,
        onlineRate: 0,
        todayNew: 0,
        alarmToday: 0,
        alarmUnconfirmed: 0
      },
      refreshTimer: null,
      deviceMarkers: [],
      alarmList: [],
      scrollTop: 0,
      scrollTimer: null,
      chartInstances: [],
      mapReady: false,
      hoverMarker: null,
      showInfoWindow: false,
      hoverIndex: -1,
      infoWindowEvents: {}
    }
  },
  computed: {
    themeClass() {
      const t = this.$store.state.settings.sideTheme
      return t ? `screen-${t}` : 'screen-theme-blue'
    },
    // 地图样式跟随主题：明亮白用亮色地图，其余用深色地图（均为高德官方内置样式）
    mapStyle() {
      return amapStyle(this.$store.state.settings.sideTheme, { screen: true })
    },
    projectTitle() {
      if (this.project) return this.project.title
      const siteInfo = this.$store.state.settings.siteInfo
      return (siteInfo && siteInfo.site_title) || 'IoT 数据监控平台'
    }
  },
  created() {
    this.startClock()
    this.infoWindowEvents = {
      close: () => {
        this.showInfoWindow = false
      }
    }
  },
  mounted() {
    this.$nextTick(() => {
      this.initCharts()
    })
    window.addEventListener('resize', this.handleResize)
    if (screenfull.isEnabled) {
      screenfull.on('change', this.fullscreenChange)
    }
    this.initMap()
    // 从项目进入时默认展示当前项目，标题栏仍可切换
    this.$store.dispatch('settings/ResolveProject').then((current) => {
      if (current && !this.project) this.project = current
    }).finally(() => {
      if (this._isDestroyed) return
      this.fetchData()
      this.refreshTimer = setInterval(this.fetchData, 60 * 1000)
    })
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.handleResize)
    if (screenfull.isEnabled) {
      screenfull.off('change', this.fullscreenChange)
    }
    clearInterval(this.clockTimer)
    clearInterval(this.scrollTimer)
    clearInterval(this.refreshTimer)
    this.chartInstances.forEach((c) => c && c.dispose())
  },
  watch: {
    // 主题切换：图表按新主题重建并重新取数；地图按新样式重建
    '$store.state.settings.sideTheme'() {
      this.$nextTick(() => {
        setTimeout(() => {
          this.initCharts()
          this.fetchData()
        }, 60)
      })
      // 重建地图以应用新的 map-style（vue-amap 仅在创建时读取样式）
      if (this.mapReady) {
        this.mapReady = false
        this.$nextTick(() => {
          this.mapReady = true
          this.$nextTick(() => { this.fitMapView() })
        })
      }
    }
  },
  methods: {
    markerEvents(marker) {
      const self = this
      return {
        mouseover() {
          self.hoverMarker = { ...marker, location: '', online: -1 }
          self.showInfoWindow = true
          if (marker.deviceId) {
            getObject('device', marker.deviceId).then((res) => {
              if (res.code === 200 && res.data) {
                self.hoverMarker = {
                  ...self.hoverMarker,
                  name: res.data.name || marker.name,
                  location: res.data.location || ''
                }
              }
            })
          }
          if (marker.addr) {
            queryDevStatus(marker.addr).then((statusRes) => {
              if (statusRes.code === 200 && statusRes.data && statusRes.data.length) {
                self.hoverMarker = {
                  ...self.hoverMarker,
                  online: statusRes.data[0].online
                }
              } else {
                self.hoverMarker = { ...self.hoverMarker, online: 0 }
              }
            })
          }
        },
        mouseout() {
          self.showInfoWindow = false
        }
      }
    },

    startClock() {
      this.clockTimer = setInterval(() => {
        this.now = dayjs().format('YYYY-MM-DD HH:mm:ss')
      }, 1000)
    },

    initMap() {
      const siteInfo = this.$store.state.settings.siteInfo
      if (siteInfo) {
        mapInit(this)
        this.mapReady = true
      } else {
        const unwatch = this.$watch(
          () => this.$store.state.settings.siteInfo,
          (val) => {
            if (val) {
              mapInit(this)
              this.mapReady = true
              unwatch()
            }
          }
        )
      }
    },

    handleResize() {
      this.chartInstances.forEach((c) => c && c.resize())
    },

    toggleFullscreen() {
      if (!screenfull.isEnabled) {
        this.$message.warning('当前浏览器不支持全屏')
        return
      }
      screenfull.toggle(this.$el)
    },

    fullscreenChange() {
      this.isFullscreen = screenfull.isFullscreen
      this.$nextTick(() => this.handleResize())
    },

    handleSelectProject() {
      this.openSelector = true
    },

    selectProjectDone(project) {
      this.openSelector = false
      if (project) {
        this.project = project
      } else {
        this.project = null
      }
      this.fetchData()
    },

    fetchData() {
      const params = {}
      if (this.project) {
        params.project = this.project.name
      }
      get_dashboard_info(params).then((res) => {
        if (res.code === 200 && res.data) {
          const data = res.data
          // 设备、产品统计
          if (data.device) {
            this.stats.deviceTotal = data.device.all_device || 0
            this.stats.deviceOnline = data.device.online_device || 0
            this.stats.deviceOffline = data.device.offline_device || 0
            this.stats.onlineRate = data.device.online_rate || 0
            this.stats.todayNew = data.device.today_new || 0
          }
          if (data.product) {
            this.stats.productTotal = data.product.all_product || 0
          }
          this.applyAlarm(data.alarm)
          // 实时告警列表
          if (data.recentAlarms) {
            const levelMap = { '1': 'high', '2': 'medium', '3': 'low' }
            const levelTextMap = { '1': '紧急', '2': '警告', '3': '提示' }
            this.alarmList = data.recentAlarms.map((item) => {
              let device = ''
              let location = ''
              let status = ''
              let remark = []
              try {
                const parsed = JSON.parse((item.content || '').replace(/[\r|\n|\t]/g, '|'))
                device = parsed.device || ''
                location = parsed.location || ''
                status = parsed.status || ''
                remark = parsed.remark ? parsed.remark.split('|') : []
              } catch (e) {}
              return {
                time: item.create_time ? dayjs(item.create_time).format('M/D HH:mm') : '',
                createTime: item.create_time ? dayjs(item.create_time).format('YYYY-MM-DD HH:mm:ss') : '',
                level: levelMap[item.level] || 'low',
                levelText: levelTextMap[item.level] || '提示',
                content: item.title || '',
                device,
                location,
                status,
                remark
              }
            })
            this.scrollTop = 0
            clearInterval(this.scrollTimer)
            this.startAlarmScroll()
          }
          // 设备地图
          if (data.deviceMap) {
            this.deviceMarkers = data.deviceMap
              .filter((d) => d.lng && d.lat)
              .map((d) => ({
                id: d.addr,
                deviceId: d.id || '',
                addr: d.addr,
                name: d.name,
                position: [d.lng, d.lat]
              }))
            this.fitMapView()
          }
          this.applyDeviceDaily(data.deviceDaily)
          this.applyAlarmDaily(data.alarmDaily)
          this.applyProductDist(data.productDist)
          this.applyAreaDist(data.areaDist)
          this.applyDeviceTrend(data.onlineTrend)
          this.applyMessageDaily(data.messageDaily)
        }
      }).catch(() => {})
    },

    fitMapView() {
      if (!this.deviceMarkers.length) return
      if (this.deviceMarkers.length === 1) {
        this.mapCenter = this.deviceMarkers[0].position
        this.zoom = 14
        return
      }
      const lngs = this.deviceMarkers.map((m) => m.position[0])
      const lats = this.deviceMarkers.map((m) => m.position[1])
      const minLng = Math.min(...lngs)
      const maxLng = Math.max(...lngs)
      const minLat = Math.min(...lats)
      const maxLat = Math.max(...lats)
      this.mapCenter = [(minLng + maxLng) / 2, (minLat + maxLat) / 2]
      const lngDiff = maxLng - minLng
      const latDiff = maxLat - minLat
      const maxDiff = Math.max(lngDiff, latDiff)
      if (maxDiff > 20) this.zoom = 4
      else if (maxDiff > 10) this.zoom = 5
      else if (maxDiff > 5) this.zoom = 6
      else if (maxDiff > 2) this.zoom = 7
      else if (maxDiff > 1) this.zoom = 8
      else if (maxDiff > 0.5) this.zoom = 10
      else if (maxDiff > 0.1) this.zoom = 12
      else this.zoom = 14
    },

    startAlarmScroll() {
      if (!this.alarmList.length) return
      const itemHeight = 36
      const totalHeight = this.alarmList.length * itemHeight
      if (totalHeight <= 0) return
      this.scrollTimer = setInterval(() => {
        this.scrollTop -= 1
        if (Math.abs(this.scrollTop) >= totalHeight / 2) {
          this.scrollTop = 0
        }
      }, 50)
    },

    pauseScroll() {
      clearInterval(this.scrollTimer)
    },

    resumeScroll() {
      this.hoverIndex = -1
      this.startAlarmScroll()
    },

    // 读取当前主题的 CSS 变量，供 ECharts 使用（跟随主题切换）
    themePalette() {
      const el = this.$el && this.$el.querySelector ? this.$el.querySelector('.dashboard-screen') || this.$el : document.querySelector('.dashboard-screen')
      const cs = el ? getComputedStyle(el) : null
      const get = (name, fallback) => {
        const v = cs && cs.getPropertyValue(name)
        return (v && v.trim()) || fallback
      }
      const accentRgb = get('--sc-accent-rgb', '34, 211, 238')
      const accent = get('--sc-accent', '#22d3ee')
      const accent2Rgb = get('--sc-accent-2-rgb', '59, 130, 246')
      const accent2 = get('--sc-accent-2', '#3b82f6')
      return {
        accent,
        accentRgb,
        accent2,
        accent2Rgb,
        dim: get('--sc-text-dim-color', '#8bb4d8'),
        axis: `rgba(${accentRgb}, 0.25)`,
        split: `rgba(${accentRgb}, 0.07)`,
        areaTop: `rgba(${accentRgb}, 0.18)`,
        areaBottom: `rgba(${accentRgb}, 0)`,
      }
    },

    initCharts() {
      // 先销毁旧实例（主题切换重渲染时复用）
      if (this.chartInstances && this.chartInstances.length) {
        this.chartInstances.forEach(c => { try { c.dispose() } catch (e) { /* noop */ } })
      }
      this.chartInstances = []
      this.initDeviceTrendChart()
      this.initAlarmChart()
      this.initProductChart()
      this.initDeviceDailyChart()
      this.initAlarmTrendChart()
      this.initAreaChart()
      this.initMessageTrendChart()
    },

    // ---------- 图表：构建 ----------
    mountChart(key, ref) {
      const el = this.$refs[ref]
      if (!el) return null
      const chart = echarts.init(el)
      this._charts = this._charts || {}
      this._charts[key] = chart
      this.chartInstances.push(chart)
      return chart
    },

    // 类目轴 + 数值轴的通用配置
    axisChartOption(p, grid) {
      return {
        tooltip: { trigger: 'axis' },
        grid: Object.assign({ top: 15, right: 10, bottom: 24, left: 42 }, grid),
        xAxis: {
          type: 'category',
          data: [],
          axisLabel: { color: p.dim, fontSize: 10 },
          axisLine: { lineStyle: { color: p.axis }}
        },
        yAxis: {
          type: 'value',
          minInterval: 1,
          axisLabel: { color: p.dim, fontSize: 10 },
          splitLine: { lineStyle: { color: p.split }},
          axisLine: { lineStyle: { color: p.axis }}
        },
        series: []
      }
    },

    barSeries(p, name, data, extra) {
      return Object.assign({
        name,
        type: 'bar',
        barWidth: '50%',
        itemStyle: {
          borderRadius: [4, 4, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: p.accent },
            { offset: 1, color: `rgba(${p.accentRgb}, 0.35)` }
          ])
        },
        data
      }, extra)
    },

    lineSeries(p, name, data, color, rgb) {
      return {
        name,
        type: 'line',
        smooth: true,
        showSymbol: false,
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: `rgba(${rgb}, 0.18)` },
            { offset: 1, color: `rgba(${rgb}, 0)` }
          ])
        },
        lineStyle: { color, width: 2 },
        itemStyle: { color },
        data
      }
    },

    initDeviceTrendChart() {
      const chart = this.mountChart('deviceTrend', 'deviceTrendChart')
      if (!chart) return
      const p = this.themePalette()
      const opt = this.axisChartOption(p, { left: 38 })
      opt.xAxis.boundaryGap = false
      opt.series = [this.lineSeries(p, '在线设备', [], p.accent, p.accentRgb)]
      chart.setOption(opt)
    },

    initAlarmChart() {
      const chart = this.mountChart('alarm', 'alarmChart')
      if (!chart) return
      const p = this.themePalette()
      chart.setOption({
        tooltip: { trigger: 'item' },
        legend: { bottom: 0, textStyle: { color: p.dim, fontSize: 10 }},
        series: [{
          type: 'pie',
          radius: ['42%', '66%'],
          center: ['50%', '45%'],
          avoidLabelOverlap: true,
          itemStyle: { borderColor: 'rgba(0,0,0,0.25)', borderWidth: 2 },
          label: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 6,
            itemStyle: {}
          },
          data: []
        }]
      })
    },

    initProductChart() {
      const chart = this.mountChart('product', 'productChart')
      if (!chart) return
      const p = this.themePalette()
      const opt = this.axisChartOption(p, { bottom: 22, left: 38, top: 12 })
      opt.xAxis.axisLabel = { color: p.dim, fontSize: 10, interval: 'auto', margin: 8, formatter: this.shortLabel }
      opt.series = [this.barSeries(p, '设备数', [], { barWidth: '45%' })]
      chart.setOption(opt)
    },

    initDeviceDailyChart() {
      const chart = this.mountChart('deviceDaily', 'deviceDailyChart')
      if (!chart) return
      const p = this.themePalette()
      const opt = this.axisChartOption(p, { left: 38 })
      opt.series = [this.barSeries(p, '新增设备', [])]
      chart.setOption(opt)
    },

    initAlarmTrendChart() {
      const chart = this.mountChart('alarmTrend', 'alarmTrendChartSide')
      if (!chart) return
      const p = this.themePalette()
      const opt = this.axisChartOption(p, { left: 38 })
      const levels = [['紧急', '#ff3b30'], ['警告', '#ff9f0a'], ['提示', p.accent]]
      opt.series = levels.map(([name, color]) => ({
        name, type: 'bar', stack: 'alarm', itemStyle: { color }, data: []
      }))
      chart.setOption(opt)
    },

    initAreaChart() {
      const chart = this.mountChart('area', 'areaChart')
      if (!chart) return
      const p = this.themePalette()
      const opt = this.axisChartOption(p, { left: 38 })
      opt.xAxis.axisLabel = { color: p.dim, fontSize: 10, interval: 'auto', margin: 8, formatter: this.shortLabel }
      opt.series = [this.barSeries(p, '设备数', [], { itemStyle: { borderRadius: [4, 4, 0, 0], color: p.accent2 }})]
      chart.setOption(opt)
    },

    initMessageTrendChart() {
      const chart = this.mountChart('messageTrend', 'messageTrendChart')
      if (!chart) return
      const p = this.themePalette()
      const opt = this.axisChartOption(p)
      opt.series = [this.lineSeries(p, '上报消息数', [], p.accent2, p.accent2Rgb)]
      chart.setOption(opt)
    },

    // ---------- 图表：填充 ----------
    shortLabel(v) {
      return v && v.length > 4 ? v.slice(0, 4) + '…' : v
    },

    // 近 n 天（含今天），元素为 dayjs 对象
    lastDays(n) {
      return Array.from({ length: n }, (_, i) => dayjs().subtract(n - 1 - i, 'day'))
    },

    // 没有数据时在图表中央显示提示
    setEmpty(key, empty, text) {
      const chart = this._charts && this._charts[key]
      if (!chart) return
      chart.setOption({
        title: {
          show: empty,
          text: text || '暂无数据',
          left: 'center',
          top: 'middle',
          textStyle: { color: this.themePalette().dim, fontSize: 12, fontWeight: 'normal' }
        }
      })
    },

    // rows 为 null 表示指标不可用，为空数组表示没有数据
    applyDeviceTrend(rows) {
      const chart = this._charts && this._charts.deviceTrend
      if (!chart) return
      const list = rows || []
      chart.setOption({
        xAxis: { data: list.map((r) => dayjs(r.time).format('HH:mm')) },
        series: [{ data: list.map((r) => r.online_device) }]
      })
      this.setEmpty('deviceTrend', !list.length, rows ? '暂无数据' : '该项目暂无在线趋势')
    },

    applyAlarm(alarm) {
      const detail = (alarm && alarm.detail) || []
      this.stats.alarmToday = (alarm && alarm.today) || 0
      this.stats.alarmUnconfirmed = (alarm && alarm.unconfirmed) || 0
      const chart = this._charts && this._charts.alarm
      if (!chart) return
      const nameMap = { '1': '紧急', '2': '警告', '3': '提示' }
      const accent = this.themePalette().accent
      const colorMap = { '1': '#ff3b30', '2': '#ff9f0a', '3': accent }
      chart.setOption({
        series: [{
          data: detail.map((item) => ({
            value: item.count,
            name: nameMap[item.level] || item.level,
            itemStyle: { color: colorMap[item.level] || accent }
          }))
        }]
      })
      this.setEmpty('alarm', !detail.length)
    },

    applyAlarmDaily(rows) {
      const chart = this._charts && this._charts.alarmTrend
      if (!chart) return
      const days = this.lastDays(7)
      const map = {}
      ;(rows || []).forEach((r) => { map[`${r.date}|${r.level}`] = r.count })
      chart.setOption({
        xAxis: { data: days.map((d) => d.format('MM-DD')) },
        series: ['1', '2', '3'].map((level) => ({
          data: days.map((d) => map[`${d.format('YYYY-MM-DD')}|${level}`] || 0)
        }))
      })
      this.setEmpty('alarmTrend', !(rows && rows.length))
    },

    applyProductDist(rows) {
      const chart = this._charts && this._charts.product
      if (!chart) return
      const list = rows || []
      chart.setOption({
        xAxis: { data: list.map((r) => r.name) },
        series: [{ data: list.map((r) => r.count) }]
      })
      this.setEmpty('product', !list.length)
    },

    applyDeviceDaily(rows) {
      const chart = this._charts && this._charts.deviceDaily
      if (!chart) return
      const days = this.lastDays(30)
      const map = {}
      ;(rows || []).forEach((r) => { map[r.date] = r.count })
      chart.setOption({
        xAxis: { data: days.map((d) => d.format('MM-DD')) },
        series: [{ data: days.map((d) => map[d.format('YYYY-MM-DD')] || 0) }]
      })
      this.setEmpty('deviceDaily', !(rows && rows.length))
    },

    applyAreaDist(rows) {
      const chart = this._charts && this._charts.area
      if (!chart) return
      const list = rows || []
      chart.setOption({
        xAxis: { data: list.map((r) => r.province) },
        series: [{ data: list.map((r) => r.count) }]
      })
      this.setEmpty('area', !list.length)
    },

    applyMessageDaily(rows) {
      const chart = this._charts && this._charts.messageTrend
      if (!chart) return
      const days = this.lastDays(7)
      const map = {}
      ;(rows || []).forEach((r) => { map[dayjs(r.time).format('YYYY-MM-DD')] = r.count })
      chart.setOption({
        xAxis: { data: days.map((d) => d.format('MM-DD')) },
        series: [{ data: days.map((d) => map[d.format('YYYY-MM-DD')] || 0) }]
      })
      this.setEmpty('messageTrend', !(rows && rows.length), rows ? '暂无数据' : '该项目暂无消息统计')
    }
  }
}
</script>

<style lang="scss" scoped>
@import "~@/assets/digit.scss";

// SCSS 变量改为引用 CSS 变量，使所有既有 $accent 用法随主题变化
$accent: var(--sc-accent);
$accent-2: var(--sc-accent-2);
$text-dim: var(--sc-text-dim-color);

.dashboard-screen {
  /* ===== 默认主题变量（科技蓝）===== */
  --sc-accent: #22d3ee;
  --sc-accent-rgb: 34, 211, 238;
  --sc-accent-2: #3b82f6;
  --sc-accent-2-rgb: 59, 130, 246;
  --sc-text: #ffffff;
  --sc-text-dim-color: #8bb4d8;
  --sc-card-bg: #0f3268;
  --sc-card-border: rgba(255, 255, 255, 0.1);
  --sc-bg: #0a2a5e;
  --sc-title-color: #ffffff;
  --sc-sub-color: rgba(139, 180, 216, 0.7);
  --sc-item-bg: rgba(255, 255, 255, 0.04);
  --sc-item-border: rgba(255, 255, 255, 0.06);

  width: 100%;
  height: 100vh;
  overflow: hidden;
  position: relative;
  background: var(--sc-bg);

  &.is-fullscreen { height: 100vh; }

  /* ===== 各主题变量覆盖 ===== */
  // 深蓝青光（highway-command / night-cyan）
  &.screen-theme-dark-blue {
    --sc-accent: #2bd4ff;
    --sc-accent-rgb: 43, 212, 255;
    --sc-accent-2: #3d7bff;
    --sc-accent-2-rgb: 61, 123, 255;
    --sc-text: #dce6ff;
    --sc-text-dim-color: #99acd6;
    --sc-bg: #060b1a;
    --sc-card-bg: #101e42;
    --sc-card-border: rgba(64, 120, 255, 0.22);
    --sc-title-color: #dce6ff;
    --sc-sub-color: rgba(153, 172, 214, 0.75);
    --sc-item-bg: rgba(61, 123, 255, 0.06);
    --sc-item-border: rgba(64, 120, 255, 0.16);
  }

  // 科技蓝（letu-smart dark）
  &.screen-theme-dark {
    --sc-accent: #3b82f6;
    --sc-accent-rgb: 59, 130, 246;
    --sc-accent-2: #22d3ee;
    --sc-accent-2-rgb: 34, 211, 238;
    --sc-text: #e9eff9;
    --sc-text-dim-color: #9fb0cc;
    --sc-sub-color: rgba(159, 176, 204, 0.75);
    --sc-card-bg: #0d1526;
    --sc-card-border: rgba(102, 146, 224, 0.22);
    --sc-title-color: #e9eff9;
    --sc-item-bg: rgba(59, 130, 246, 0.06);
    --sc-item-border: rgba(102, 146, 224, 0.16);
    --sc-bg: #050810;
  }

  // 工业青绿
  &.screen-theme-green {
    --sc-accent: #6ce9b2;
    --sc-accent-rgb: 108, 233, 178;
    --sc-accent-2: #80c9ff;
    --sc-accent-2-rgb: 128, 201, 255;
    --sc-text: #e9f8f1;
    --sc-text-dim-color: #a3c4b8;
    --sc-sub-color: rgba(163, 196, 184, 0.55);
    --sc-card-bg: #152a29;
    --sc-bg: #0d1b1b;
  }

  // 明亮蓝白（highway-command / day-blue）
  &.screen-theme-light {
    --sc-accent: #2861c4;
    --sc-accent-rgb: 40, 97, 196;
    --sc-accent-2: #086c9c;
    --sc-accent-2-rgb: 8, 108, 156;
    --sc-text: #193351;
    --sc-text-dim-color: #516985;
    --sc-title-color: #193351;
    --sc-sub-color: #516985;
    --sc-card-bg: #ffffff;
    --sc-card-border: #cbd9ed;
    --sc-bg: #f2f6fc;
    --sc-item-bg: rgba(40, 97, 196, 0.06);
    --sc-item-border: #cbd9ed;
  }
}

.screen-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 16px;
  position: relative;
  z-index: 1;
  // 非全屏时可用高度变小：内容保持最小尺寸，放不下就纵向滚动，而不是互相挤压
  overflow-y: auto;
  overflow-x: hidden;
}

/* ===================== 顶部标题栏 ===================== */
.screen-header {
  position: relative;
  display: flex;
  align-items: center;
  height: 66px;
  flex-shrink: 0;
  padding: 0 24px;

  // 底部分隔线
  &::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 1px;
    background: var(--sc-card-border);
  }

  .header-left {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;

    .clock-icon {
      color: $accent;
      font-size: 18px;
    }
    .datetime {
      color: var(--sc-text);
      font-size: 18px;
      font-family: "electronicFont";
    }
  }

  .header-center {
    flex: 2;
    text-align: center;

    .main-title {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      margin: 0;
      cursor: pointer;
      font-size: 28px;
      font-weight: 500;
      letter-spacing: 0.04em;
      color: var(--sc-title-color);
      transition: color 0.15s ease;

      &:hover { color: $accent; }
      .title-caret {
        color: $accent;
        font-size: 18px;
      }
    }

    .title-sub {
      margin-top: 2px;
      font-size: 12px;
      letter-spacing: 0.04em;
      color: var(--sc-sub-color);
    }
  }

  .header-right {
    flex: 1;
    text-align: right;
    .fullscreen-btn {
      color: var(--sc-text);
      font-size: 14px;
      padding: 6px 16px;
      border: 1px solid var(--sc-card-border);
      border-radius: 8px;
      transition: color 0.15s ease, border-color 0.15s ease, background-color 0.15s ease;
      &:hover {
        color: var(--sc-accent);
        border-color: var(--sc-accent);
      }
      i { margin-right: 4px; }
    }
  }
}

/* ===================== 主体 ===================== */
.screen-body {
  flex: 1;
  display: grid;
  grid-template-columns: 25% 1fr 25%;
  grid-template-rows: repeat(3, minmax(168px, 1fr));
  grid-template-areas:
    "l1 center r1"
    "l2 center r2"
    "l3 center r3";
  gap: 16px;
  margin-top: 16px;
  min-height: 536px;
}

/* 网格格子：每个格子固定占一个区域，内部卡片铺满 */
.grid-cell {
  min-height: 0;
  min-width: 0;
  display: flex;
}

.cell-l1 { grid-area: l1; }
.cell-l2 { grid-area: l2; }
.cell-l3 { grid-area: l3; }
.cell-r1 { grid-area: r1; }
.cell-r2 { grid-area: r2; }
.cell-r3 { grid-area: r3; }
.cell-center { grid-area: center; }

/* 格子内卡片铺满整个格子 */
.grid-cell > .panel-card {
  flex: 1;
  min-height: 0;
  min-width: 0;
}

/* 占位内容样式（已废弃，保留选择器避免编译告警） */
.cell-placeholder {
  display: none;
}

/* ===================== 卡片 ===================== */
.panel-card,
.footer-card {
  background: var(--sc-card-bg);
  border: 1px solid var(--sc-card-border);
  border-radius: 12px;
  position: relative;
  display: flex;
  flex-direction: column;
}

.panel-card {
  &.flex-1,
  &.full-height {
    flex: 1;
    min-height: 0;
  }
}

.card-title {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  line-height: 24px;
  font-size: 15px;
  font-weight: 500;
  color: var(--sc-text);
  border-bottom: 1px solid var(--sc-card-border);
  flex-shrink: 0;

  .title-bar {
    display: inline-block;
    width: 3px;
    height: 14px;
    margin-right: 8px;
    border-radius: 2px;
    background: $accent;
  }

  .alarm-sub {
    margin-left: 10px;
    font-size: 11px;
    font-weight: 400;
    letter-spacing: 0;
    color: var(--sc-text-dim-color);
  }

  .alarm-badge {
    background: #ff3b30;
    color: #fff;
    font-size: 12px;
    padding: 0 8px;
    border-radius: 10px;
    margin-left: 8px;
    font-variant-numeric: tabular-nums;
  }
}

.card-body {
  flex: 1;
  padding: 10px;
  min-height: 0;
  position: relative;
  overflow: hidden;

  // stat-grid 容器：不裁剪，给 grid 行足够空间伸展
  &.stat-body {
    overflow: visible;
    padding: 8px;
    display: flex;
    flex-direction: column;
  }
}

/* ===================== 统计卡片 ===================== */
.stat-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 8px;
  padding: 0;
  flex: 1;               // 在 .stat-body（flex容器）中填满高度
  min-height: 0;
  box-sizing: border-box;

  // 4指标合一：略微收紧 gap
  &.stat-grid-4 {
    gap: 6px;
  }
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: var(--sc-item-bg);
  border: 1px solid var(--sc-item-border);
  min-height: 0;        // 允许在 grid 行里自由收缩
  overflow: hidden;

  .stat-info {
    min-width: 0;
    flex: 1;
  }

  .stat-info {
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .stat-value {
    font-size: clamp(18px, 3vh, 26px);
    line-height: 1.15;
    font-family: "electronicFont";
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;

    &.online { color: #34c759; }
    &.total { color: $accent; }
    &.offline { color: var(--sc-text-dim-color); }
    &.product { color: var(--sc-text); }
  }

  .stat-label {
    color: var(--sc-text-dim-color);
    font-size: 12px;
    line-height: 16px;
    margin-top: 2px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

// stat-grid-4 场景下字号进一步压缩，防止小屏被截
.stat-grid-4 .stat-item {
  padding: 4px 8px;
  gap: 8px;

  .stat-value {
    font-size: clamp(16px, 2.6vh, 22px);
  }

  .stat-label {
    font-size: 11px;
    line-height: 14px;
    margin-top: 0;
  }
}

.chart-container {
  width: 100%;
  height: 100%;
}

.map-body {
  padding: 0;
  overflow: hidden;
  border-radius: 0 0 10px 10px;
}

.amap-wrapper {
  width: 100%;
  height: 100%;
  min-height: 200px;
}

/* ===================== 告警滚动列表 ===================== */
.alarm-scroll-wrapper {
  height: 100%;
  overflow: hidden;
}

.alarm-scroll-content {
  transition: transform 0.1s linear;
}

.alarm-item {
  display: flex;
  align-items: center;
  padding: 6px 10px;
  margin-bottom: 2px;
  border-radius: 6px;
  font-size: 12px;
  height: 36px;
  box-sizing: border-box;
  transition: background 0.2s;

  .alarm-left {
    display: flex;
    align-items: center;
    flex-shrink: 0;
  }

  .alarm-time {
    color: $text-dim;
    margin-right: 8px;
    flex-shrink: 0;
    width: 75px;
    font-size: 13px;
  }

  .alarm-device {
    color: $accent;
    margin-right: 8px;
    flex-shrink: 0;
    width: 80px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .alarm-level-tag {
    padding: 1px 6px;
    border-radius: 3px;
    margin-right: 8px;
    flex-shrink: 0;
    font-size: 11px;
  }

  .alarm-content {
    color: #c0d8ef;
    flex: 1;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &.alarm-level-high {
    .alarm-level-tag {
      background: rgba(245, 108, 108, 0.2);
      color: #ff8a8a;
      border: 1px solid rgba(245, 108, 108, 0.4);
    }
  }

  &.alarm-level-medium {
    .alarm-level-tag {
      background: rgba(230, 162, 60, 0.2);
      color: #ffcc7a;
      border: 1px solid rgba(230, 162, 60, 0.4);
    }
  }

  &.alarm-level-low {
    .alarm-level-tag {
      background: rgba(64, 158, 255, 0.2);
      color: #7cc0ff;
      border: 1px solid rgba(64, 158, 255, 0.4);
    }
  }

  &.alarm-item-hover {
    background: rgba(var(--sc-accent-rgb), 0.1);
  }
}

/* ===================== 底部 ===================== */
.screen-footer {
  display: flex;
  gap: 16px;
  margin-top: 16px;
  height: clamp(168px, 22vh, 208px);
  flex-shrink: 0;

  .footer-card {
    flex: 1;

    .card-title {
      padding: 8px 14px;
    }

    .card-body {
      flex: 1;
      min-height: 0;
    }
  }
}
</style>

<style lang="scss">
/* ============================================================
   弹出层主题变量（--sp-*）
   告警提示、选择项目弹窗都挂在 body 下，取不到 .dashboard-screen 上的变量，
   所以按主题 class（screen-theme-*）在各自根节点上单独声明一份。
   地图信息窗在大大屏内部，直接共用 .dashboard-screen 上的这份。
   ============================================================ */
@mixin sp-vars($bg, $text, $dim, $accent, $accent-rgb, $ink, $dark: true) {
  --sp-bg: #{$bg};
  --sp-text: #{$text};
  --sp-dim: #{$dim};
  --sp-accent: #{$accent};
  --sp-accent-rgb: #{$accent-rgb};
  --sp-accent-ink: #{$ink};
  @if $dark {
    --sp-border: rgba(255, 255, 255, 0.14);
    --sp-line: rgba(255, 255, 255, 0.1);
    --sp-th-bg: rgba(255, 255, 255, 0.05);
    --sp-hover: rgba(255, 255, 255, 0.07);
    --sp-input-bg: rgba(255, 255, 255, 0.06);
    --sp-shadow: 0 8px 32px rgba(0, 0, 0, 0.5);
  } @else {
    --sp-border: rgba(0, 0, 0, 0.1);
    --sp-line: rgba(0, 0, 0, 0.08);
    --sp-th-bg: #f5f5f7;
    --sp-hover: rgba(0, 0, 0, 0.04);
    --sp-input-bg: #ffffff;
    --sp-shadow: 0 8px 32px rgba(0, 0, 0, 0.14);
  }
}

.dashboard-screen,
.alarm-tooltip,
.screen-project-dialog {
  &.screen-theme-blue { @include sp-vars(#0f3268, #e6f3ff, #8bb4d8, #22d3ee, '34, 211, 238', #04121f); }
  &.screen-theme-dark-blue { @include sp-vars(#101e42, #dce6ff, #99acd6, #2bd4ff, '43, 212, 255', #060b1a); }
  &.screen-theme-dark { @include sp-vars(#0d1526, #e9eff9, #9fb0cc, #3b82f6, '59, 130, 246', #050810); }
  &.screen-theme-green { @include sp-vars(#0d1b1b, #e9f8f1, #a3c4b8, #6ce9b2, '108, 233, 178', #07120f); }
  &.screen-theme-light { @include sp-vars(#ffffff, #193351, #516985, #2861c4, '40, 97, 196', #f2f6fc, false); }
}

/* ---------- 地图标记信息窗 ---------- */
.marker-tip {
  background: var(--sp-bg, #0f3268);
  border: 1px solid var(--sp-border, rgba(255, 255, 255, 0.14));
  border-radius: 8px;
  padding: 8px 12px;
  color: var(--sp-text, #fff);
  font-size: 12px;
  white-space: nowrap;
  box-shadow: var(--sp-shadow, 0 8px 32px rgba(0, 0, 0, 0.5));

  .marker-tip-name {
    font-size: 13px;
    font-weight: 500;
    margin-bottom: 4px;
    color: var(--sp-accent, #22d3ee);
  }

  .marker-tip-info {
    color: var(--sp-dim, rgba(255, 255, 255, 0.8));
    line-height: 20px;
  }

  .status-online { color: #34c759; }
  .status-offline { color: #ff3b30; }
}

/* ---------- 实时告警悬浮提示 ---------- */
.alarm-tooltip.el-tooltip__popper {
  background: var(--sp-bg) !important;
  border: 1px solid var(--sp-border) !important;
  border-radius: 8px;
  box-shadow: var(--sp-shadow);
  max-width: 320px;
  width: 320px;

  &[x-placement^=left] .popper__arrow {
    border-left-color: var(--sp-border) !important;
    &::after { border-left-color: var(--sp-bg) !important; }
  }
  &[x-placement^=right] .popper__arrow {
    border-right-color: var(--sp-border) !important;
    &::after { border-right-color: var(--sp-bg) !important; }
  }
  &[x-placement^=top] .popper__arrow {
    border-top-color: var(--sp-border) !important;
    &::after { border-top-color: var(--sp-bg) !important; }
  }
  &[x-placement^=bottom] .popper__arrow {
    border-bottom-color: var(--sp-border) !important;
    &::after { border-bottom-color: var(--sp-bg) !important; }
  }

  .alarm-tooltip-content {
    white-space: pre-wrap;
    word-break: break-all;
    line-height: 20px;
    color: var(--sp-text);
    font-size: 12px;
    padding: 4px;

    .alarm-tip-row {
      margin-bottom: 8px;
      border-bottom: 1px solid var(--sp-line);
      padding-bottom: 4px;
    }

    .alarm-tip-label {
      font-weight: 500;
      color: var(--sp-dim);
    }

    .alarm-tip-remark {
      padding: 4px 0;
      color: var(--sp-dim);
      p {
        margin: 0;
        padding: 2px 0;
      }
    }
  }
}

/* ---------- 「选择项目」弹窗（custom-class 隔离，全部走 --sp-* 变量） ---------- */
.screen-project-dialog {
  background: var(--sp-bg);
  border: 1px solid var(--sp-border);
  border-radius: 12px;
  box-shadow: var(--sp-shadow);

  .el-dialog__header {
    border-bottom: 1px solid var(--sp-line);
    padding: 16px 20px;

    .el-dialog__title {
      color: var(--sp-text);
      font-size: 16px;
      font-weight: 500;
    }
    .el-dialog__headerbtn .el-dialog__close { color: var(--sp-dim); }
    .el-dialog__headerbtn:hover .el-dialog__close { color: var(--sp-accent); }
  }

  .el-dialog__body {
    padding: 16px 20px 20px;
    color: var(--sp-text);
  }

  .el-input__inner {
    background: var(--sp-input-bg);
    border: 1px solid var(--sp-border);
    color: var(--sp-text);
    &::placeholder { color: var(--sp-dim); }
    &:focus { border-color: var(--sp-accent); }
  }
  .el-input__icon { color: var(--sp-dim); }

  .el-button--primary {
    background: var(--sp-accent);
    border-color: var(--sp-accent);
    color: var(--sp-accent-ink);
    font-weight: 500;
  }
  .el-button--text { color: var(--sp-accent); }

  .el-table,
  .el-table__expanded-cell,
  .el-table__body-wrapper,
  .el-table__header-wrapper,
  .el-table__footer-wrapper,
  .el-table__body,
  .el-table__header,
  .el-table th.el-table__cell,
  .el-table tr,
  .el-table td.el-table__cell {
    background: transparent !important;
    background-color: transparent !important;
    color: var(--sp-text);
  }
  .el-table thead th.el-table__cell {
    background: var(--sp-th-bg) !important;
    color: var(--sp-dim);
    font-weight: 500;
    border-bottom: 1px solid var(--sp-line);
  }
  .el-table td.el-table__cell,
  .el-table th.el-table__cell.is-leaf {
    border-bottom: 1px solid var(--sp-line);
  }
  .el-table--border,
  .el-table--border .el-table__cell { border-color: var(--sp-line); }
  .el-table::before,
  .el-table--border::after { background-color: var(--sp-line); }
  .el-table--striped .el-table__body tr.el-table__row--striped td.el-table__cell {
    background: var(--sp-th-bg) !important;
  }
  .el-table__body tr:hover > td.el-table__cell {
    background: var(--sp-hover) !important;
  }
  .el-table__empty-block { background: transparent !important; }
  .el-table__empty-text { color: var(--sp-dim); }

  .pagination-container { background: transparent; }
  .el-pagination {
    color: var(--sp-dim);
    button, .el-pager li {
      background: var(--sp-input-bg);
      color: var(--sp-dim);
    }
    .el-pager li.active { color: var(--sp-accent); }
    .el-pagination__total,
    .el-pagination__jump { color: var(--sp-dim); }
  }
}
</style>

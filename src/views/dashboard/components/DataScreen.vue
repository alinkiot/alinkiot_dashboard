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
          <h1 class="main-title" :class="{ 'is-selectable': !isProjectLocked }" @click="handleSelectProject">
            <span class="title-text">{{ projectTitle }}</span>
            <i v-if="!isProjectLocked" class="el-icon-caret-bottom title-caret" />
          </h1>
        </div>
        <div class="header-right">
          <el-button type="text" class="fullscreen-btn" @click="toggleFullscreen">
            <i :class="isFullscreen ? 'el-icon-close' : 'el-icon-full-screen'" />
            {{ isFullscreen ? '退出全屏' : '全屏' }}
          </el-button>
        </div>
      </div>

      <!-- 实时告警跑马灯 -->
      <div v-if="alarmList.length" class="alarm-marquee">
        <span class="marquee-label"><i class="el-icon-bell" />实时告警</span>
        <div class="marquee-viewport">
          <div ref="marqueeTrack" class="marquee-track" :style="{ animationDuration: marqueeDuration + 's' }">
            <template v-for="n in 2">
              <span
                v-for="(alarm, index) in alarmList"
                :key="n + '-' + index"
                class="marquee-item"
                :class="'alarm-level-' + alarm.level"
                @mouseenter="showAlarmDetail(alarm, $event)"
                @mouseleave="hideAlarmDetail"
              >
                <span class="marquee-tag">{{ alarm.levelText }}</span>
                <span class="marquee-time">{{ alarm.time }}</span>
                <span v-if="alarm.device" class="marquee-device">{{ alarm.device }}</span>
                <span class="marquee-content">{{ alarm.content }}</span>
              </span>
            </template>
          </div>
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

        <!-- 左列第2格：每日活跃设备 -->
        <div class="grid-cell cell-l2">
          <div class="panel-card">
            <div class="card-title"><span class="title-bar" />每日活跃设备(7天)</div>
            <div class="card-body">
              <div ref="activeDailyChart" class="chart-container" />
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
          <div class="panel-card full-height" :class="{ 'map-expanded': mapExpanded }">
            <button
              class="map-zoom-btn"
              type="button"
              :title="mapExpanded ? '缩小' : '放大'"
              @click="toggleMapExpand"
            >
              <i :class="mapExpanded ? 'el-icon-close' : 'el-icon-full-screen'" />
            </button>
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
                  :events="mapEvents"
                >
                  <!-- 设备点由 AMap.MarkerClusterer 聚合渲染（见 renderCluster），不再逐个声明 el-amap-marker -->
                </el-amap>
              </div>
            </div>
          </div>
        </div>

        <!-- 中间列第3行：两个卡片平分 -->
        <div class="grid-cell cell-center-bottom">
          <div class="panel-card">
            <div class="card-title"><span class="title-bar" />每日设备新增(30天)</div>
            <div class="card-body">
              <div ref="deviceDailyChart" class="chart-container" />
            </div>
          </div>
          <div class="panel-card">
            <div class="card-title"><span class="title-bar" />设备地区分布</div>
            <div class="card-body">
              <div ref="areaChart" class="chart-container" />
            </div>
          </div>
        </div>

        <!-- 右列第1格：消息上报统计 -->
        <div class="grid-cell cell-r1">
          <div class="panel-card">
            <div class="card-title"><span class="title-bar" />消息上报统计(7天)</div>
            <div class="card-body">
              <div ref="messageTrendChart" class="chart-container" />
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
    </div>

    <!-- 实时告警详情：悬停横条中的告警时显示（放在组件内部，全屏下也可见） -->
    <div v-if="hoverAlarm" class="alarm-detail" :style="hoverPos">
      <div class="alarm-tip-row"><span class="alarm-tip-label">设备：</span>{{ hoverAlarm.device }}</div>
      <div class="alarm-tip-row"><span class="alarm-tip-label">位置：</span>{{ hoverAlarm.location }}</div>
      <div class="alarm-tip-row"><span class="alarm-tip-label">状态：</span>{{ hoverAlarm.status }}</div>
      <div class="alarm-tip-row"><span class="alarm-tip-label">时间：</span>{{ hoverAlarm.createTime }}</div>
      <div v-if="hoverAlarm.remark && hoverAlarm.remark.length" class="alarm-tip-remark">
        <p v-for="(line, i) in hoverAlarm.remark" :key="i">{{ line }}</p>
      </div>
    </div>

    <!-- 设备详情卡片：不用高德 InfoWindow，改用视口级浮层，彻底避开地图内外的层级/裁剪 -->
    <div
      v-if="hoverMarker && showInfoWindow && !openSelector"
      class="map-pin-float"
      :style="pinFloatStyle"
    >
      <div class="map-pin-card">
        <div class="pin-body">
          <div class="pin-head">
            <span class="pin-name">{{ hoverMarker.name || '设备位置' }}</span>
            <i class="el-icon-close pin-close" title="关闭" @click="showInfoWindow = false" />
          </div>
          <div class="pin-address">{{ hoverMarker.location || '未填写地址' }}</div>
          <div class="pin-status">
            状态：
            <span :class="hoverMarker.online === 1 ? 'status-online' : hoverMarker.online === 0 ? 'status-offline' : 'status-unknown'">
              {{ hoverMarker.online === 1 ? '在线' : hoverMarker.online === 0 ? '离线' : '查询中...' }}
            </span>
          </div>
          <div class="pin-coords" v-if="hoverMarker.position">{{ formatCoords(hoverMarker.position) }}</div>
          <div class="pin-actions" v-if="hoverMarker.deviceId">
            <el-button type="text" class="pin-detail-btn" @click="goDeviceDetail(hoverMarker)">详情</el-button>
            <el-button type="text" class="pin-detail-btn" @click="openDeviceStatus(hoverMarker)">实时状态</el-button>
          </div>
        </div>
        <span class="pin-arrow" />
      </div>
    </div>

    <!-- 项目选择弹窗 -->
    <el-dialog title="选择项目" :visible.sync="openSelector" :append-to-body="!isFullscreen" :modal-append-to-body="!isFullscreen" width="700px" :custom-class="'screen-project-dialog ' + themeClass" @closed="handleSelectorClosed">
      <div style="margin-bottom: 8px">
        <el-checkbox :value="allProjects" @change="handleAllProjectsChange">所有项目</el-checkbox>
        <span v-if="!allProjects && !project" style="margin-left: 12px; color: #e6a23c; font-size: 12px">请选择具体项目</span>
      </div>
      <TableSelect table="project" :column="projectColumn" @selectDone="selectProjectDone" />
    </el-dialog>

    <!-- 设备实时状态弹窗 -->
    <el-dialog
      :title="statusDeviceName ? (statusDeviceName + ' - 实时状态') : '实时状态'"
      :visible.sync="statusVisible"
      :append-to-body="false"
      :modal-append-to-body="false"
      width="980px"
      :custom-class="'screen-project-dialog ' + themeClass"
      @closed="statusDeviceId = null; statusDeviceName = ''"
    >
      <DeviceBoard v-if="statusVisible && statusDeviceId" :devId="statusDeviceId" />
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
import DeviceBoard from '@/views/iot/device/components/deviceBoard.vue'
import dayjs from 'dayjs'
import { amapStyle } from '@/utils/builtinThemes'

const MARQUEE_SPEED = 30 // 跑马灯速度：像素/秒
const amapManager = new AMapManager()
// 地图点聚合：缩放级别 <= CLUSTER_MAX_ZOOM 时聚合，更大时散开成单个设备；设备名标签放大到 LABEL_MIN_ZOOM 才显示
const CLUSTER_MAX_ZOOM = 13
const LABEL_MIN_ZOOM = 14
const LABEL_MAX_COUNT = 150

export default {
  name: 'DashboardScreen',
  components: { TableSelect, DeviceBoard },
  data() {
    return {
      amapManager,
      // 在线趋势：接口对非管理员返回 null（或缺失）时整张卡片隐藏
      zoom: 5,
      mapCenter: [116.397428, 39.90923],
      mapPlugins: ['ToolBar'],
      now: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      isFullscreen: false,
      openSelector: false,
      project: null,
      // 当前侧边栏路由对应的项目名（避免重复请求）
      routesProject: undefined,
      allProjects: true,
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
      chartInstances: [],
      mapReady: false,
      mapExpanded: false,
      hoverAlarm: null,
      marqueeDuration: 60,
      hoverPos: {},
      hoverMarker: null,
      showInfoWindow: false,
      pinScreenPos: { x: 0, y: 0 },
      mapEvents: {
        complete: () => {
          this.bindPinPositionEvents()
          this.renderCluster()
        },
        click: () => {
          // 点击地图空白处关闭；点设备标记时会有短暂保护窗口，避免刚打开就被关掉
          if (Date.now() - (this._lastMarkerClickAt || 0) > 100) this.showInfoWindow = false
        }
      },
      statusVisible: false,
      statusDeviceId: null,
      statusDeviceName: ''
    }
  },
  computed: {
    themeClass() {
      const t = this.$store.state.settings.sideTheme
      // 科技蓝的仪表盘与明亮蓝白使用同一套样式
      if (!t || t === 'theme-blue') return 'screen-theme-light'
      return `screen-${t}`
    },
    // 地图样式跟随主题：明亮白用亮色地图，其余用深色地图（均为高德官方内置样式）
    mapStyle() {
      return amapStyle(this.$store.state.settings.sideTheme)
    },
    projectTitle() {
      if (this.project) return this.project.title
      const siteInfo = this.$store.state.settings.siteInfo
      return (siteInfo && siteInfo.site_title) || 'IoT 数据监控平台'
    },
    isProjectLocked() {
      return !!(this.$route.params && this.$route.params.project)
    },
    pinFloatStyle() {
      return { left: this.pinScreenPos.x + 'px', top: this.pinScreenPos.y + 'px' }
    }
  },
  created() {
    this.startClock()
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
    this.$store.dispatch('settings/ResolveProject').then(async (current) => {
      if (current && !this.project) {
        this.project = current
        this.allProjects = false
      }
      // 默认不选项目：fetchData 不带 project，由后端按身份返回
    }).finally(() => {
      if (this._isDestroyed) return
      this.fetchData()
      this.refreshTimer = setInterval(this.fetchData, 60 * 1000)
    })
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.handleResize)
    if (this._pinEventsBound) {
      const map = amapManager.getMap && amapManager.getMap()
      if (map && map.off) {
        ;['mapmove', 'moving', 'zoomchange', 'zoomend', 'resize'].forEach((evt) => {
          map.off(evt, this.updatePinPosition)
        })
      }
    }
    if (screenfull.isEnabled) {
      screenfull.off('change', this.fullscreenChange)
    }
    this.destroyCluster()
    clearInterval(this.clockTimer)
    clearInterval(this.refreshTimer)
    this.chartInstances.forEach((c) => c && c.dispose())
  },
  watch: {
    deviceMarkers() {
      this.renderCluster()
    },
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
    // ---- 设备点聚合 ----
    destroyCluster() {
      const map = amapManager.getMap && amapManager.getMap()
      if (map && map.off && this._clusterMapEvtBound) {
        map.off('zoomend', this.scheduleLabelUpdate)
        map.off('moveend', this.scheduleLabelUpdate)
      }
      this._clusterMapEvtBound = false
      clearTimeout(this._labelTimer)
      try {
        if (this._labels) Object.keys(this._labels).forEach((k) => this._labels[k].setMap && this._labels[k].setMap(null))
        if (this._cluster && this._cluster.setMap) this._cluster.setMap(null)
        if (this._plainMarkers && map) map.remove(this._plainMarkers)
      } catch (e) {}
      this._labels = {}
      this._cluster = null
      this._plainMarkers = null
      this._markerObjs = []
    },

    // 聚合气泡内容：数字=该簇设备数，颜色取当前主题强调色，数量越大气泡越大
    clusterContent(count) {
      const size = count < 10 ? 38 : count < 100 ? 46 : count < 1000 ? 54 : 62
      const rgb = this.themePalette().accentRgb
      return `<div style="width:${size}px;height:${size}px;line-height:${size - 6}px;border-radius:50%;` +
        `text-align:center;color:#fff;font-size:${count < 1000 ? 14 : 12}px;font-weight:600;box-sizing:border-box;` +
        `background:rgba(${rgb},0.75);border:3px solid rgba(${rgb},0.35);box-shadow:0 0 10px rgba(${rgb},0.6);` +
        `cursor:pointer;">${count}</div>`
    },

    renderCluster() {
      const map = amapManager.getMap && amapManager.getMap()
      const AMap = window.AMap
      if (!map || !AMap || !map.on) return
      // 地图实例变了（主题切换重建）则丢弃旧聚合器
      if (this._clusterMap && this._clusterMap !== map) this.destroyCluster()
      this._clusterMap = map
      if (!this._clusterMapEvtBound) {
        map.on('zoomend', this.scheduleLabelUpdate)
        map.on('moveend', this.scheduleLabelUpdate)
        this._clusterMapEvtBound = true
      }
      const list = Array.isArray(this.deviceMarkers) ? this.deviceMarkers : []
      // 数据刷新：旧标记、旧标签先清掉再重建
      if (this._cluster && this._cluster.clearMarkers) this._cluster.clearMarkers()
      if (this._plainMarkers) { map.remove(this._plainMarkers); this._plainMarkers = null }
      Object.keys(this._labels || {}).forEach((k) => this._labels[k].setMap(null))
      this._labels = {}
      this._markerObjs = list.map((m) => {
        const mk = new AMap.Marker({ position: m.position })
        mk.on('click', () => this.markerEvents(m).click())
        mk._dev = m
        return mk
      })
      if (!this._markerObjs.length) return
      if (AMap.MarkerClusterer) {
        const self = this
        if (!this._cluster) {
          this._cluster = new AMap.MarkerClusterer(map, [], {
            gridSize: 60,
            maxZoom: CLUSTER_MAX_ZOOM,
            minClusterSize: 2,
            zoomOnClick: false,
            renderClusterMarker(ctx) {
              ctx.marker.setContent(self.clusterContent(ctx.count))
              const half = (ctx.count < 10 ? 38 : ctx.count < 100 ? 46 : ctx.count < 1000 ? 54 : 62) / 2
              ctx.marker.setOffset(new AMap.Pixel(-half, -half))
              // 点击聚合气泡：缩放到该簇范围（簇内点重合时由 maxZoom 兜底）
              ctx.marker._clusterMarkers = ctx.markers
              if (!ctx.marker._clusterBound) {
                ctx.marker._clusterBound = true
                ctx.marker.on('click', () => {
                  const mks = ctx.marker._clusterMarkers
                  if (mks && mks.length) map.setFitView(mks, false, [60, 60, 60, 60], CLUSTER_MAX_ZOOM + 2)
                })
              }
            }
          })
        }
        this._cluster.addMarkers(this._markerObjs)
      } else {
        // 聚合插件不可用：降级为直接铺点
        this._plainMarkers = this._markerObjs
        map.add(this._markerObjs)
      }
      this.updateLabels()
    },

    scheduleLabelUpdate() {
      clearTimeout(this._labelTimer)
      this._labelTimer = setTimeout(() => this.updateLabels(), 120)
    },

    // 放大到 LABEL_MIN_ZOOM 以上，才给视野内的设备显示名称标签
    updateLabels() {
      const map = amapManager.getMap && amapManager.getMap()
      const AMap = window.AMap
      if (!map || !AMap || !map.getZoom) return
      this._labels = this._labels || {}
      const clear = () => {
        Object.keys(this._labels).forEach((k) => this._labels[k].setMap(null))
        this._labels = {}
      }
      if (map.getZoom() < LABEL_MIN_ZOOM || !(this._markerObjs || []).length) return clear()
      const bounds = map.getBounds && map.getBounds()
      const visible = {}
      let n = 0
      for (const mk of this._markerObjs) {
        const m = mk._dev
        if (bounds && !bounds.contains(new AMap.LngLat(m.position[0], m.position[1]))) continue
        if (++n > LABEL_MAX_COUNT) break
        visible[m.id] = m
      }
      Object.keys(this._labels).forEach((k) => {
        if (!visible[k]) { this._labels[k].setMap(null); delete this._labels[k] }
      })
      Object.keys(visible).forEach((k) => {
        if (this._labels[k]) return
        const m = visible[k]
        const t = new AMap.Text({
          text: m.name || '设备',
          position: m.position,
          offset: new AMap.Pixel(0, -38),
          anchor: 'bottom-center',
          clickable: false,
          zIndex: 110
        })
        t.setStyle({
          'background-color': 'rgba(15, 50, 104, 0.85)',
          'border': '1px solid rgba(255, 255, 255, 0.25)',
          'border-radius': '4px',
          'color': '#ffffff',
          'font-size': '12px',
          'font-weight': '500',
          'padding': '2px 6px',
          'white-space': 'nowrap'
        })
        t.setMap(map)
        this._labels[k] = t
      })
    },
    markerEvents(marker) {
      const self = this
      return {
        // 点击设备点才展示详情，避免鼠标划过时弹窗闪现、内容无法操作
        click() {
          self._lastMarkerClickAt = Date.now()
          self.hoverMarker = { ...marker, location: '', online: -1 }
          self.showInfoWindow = true
          self.$nextTick(self.updatePinPosition)
          if (marker.deviceId) {
            getObject('device', marker.deviceId).then((res) => {
              if (res.code === 200 && res.data && self.hoverMarker && self.hoverMarker.id === marker.id) {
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
              if (!self.hoverMarker || self.hoverMarker.id !== marker.id) return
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
        }
      }
    },

    // 地图就绪后挂上位置同步事件：拖动/缩放时详情浮层跟着设备点走
    bindPinPositionEvents() {
      if (this._pinEventsBound) return
      const map = amapManager.getMap && amapManager.getMap()
      // 地图实例可能还没就绪，重试几次，避免 complete 早于 manager 注册
      if (!map || !map.on) {
        this._pinBindRetries = (this._pinBindRetries || 0) + 1
        if (this._pinBindRetries <= 20) setTimeout(() => this.bindPinPositionEvents(), 200)
        return
      }
      this._pinEventsBound = true
      // 高德 1.4 没有 'move' 事件，拖动是 mapmove / moving
      ;['mapmove', 'moving', 'zoomchange', 'zoomend', 'resize'].forEach((evt) => {
        map.on(evt, this.updatePinPosition)
      })
    },

    // 把设备经纬度换算成视口坐标，详情浮层用 position:fixed 定位，不受任何祖先裁剪/层级影响
    updatePinPosition() {
      if (!this.showInfoWindow || !this.hoverMarker || !this.hoverMarker.position) return
      const map = amapManager.getMap && amapManager.getMap()
      const AMap = window.AMap
      if (!map || !AMap || !map.lngLatToContainer) return
      const [lng, lat] = this.hoverMarker.position
      const pixel = map.lngLatToContainer(new AMap.LngLat(lng, lat))
      const container = map.getContainer && map.getContainer()
      if (!pixel || !container) return
      const rect = container.getBoundingClientRect()
      this.pinScreenPos = { x: rect.left + pixel.x, y: rect.top + pixel.y - 40 }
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
        this.$nextTick(() => setTimeout(() => this.bindPinPositionEvents(), 100))
      } else {
        const unwatch = this.$watch(
          () => this.$store.state.settings.siteInfo,
          (val) => {
            if (val) {
              mapInit(this)
              this.mapReady = true
              this.$nextTick(() => setTimeout(() => this.bindPinPositionEvents(), 100))
              unwatch()
            }
          }
        )
      }
    },

    // 跑马灯按像素速度计算时长（每秒 MARQUEE_SPEED 像素），不受文字多少影响
    updateMarquee() {
      this.$nextTick(() => {
        const track = this.$refs.marqueeTrack
        if (!track) return
        const oneRound = track.scrollWidth / 2
        this.marqueeDuration = Math.max(20, Math.round(oneRound / MARQUEE_SPEED))
      })
    },

    showAlarmDetail(alarm, e) {
      const root = this.$el.getBoundingClientRect()
      const rect = e.currentTarget.getBoundingClientRect()
      const width = 320
      const left = Math.min(Math.max(rect.left - root.left, 16), root.width - width - 16)
      this.hoverPos = { left: left + 'px', top: rect.bottom - root.top + 8 + 'px' }
      this.hoverAlarm = alarm
    },

    hideAlarmDetail() {
      this.hoverAlarm = null
    },

    toggleMapExpand() {
      // 放大/缩小会改变地图容器尺寸，浮层坐标会短暂失准，先关掉所有详情浮层
      this.showInfoWindow = false
      this.mapExpanded = !this.mapExpanded
      if (this.mapExpanded) {
        const c = this.$el.querySelector('.screen-container')
        if (c) c.scrollTop = 0
      }
      // 等容器尺寸变化后通知地图重新计算大小
      this.$nextTick(() => {
        setTimeout(() => {
          const map = amapManager.getMap && amapManager.getMap()
          if (map && map.resize) map.resize()
        }, 50)
      })
    },

    handleResize() {
      this.chartInstances.forEach((c) => c && c.resize())
      this.updatePinPosition()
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
      if (this.isProjectLocked) return
      this.openSelector = true
    },

    selectProjectDone(project) {
      if (!project) return
      this.openSelector = false
      this.project = project
      this.allProjects = false
      this.fetchData()
      this.refreshSidebarRoutes(project.name)
    },

    // 切换项目后重新拉取路由并刷新侧边栏（与 permission.js 首次加载同样的逻辑，不整页重载）；
    // 「所有项目」按不带 project 刷新
    refreshSidebarRoutes(projectName) {
      if (this.isProjectLocked) return
      if (this.routesProject === projectName) return
      this.routesProject = projectName
      this.$store.dispatch('GenerateRoutes', projectName).then(routes => {
        this.$router.addRoutes(routes)
      }).catch(() => {})
    },

    // 勾选「所有项目」：清掉具体项目并请求全部；取消勾选：等待选择具体项目
    handleAllProjectsChange(checked) {
      if (checked) {
        this.allProjects = true
        this.project = null
        this.openSelector = false
        this.fetchData()
        this.refreshSidebarRoutes(undefined)
      } else {
        this.allProjects = false
      }
    },

    // 取消勾选后未选具体项目就关闭弹窗，恢复为「所有项目」
    handleSelectorClosed() {
      if (!this.allProjects && !this.project) this.allProjects = true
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
            this.updateMarquee()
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
          this.applyActiveDaily(data.activeDaily)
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
      this.initActiveDailyChart()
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

    initActiveDailyChart() {
      const chart = this.mountChart('activeDaily', 'activeDailyChart')
      if (!chart) return
      const p = this.themePalette()
      const opt = this.axisChartOption(p, { left: 38 })
      opt.series = [this.barSeries(p, '活跃设备', [])]
      chart.setOption(opt)
    },

    initAlarmChart() {
      const chart = this.mountChart('alarm', 'alarmChart')
      if (!chart) return
      const p = this.themePalette()
      const opt = this.axisChartOption(p, { left: 38 })
      opt.series = [{ name: '告警数', type: 'bar', barWidth: '40%', data: [] }]
      chart.setOption(opt)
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

    formatCoords(position) {
      if (!Array.isArray(position) || position.length < 2) return ''
      const [lng, lat] = position
      if (lng == null || lat == null || lng === '' || lat === '') return ''
      return `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`
    },

    goDeviceDetail(marker) {
      if (!marker || !marker.deviceId) return
      this.showInfoWindow = false
      this.$router.push({ path: '/device/deviceEdit', query: { id: marker.deviceId } })
    },

    openDeviceStatus(marker) {
      if (!marker || !marker.deviceId) return
      this.showInfoWindow = false
      this.statusDeviceId = marker.deviceId
      this.statusDeviceName = marker.name || marker.addr || ''
      this.statusVisible = true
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

    // rows 为 null 或缺失表示指标不可用：卡片保留，显示“暂无数据”
    applyActiveDaily(rows) {
      const chart = this._charts && this._charts.activeDaily
      if (!chart) return
      const days = this.lastDays(7)
      const map = {}
      ;(rows || []).forEach((r) => { map[dayjs(r.time).format('YYYY-MM-DD')] = r.count })
      chart.setOption({
        xAxis: { data: days.map((d) => d.format('MM-DD')) },
        series: [{ data: days.map((d) => map[d.format('YYYY-MM-DD')] || 0) }]
      })
      this.setEmpty('activeDaily', !(rows && rows.length), '暂无数据')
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
        xAxis: { data: detail.map((item) => nameMap[item.level] || item.level) },
        series: [{
          data: detail.map((item) => ({
            value: item.count,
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
      cursor: default;
      font-size: 28px;
      font-weight: 500;
      letter-spacing: 0.04em;
      color: var(--sc-title-color);
      transition: color 0.15s ease;

      &.is-selectable {
        cursor: pointer;
        &:hover { color: $accent; }
      }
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
  position: relative; // 放大的地图以此为定位基准，保留顶部 header
  display: grid;
  grid-template-columns: 25% 1fr 25%;
  grid-template-rows: repeat(3, minmax(168px, 1fr));
  grid-template-areas:
    "l1 center r1"
    "l2 center r2"
    "l3 cbottom r3";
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
// 不要在这里加 position:relative：放大后的 .panel-card 以 .screen-body 为定位基准，
// 一旦 cell 自己成了定位祖先，放大就只会铺满原来的格子
.cell-center { grid-area: center; }
.cell-center-bottom {
  grid-area: cbottom;
  gap: 16px;
}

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
  overflow: visible;
  border-radius: 0 0 10px 10px;
}

/* 地图卡片允许信息窗超出卡片边界显示，避免被裁剪 */
.cell-center > .panel-card {
  overflow: visible;
  z-index: 5;
}

.map-zoom-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  // 必须高于地图覆盖物层（200）和控件层（150），否则弹窗打开后按钮会被盖住点不到
  z-index: 300;
  width: 28px;
  height: 28px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--sc-card-border);
  border-radius: 6px;
  background: var(--sc-card-bg);
  color: var(--sc-title-color);
  cursor: pointer;
  opacity: 0.85;

  &:hover {
    opacity: 1;
    color: var(--sc-accent);
  }

  i {
    color: inherit;
  }
}

.panel-card.map-expanded {
  // 相对 .screen-body 定位：覆盖主体区域，保留顶部 header
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
}

.amap-wrapper {
  width: 100%;
  height: 100%;
  min-height: 200px;
}

/* ===================== 实时告警跑马灯 ===================== */
.alarm-marquee {
  display: flex;
  align-items: center;
  height: 36px;
  margin-top: 12px;
  flex-shrink: 0;
  background: var(--sc-card-bg);
  border: 1px solid var(--sc-card-border);
  border-radius: 8px;
  overflow: hidden;

  .marquee-label {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    height: 100%;
    padding: 0 12px;
    font-size: 12px;
    font-weight: 600;
    color: $accent;
    background: rgba(var(--sc-accent-rgb), 0.16);
    i { margin-right: 6px; }
  }

  .marquee-viewport {
    flex: 1;
    min-width: 0;
    margin: 0 14px;
    overflow: hidden;
    // 两端渐隐，文字进出时不会生硬贴边
    -webkit-mask-image: linear-gradient(90deg, transparent, #000 28px, #000 calc(100% - 28px), transparent);
    mask-image: linear-gradient(90deg, transparent, #000 28px, #000 calc(100% - 28px), transparent);
  }

  .marquee-track {
    display: inline-flex;
    white-space: nowrap;
    // 向左滚动
    animation: marquee-left linear infinite;
    &:hover { animation-play-state: paused; }
  }

  .marquee-item {
    display: inline-flex;
    align-items: center;
    padding-right: 40px;
    font-size: 12px;
  }

  .marquee-tag {
    padding: 0 6px;
    margin-right: 8px;
    border-radius: 3px;
    font-size: 10px;
    line-height: 16px;
  }

  .marquee-time { color: $text-dim; margin-right: 8px; }
  .marquee-device {
    color: $accent;
    margin-right: 8px;
    max-width: 10em;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  // 每条内容最多约 30 个字，超出显示省略号（完整内容见悬停详情）
  .marquee-content {
    color: var(--sc-text);
    max-width: 30em;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .alarm-level-high .marquee-tag { background: rgba(245, 108, 108, 0.2); color: #ff8a8a; border: 1px solid rgba(245, 108, 108, 0.4); }
  .alarm-level-medium .marquee-tag { background: rgba(230, 162, 60, 0.2); color: #ffcc7a; border: 1px solid rgba(230, 162, 60, 0.4); }
  .alarm-level-low .marquee-tag { background: rgba(64, 158, 255, 0.2); color: #7cc0ff; border: 1px solid rgba(64, 158, 255, 0.4); }

  // 明亮主题：浅色标签文字在白底上不清晰，换深色
  .screen-theme-light & {
    .alarm-level-high .marquee-tag { color: #c4281c; }
    .alarm-level-medium .marquee-tag { color: #a85f00; }
    .alarm-level-low .marquee-tag { color: #1d5fc4; }
  }
}

@keyframes marquee-left {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}

.alarm-detail {
  position: absolute;
  z-index: 40;
  width: 320px;
  padding: 10px 14px;
  background: var(--sp-bg);
  color: var(--sp-text);
  border: 1px solid var(--sp-border);
  border-radius: 8px;
  box-shadow: var(--sp-shadow);
  font-size: 12px;
  line-height: 20px;
  white-space: pre-wrap;
  word-break: break-all;
  pointer-events: none;

  .alarm-tip-row {
    margin-bottom: 6px;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--sp-line);
  }
  .alarm-tip-label { font-weight: 500; color: var(--sp-dim); }
  .alarm-tip-remark { color: var(--sp-dim); p { margin: 0; padding: 2px 0; } }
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

/* ===================== 小屏适配：字体相应缩小 ===================== */
@media (max-width: 1600px), (max-height: 860px) {
  .screen-header {
    .header-left .datetime,
    .header-left .clock-icon { font-size: 16px; }
    .header-center .main-title { font-size: 24px; }
    .header-center .main-title .title-caret { font-size: 16px; }
    .header-right .fullscreen-btn { font-size: 13px; padding: 5px 12px; }
  }
  .card-title { font-size: 14px; padding: 6px 14px; }
  .stat-label { font-size: 11px; }
  .alarm-marquee {
    .marquee-item { font-size: 11px; }
    .marquee-label { font-size: 11px; }
  }
}

@media (max-width: 1280px), (max-height: 700px) {
  .screen-container { padding: 10px; }
  .screen-header {
    .header-left .datetime,
    .header-left .clock-icon { font-size: 14px; }
    .header-center .main-title { font-size: 20px; }
    .header-center .main-title .title-caret { font-size: 14px; }
    .header-right .fullscreen-btn { font-size: 12px; padding: 4px 10px; }
  }
  .card-title { font-size: 13px; padding: 5px 12px; }
  .stat-value { font-size: 18px; }
  .stat-grid-4 .stat-item .stat-value { font-size: 16px; }
  .stat-label,
  .stat-grid-4 .stat-item .stat-label { font-size: 10px; }
  .alarm-marquee {
    height: 30px;
    .marquee-item { font-size: 10px; }
    .marquee-label { font-size: 10px; }
    .marquee-tag { font-size: 9px; }
  }
}

// 窄屏改为纵向浏览，避免三列布局压缩地图、图表和标题。
@media (max-width: 1100px) {
  .screen-container {
    height: 100%;
    min-height: 100vh;
    overflow-y: auto;
    padding: 12px;
  }

  .screen-body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    min-height: 0;
    margin-top: 12px;
  }

  .screen-body > .grid-cell {
    flex: none;
    min-height: 260px;
  }

  .screen-body > .cell-l1 { min-height: 220px; }
  .screen-body > .cell-l2 { min-height: 300px; }
  .screen-body > .cell-center { min-height: 420px; }
  .screen-body > .cell-center-bottom {
    min-height: 260px;
    flex-direction: column;
  }
  .cell-center-bottom > .panel-card { min-height: 260px; }

  .screen-body .panel-card.map-expanded {
    position: fixed;
    inset: 12px;
  }
}

@media (max-width: 640px) {
  .screen-container { padding: 8px; }

  .screen-header {
    height: auto;
    min-height: 92px;
    padding: 10px 4px;
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas:
      "title action"
      "time action";
    gap: 4px 8px;

    .header-left {
      grid-area: time;
      font-size: 12px;
      gap: 5px;
      .datetime, .clock-icon { font-size: 12px; }
    }

    .header-center {
      grid-area: title;
      text-align: left;
      .main-title { font-size: 18px; gap: 5px; }
      .main-title .title-caret { font-size: 13px; }
    }

    .header-right {
      grid-area: action;
      .fullscreen-btn { padding: 6px 8px; font-size: 12px; }
    }
  }

  .alarm-marquee {
    margin-top: 8px;
    .marquee-label { padding: 0 8px; }
    .marquee-viewport { margin: 0 6px; }
    .marquee-item { padding-right: 20px; }
  }

  .screen-body > .grid-cell { min-height: 240px; }
  .screen-body > .cell-l1 { min-height: 220px; }
  .screen-body > .cell-l2 { min-height: 280px; }
  .screen-body > .cell-center { min-height: 340px; }
  .screen-body > .cell-center-bottom,
  .screen-body > .cell-center-bottom > .panel-card { min-height: 240px; }

  .card-title {
    padding: 7px 10px;
    font-size: 13px;
    .alarm-sub { font-size: 10px; }
  }

  .stat-grid.stat-grid-4 { gap: 5px; }
  .stat-grid-4 .stat-item { padding: 5px 6px; }
  .stat-grid-4 .stat-item .stat-label { font-size: 10px; }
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
.screen-project-dialog {
  &.screen-theme-blue { @include sp-vars(#0f3268, #e6f3ff, #8bb4d8, #22d3ee, '34, 211, 238', #04121f); }
  &.screen-theme-dark-blue { @include sp-vars(#101e42, #dce6ff, #99acd6, #2bd4ff, '43, 212, 255', #060b1a); }
  &.screen-theme-dark { @include sp-vars(#0d1526, #e9eff9, #9fb0cc, #3b82f6, '59, 130, 246', #050810); }
  &.screen-theme-green { @include sp-vars(#0d1b1b, #e9f8f1, #a3c4b8, #6ce9b2, '108, 233, 178', #07120f); }
  &.screen-theme-light { @include sp-vars(#ffffff, #193351, #516985, #2861c4, '40, 97, 196', #f2f6fc, false); }
}

/* ---------- 地图设备详情浮层 ----------
   不用高德 InfoWindow：它挂在地图内部，层级/裁剪都会被地图外元素影响。
   这里改成 position:fixed 的视口浮层，z-index 高于大屏所有内部元素。 */
.dashboard-screen .map-pin-float {
  position: fixed;
  z-index: 3000;
  transform: translate(-50%, -100%);
  pointer-events: auto;
}

/* ---------- 地图标记信息窗（与设备详情页设备地图弹窗一致） ---------- */
.dashboard-screen .map-pin-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 200px;
  max-width: 320px;
  padding: 12px;
  background: var(--ui-surface-raised);
  border: 1px solid var(--ui-border);
  border-radius: 10px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.16);
  color: var(--ui-text-primary);
  font-size: 12px;
  line-height: 18px;
  white-space: normal;

  .pin-body {
    flex: 1;
    min-width: 0;
  }

  .pin-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 4px;
  }

  .pin-name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    font-weight: 500;
  }

  .pin-close {
    flex: none;
    padding: 2px;
    border-radius: 4px;
    color: var(--ui-text-tertiary);
    cursor: pointer;
    transition: color 0.15s ease, background-color 0.15s ease;

    &:hover {
      color: var(--ui-text-primary);
      background: var(--ui-surface-2);
    }
  }

  .pin-address {
    color: var(--ui-text-secondary);
    white-space: normal;
    word-break: break-all;
  }

  .pin-status {
    margin-top: 4px;
    color: var(--ui-text-secondary);

    .status-online { color: #34c759; }
    .status-offline { color: #ff3b30; }
    .status-unknown { color: var(--ui-text-tertiary); }
  }

  .pin-coords {
    margin-top: 4px;
    color: var(--ui-text-tertiary);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }

  .pin-actions {
    margin-top: 8px;
  }

  .pin-detail-btn {
    padding: 0;
    font-size: 12px;
  }

  .pin-arrow {
    position: absolute;
    left: 50%;
    bottom: -6px;
    width: 10px;
    height: 10px;
    margin-left: -5px;
    background: var(--ui-surface-raised);
    border-right: 1px solid var(--ui-border);
    border-bottom: 1px solid var(--ui-border);
    transform: rotate(45deg);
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

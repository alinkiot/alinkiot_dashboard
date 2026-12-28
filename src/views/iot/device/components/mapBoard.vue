<template>
  <div class="device-map">
    <TableShow ref="locationInfo" class="location-info" :columns="columns" :item="device" @selectMapDone="selectMapDone" />
    <div class="amap-wrapper" ref="amapWrapper" :style="{height: mapHeight + 'px'}">
      <el-amap
        vid="amapDevice"
        :amap-manager="amapManager"
        :zoom="zoom"
        :center="center"
        :events="mapEvents"
        :map-style="styleName"
        :resize-enable="true"
        :plugin="plugins">
        <el-amap-marker v-if="hasLocation" :position="devicePosition" :events="markerEvents"/>
        <el-amap-info-window
          v-if="hasLocation"
          :position="devicePosition"
          :visible="infoVisible"
          :is-custom="true"
          :offset="[0, -40]"
          :events="infoEvents"
        >
          <div class="map-pin-card">
            <div class="pin-thumb" v-if="productImg && !imgFailed">
              <img :src="productImg" :alt="product && product.name" @error="imgFailed = true" />
            </div>
            <div class="pin-body">
              <div class="pin-head">
                <span class="pin-name">{{ device.name || '设备位置' }}</span>
                <i class="el-icon-close pin-close" title="关闭" @click="infoVisible = false" />
              </div>
              <div class="pin-product" v-if="product && product.name">{{ product.name }}</div>
              <div class="pin-address">{{ device.location || '未填写地址' }}</div>
              <div class="pin-coords">{{ coordsText }}</div>
            </div>
            <span class="pin-arrow" />
          </div>
        </el-amap-info-window>
      </el-amap>

      <el-button
        v-if="hasLocation"
        class="map-locate-btn"
        size="mini"
        icon="el-icon-aim"
        title="回到设备位置"
        @click="locateDevice"
      >设备位置</el-button>

      <div class="amap-empty-tip" v-if="!hasLocation">
        <i class="el-icon-warning-outline"/>
        <span>该设备尚未设置位置，当前为默认地图</span>
        <el-button type="primary" size="mini" @click="openLocationSelector" v-hasPermi="['system:device:edit']">设置位置</el-button>
      </div>
    </div>
  </div>
</template>

<script>
import { amapStyle } from "@/utils/builtinThemes";
import { checkPermi } from "@/utils/permission";
import { AMapManager } from "vue-amap";
import { mapInit } from "@/api/iot/system";
import TableShow from "@/components/TableShow/index.vue";
import { updateObject } from "@/api/iot/table";
import { isExternal } from "@/utils/validate";

// 未设置位置时的默认视野
const DEFAULT_CENTER = [121.59996, 31.197646];
const DEFAULT_ZOOM = 5;
const DEVICE_ZOOM = 13;

export default {
  components: {
    TableShow
  },
  props: {
    device: {
      type: Object,
      required: true
    },
    // 设备所属产品，用于在位置卡片里显示产品图片和名称
    product: {
      type: Object,
      default: undefined
    },
    height: {
      type: Number,
      default: function(){
        return 500;
      }
    }
  },
  computed: {
    styleName() {
      return amapStyle(this.$store.state.settings.sideTheme);
    },
    hasLocation() {
      return !!(this.device.lng && this.device.lat);
    },
    // 产品图片地址：取第一张，相对路径补上接口前缀（与 ImagePreview 组件一致）
    productImg() {
      const img = this.product && this.product.img;
      if (!img) return '';
      const first = String(img).split(',')[0];
      if (isExternal(first)) return first;
      let base = process.env.VUE_APP_BASE_API || '';
      if (document.location.protocol === 'https:') base = base.replace('http:', 'https:');
      return base + first;
    },
    coordsText() {
      if (!this.hasLocation) return '';
      return Number(this.device.lat).toFixed(6) + ', ' + Number(this.device.lng).toFixed(6);
    },
    devicePosition() {
      return this.hasLocation ? [Number(this.device.lng), Number(this.device.lat)] : DEFAULT_CENTER;
    }
  },
  data() {
    return {
      mapHeight: this.height,
      plugins: ['ToolBar'],
      zoom: DEFAULT_ZOOM,
      center: DEFAULT_CENTER,
      infoVisible: true,
      imgFailed: false,
      columns: [
        {key: 'country', title: '国家', type: 'text'},
        {key: 'district', title: '区域', type: 'text'},
        {key: 'lat', title: '经纬度', type: 'relation', on: 'lng'},
        // 没有 system:device:edit 时位置只读（只能查看，不能设置）
        {key: 'location', title: '位置', type: 'map', lat: 'lat', lng:'lng', hideEmptyAction: true, readonly: !checkPermi(['system:device:edit'])}
      ],
      // 地图与标记点各用一套事件，互不影响
      mapEvents: {
        complete: () => {
          this.locateDevice();
        }
      },
      markerEvents: {
        // 点标记点切换位置气泡
        click: () => {
          this.infoVisible = !this.infoVisible;
        }
      },
      infoEvents: {
        close: () => {
          this.infoVisible = false;
        }
      }
    }
  },
  created() {
    // 地图管理器不放进 data：它会持有高德地图实例，被 Vue 深度监听会很重
    this.amapManager = new AMapManager();
    mapInit(this);
  },
  mounted() {
    this.$nextTick(this.resizeMap);
    window.addEventListener('resize', this.resizeMap);
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.resizeMap);
  },
  watch: {
    productImg() {
      this.imgFailed = false;
    },
    // 位置变化（例如刚设置完位置）时，地图中心与标记点一起移到新位置
    devicePosition() {
      this.infoVisible = true;
      this.locateDevice();
      this.$nextTick(this.resizeMap);
    }
  },
  methods: {
    // 有位置时定位到设备，没有位置时显示大范围默认地图
    locateDevice() {
      this.center = this.devicePosition.slice();
      this.zoom = this.hasLocation ? DEVICE_ZOOM : DEFAULT_ZOOM;
      const map = this.amapManager.getMap();
      if (map) {
        map.setZoomAndCenter(this.zoom, this.center);
      }
    },
    // 标签页切到「设备地图」时调用：地图可能在隐藏状态下初始化，需要重算尺寸并重新定位
    onShow() {
      this.resizeMap();
      this.$nextTick(() => {
        const map = this.amapManager.getMap();
        if (map && map.resize) map.resize();
        this.locateDevice();
      });
    },
    // 让地图高度按可视区自适应：视口高度 - 容器距顶距离 - 底部留白
    resizeMap() {
      const wrapper = this.$refs.amapWrapper;
      // 所在标签页隐藏时量不到真实位置，跳过，等 onShow 再算
      if (!wrapper || wrapper.offsetParent === null) return;
      const top = wrapper.getBoundingClientRect().top;
      // 预留下方 .app-container 的 padding(24) + margin(16) + 余量
      const bottomGap = 56;
      const available = window.innerHeight - top - bottomGap;
      // 不低于传入的 height 作为最小高度，避免过矮
      this.mapHeight = Math.max(available, this.height);
    },
    selectMapDone(column, data) {
      const form = {
        id: this.device.id,
        location: data.location,
        country: data.country,
        province: data.province,
        district: data.district,
        lat: data.lat,
        lng: data.lng
      }
      updateObject('device', form).then(() => {
        this.device.location = data.location;
        this.device.country = data.country;
        this.device.province = data.province;
        this.device.district = data.district;
        this.device.lat = data.lat;
        this.device.lng = data.lng;
        this.$modal.msgSuccess("修改成功");
      });
    },
    // 大地图上的引导按钮：直接打开「位置」字段的设置弹窗，而不是让用户自己找入口
    openLocationSelector() {
      const refs = this.$refs.locationInfo && this.$refs.locationInfo.$refs['map_location'];
      const comp = Array.isArray(refs) ? refs[0] : refs;
      if (comp && comp.handleSelect) {
        comp.handleSelect();
      }
    }
  }
};
</script>
<style lang="scss" scoped>

// 地图上方的位置信息区：压缩高度与间距，给地图腾出空间
.location-info {
  ::v-deep .el-col {
    height: 76px;
  }
  ::v-deep.table-show {
    margin-bottom: 8px;
  }
  ::v-deep .table-show__item {
    padding: 4px 12px;
    min-height: 28px;
  }
  ::v-deep .table-show__label {
    min-width: 56px;
    font-size: 12px;
  }
  ::v-deep .table-show__value {
    font-size: 13px;
  }
}

.amap-wrapper {
  position: relative;
  width: 100%;
  margin-top: 4px;
  border: 1px solid var(--ui-border);
  border-radius: 12px;
  overflow: hidden;
}

// 地图上的设备位置卡片（自定义信息窗，跟随主题）
.map-pin-card {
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

  .pin-thumb {
    flex: none;
    width: 56px;
    height: 56px;
    border-radius: 8px;
    overflow: hidden;
    background: var(--ui-surface-2);
    border: 1px solid var(--ui-border);

    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }
  .pin-body {
    flex: 1;
    min-width: 0;
  }
  .pin-product {
    margin-bottom: 2px;
    color: var(--ui-text-tertiary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
  .pin-coords {
    margin-top: 4px;
    color: var(--ui-text-tertiary);
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
  }
  // 指向标记点的小三角：旋转的方块，只画右、下两条边与卡片边框衔接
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

.map-locate-btn {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 10;
  background: var(--ui-surface-raised);
  border-color: var(--ui-border);
  color: var(--ui-text-primary);
}

.amap-empty-tip {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--ui-surface-raised);
  border: 1px solid var(--ui-border);
  border-radius: 8px;
  font-size: 13px;
  color: var(--ui-text-primary);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);

  i {
    color: var(--ui-warning-text);
    font-size: 16px;
  }
}

@media (max-width: 768px) {
  .amap-empty-tip {
    top: 8px;
    left: 50%;
    right: auto;
    width: calc(100% - 24px);
    max-width: 300px;
    transform: translateX(-50%);
    display: grid;
    grid-template-columns: 20px minmax(0, 1fr);
    gap: 6px;
    padding: 8px;
    font-size: 12px;

    > i {
      grid-column: 1;
      grid-row: 1;
      align-self: center;
    }

    > span {
      grid-column: 2;
      grid-row: 1;
      min-width: 0;
      line-height: 1.4;
    }

    > .el-button {
      grid-column: 1 / -1;
      justify-self: center;
      width: auto;
      min-width: 84px;
      height: 32px;
      margin-left: 0;
      padding: 0 12px;
    }
  }
}
</style>

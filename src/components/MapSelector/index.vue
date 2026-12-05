<template>
  <span>
    <!-- 未设置位置且由外部提供设置入口时，只显示状态，不再显示「设置」 -->
    <el-tag type="info" v-if="!readonly && isEmpty && hideEmptyAction">未设置</el-tag>
    <p v-else-if="!readonly">
      <template v-if= "!isEmpty">{{location}}</template>
      <template v-else>设置</template>
      <el-button type="text" @click="handleSelect">
        <i class="el-icon-edit el-icon--right"/>
      </el-button>
    </p>
    <p v-else-if="!isEmpty">
      {{location}}
      <el-button type="text" @click="handleSelect">
        <i class="el-icon-position el-icon--right"/>
      </el-button>
    </p>
    <el-tag type="info" v-else>未设置</el-tag>
    <el-dialog
      :title="readonly ? '查看位置' : '选择位置'"
      :visible.sync="openSelector"
      custom-class="map-selector-dialog"
      width="860px"
      append-to-body
      @opened="onDialogOpened"
    >
      <div class="map-toolbar" v-if="!readonly">
        <el-amap-search-box
          class="map-search"
          :search-option="searchOption"
          :on-search-result="onSearchResult"
        />
        <el-input v-model="data.location" class="map-address" placeholder="点击地图或搜索地址，也可以直接修改" clearable />
      </div>
      <div class="map-address-readonly" v-else>
        <i class="el-icon-position"/>
        <span>{{ data.location || '未设置' }}</span>
      </div>

      <div class="map-coords">
        <span>纬度 {{ hasPoint ? data.lat : '—' }}</span>
        <span>经度 {{ hasPoint ? data.lng : '—' }}</span>
        <span v-if="!readonly" class="map-hint">点击地图可重新选点</span>
      </div>

      <div class="amap-wrapper" v-loading="loading">
        <el-amap
          :vid="mapVid"
          :zoom="zoom"
          :map-style="styleName"
          :center="center"
          :plugin="plugins"
          :resize-enable="true"
          :amap-manager="amapManager"
          :events="events">
        </el-amap>
      </div>

      <span slot="footer" v-if="!readonly">
        <el-button size="mini" @click="openSelector = false">取消</el-button>
        <el-button size="mini" type="primary" :disabled="!canConfirm" @click="selectDone">确定</el-button>
      </span>
    </el-dialog>
  </span>
</template>

<script>
import { amapStyle } from "@/utils/builtinThemes";
import { AMapManager } from "vue-amap";
import { mapInit } from "@/api/iot/system";

const DEFAULT_CENTER = [121.59996, 31.197646];
const POINT_ZOOM = 15;
const EMPTY_ZOOM = 5;

export default {
  components: {},
  props: {
    name: {
      type: String,
      default: undefined
    },
    location: {
      type: String,
      default: undefined
    },
    lat: {
      type: [Number, String],
      default: undefined
    },
    lng: {
      type: [Number, String],
      default: undefined
    },
    readonly: {
      type: Boolean,
      default: false
    },
    // 未设置位置时不显示「设置」入口（外部已有设置按钮）
    hideEmptyAction: {
      type: Boolean,
      default: false
    }
  },
  computed: {
    styleName() {
      return amapStyle(this.$store.state.settings.sideTheme);
    },
    isEmpty() {
      return this.location === undefined || this.location === null || this.location === '';
    },
    hasPoint() {
      return this.isNum(this.data.lat) && this.isNum(this.data.lng);
    },
    // 有坐标，且和打开弹窗时相比有改动，才允许确定
    canConfirm() {
      if (!this.hasPoint) return false;
      return String(this.data.lat) !== String(this.lat) ||
        String(this.data.lng) !== String(this.lng) ||
        (this.data.location || '') !== (this.location || '');
    }
  },
  data() {
    return {
      loading: false,
      data: this.emptyData(),
      // 每个实例一张独立地图：vid 会被用作容器 id，同页多个选点弹窗不能重名，
      // 地图管理器也不能共用，否则拿到的是别的弹窗里的地图
      mapVid: 'amapDev-' + this._uid,
      plugins: ['ToolBar'],
      zoom: POINT_ZOOM,
      center: DEFAULT_CENTER,
      openSelector: false,
      mapReady: false,
      searchOption: {
        city: "",
        citylimit: false
      },
      events: {
        complete: () => {
          this.mapReady = true;
          this.syncMapToData();
        },
        click: (e) => {
          if (this.readonly) return;
          this.pickPoint(e.lnglat);
        }
      }
    }
  },
  created() {
    // 地图管理器不放进 data：它会持有高德地图实例，被 Vue 深度监听会很重
    this.amapManager = new AMapManager();
    mapInit(this);
  },
  beforeDestroy() {
    this.marker = null;
  },
  methods: {
    isNum(v) {
      return v !== undefined && v !== null && v !== '' && !isNaN(Number(v));
    },
    emptyData() {
      return {
        location: undefined,
        country: undefined,
        province: undefined,
        district: undefined,
        lat: undefined,
        lng: undefined
      };
    },
    // 每次打开弹窗都从当前属性重新取值，不沿用上次未确定的修改
    resetData() {
      this.data = Object.assign(this.emptyData(), {
        location: this.location,
        lat: this.isNum(this.lat) ? Number(this.lat) : undefined,
        lng: this.isNum(this.lng) ? Number(this.lng) : undefined
      });
    },
    // 地图视野与标记点跟随当前数据：有坐标就落点居中，没有就显示大范围默认地图
    syncMapToData() {
      const map = this.amapManager.getMap();
      if (!map) return;
      if (this.hasPoint) {
        this.setMarker([this.data.lng, this.data.lat]);
        this.zoom = POINT_ZOOM;
      } else {
        this.clearMarker();
        this.center = DEFAULT_CENTER;
        this.zoom = EMPTY_ZOOM;
      }
      map.setZoomAndCenter(this.zoom, this.center);
    },
    setMarker(lnglat) {
      const map = this.amapManager.getMap();
      if (!map) return;
      if (!this.marker) {
        this.marker = new AMap.Marker({ map });
      } else {
        this.marker.setMap(map);
      }
      this.marker.setPosition(lnglat);
      this.center = lnglat.slice();
    },
    clearMarker() {
      if (this.marker) this.marker.setMap(null);
    },
    // 选点：落点，再反查地址补全国家/省/区
    pickPoint(lnglat, fallbackAddress) {
      const lng = typeof lnglat.getLng === 'function' ? lnglat.getLng() : lnglat.lng;
      const lat = typeof lnglat.getLat === 'function' ? lnglat.getLat() : lnglat.lat;
      this.data.lng = lng;
      this.data.lat = lat;
      if (fallbackAddress) this.data.location = fallbackAddress;
      this.setMarker([lng, lat]);

      this.loading = true;
      const geocoder = new AMap.Geocoder({});
      geocoder.getAddress([lng, lat], (status, result) => {
        this.loading = false;
        if (status === "complete" && result.regeocode) {
          const comp = result.regeocode.addressComponent;
          this.data.country = comp.country;
          this.data.province = comp.province;
          this.data.district = comp.district;
          if (!fallbackAddress) this.data.location = result.regeocode.formattedAddress;
        }
      });
    },
    selectDone() {
      if (!this.canConfirm) return;
      const data = Object.assign({}, this.data, { name: this.name });
      this.$emit("selectDone", data);
      this.openSelector = false;
    },
    handleSelect() {
      this.resetData();
      this.openSelector = true;
    },
    // 弹窗动画结束、地图容器有了真实尺寸后再定位
    onDialogOpened() {
      if (this.mapReady) this.syncMapToData();
    },
    // 搜索结果与点击地图一样落点
    onSearchResult(points) {
      if (points.length > 0) {
        const point = points[0];
        this.pickPoint({ lng: point.lng, lat: point.lat }, point.address || point.name);
        const map = this.amapManager.getMap();
        if (map) map.setZoomAndCenter(POINT_ZOOM, [point.lng, point.lat]);
      }
    }
  }
};
</script>
<style lang="scss" scoped>

p {
  margin: 0;
}

.map-toolbar {
  // 搜索候选列表会向下盖到地图上，工具栏要压在地图之上
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 12px;
}

// 高德搜索框自带 360×45 的白底阴影样式，这里改成和输入框一致的外观
.map-search {
  flex: none;
  width: 280px !important;
  height: 32px !important;
  background: var(--ui-surface-raised) !important;
  border: 1px solid var(--ui-border);
  border-radius: 8px !important;
  box-shadow: none !important;
  z-index: 20;

  ::v-deep input {
    height: 30px;
    font-size: 13px;
    letter-spacing: 0;
    text-indent: 12px;
    background: transparent;
    color: var(--ui-text-primary);
  }
  ::v-deep .search-btn {
    width: 56px;
    color: var(--current-color, #0071e3);
    border-left: 1px solid var(--ui-border);
  }
  // 候选列表为空时，外框自带的 1px 边框和内边距会留下一小截竖线，
  // 正好落在下方经纬度那一行的左侧。所以外框不画任何东西，
  // 边框、背景、内边距都放到「有候选项」的 ul 上。
  ::v-deep .search-tips {
    top: 36px;
    border: none;
    background: transparent;
    ul {
      margin: 0;
      padding: 0;
    }
    ul:not(:empty) {
      padding: 4px 0;
      border-radius: 8px;
      overflow: hidden;
      background: var(--ui-surface-raised);
      border: 1px solid var(--ui-border);
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
    }
    li {
      padding: 0 12px;
      line-height: 32px;
      color: var(--ui-text-primary);
    }
    .autocomplete-selected {
      background: var(--ui-surface-2);
    }
  }
}

.map-address {
  flex: 1;
  min-width: 0;
}

.map-address-readonly {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  color: var(--ui-text-primary);
}

.map-coords {
  display: flex;
  align-items: center;
  gap: 16px;
  margin: 12px 0;
  font-size: 12px;
  color: var(--ui-text-secondary);
  font-variant-numeric: tabular-nums;

  .map-hint {
    margin-left: auto;
    color: var(--ui-text-tertiary);
  }
}

.amap-wrapper {
  // 把高德控件（缩放按钮等，自带很大的 z-index）关在地图自己的层叠上下文里，
  // 不再和上面的搜索候选列表比层级
  position: relative;
  z-index: 1;
  isolation: isolate;
  width: 100%;
  height: 480px;
  border: 1px solid var(--ui-border);
  border-radius: 12px;
  overflow: hidden;
}
</style>

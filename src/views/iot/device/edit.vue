<template>
  <div class="app-container">
    <template>
      <div class="title-dev">
        <span v-if="device">{{ device.name }}</span>
      </div>
      <el-tabs v-model="activeName" @tab-click="handleTabClick">
        <el-tab-pane label="设备详情" name="baseInfo">
          <BaseInfo :id="deviceId" :key="deviceId" @onload="onDeviceLoad" />
        </el-tab-pane>
        <el-tab-pane label="子设备" name="childrenPane" v-if="device && product && product.nodeType === 'gateway'">
          <ChildrenBoard :device="device" :product="product" />
        </el-tab-pane>
        <el-tab-pane label="网关" name="gatewayPane" v-if="device && product && product.nodeType === 'children'">
          <GatewayBoard :device="device" />
        </el-tab-pane>
        <el-tab-pane label="设备鉴权" name="topicTab" v-if="device">
          <TopicBoard :device="device" :product="product"/>
        </el-tab-pane>
        <el-tab-pane label="设备地图" name="mapTab" v-if="device">
          <MapBoard ref="mapBoard" :device="device" :product="product"/>
        </el-tab-pane>
        <el-tab-pane label="实时状态" name="devStatusPane" v-if="product && product.thing && product.thing !== '[]'">
          <div class="live-pane">
            <el-button-group class="log-btn">
              <el-button size="mini" icon="el-icon-data-line" @click="historyVisible = true">历史数据</el-button>
              <el-button size="mini" icon="el-icon-document" @click="logVisible = true">设备日志</el-button>
            </el-button-group>
            <DeviceBoard :devId="deviceId" :showImport="true"/>
          </div>
        </el-tab-pane>
      </el-tabs>
    </template>
    <el-dialog
      v-if="historyVisible && device"
      :title="'历史数据 - ' + (device.name || device.addr)"
      :visible.sync="historyVisible"
      :fullscreen="isMobile"
      width="90%"
      top="5vh"
      append-to-body
      destroy-on-close
      custom-class="history-dialog">
      <HistoryTable :deviceId="device.id"/>
    </el-dialog>
    <DeviceLogDialog :visible.sync="logVisible" :device="device" :is-child="!!product && product.nodeType === 'children'"/>
  </div>
</template>
<script>
import { updateDetailTag } from "@/utils/detailTag";
import HistoryTable from "@/views/iot/history/table.vue";
import DeviceLogDialog from "./components/deviceLogDialog.vue";

import TopicBoard from "./components/topicBoard.vue";
import DeviceBoard from "./components/deviceBoard";
import InputTableSelect from "@/components/InputTableSelect";
import ExtendEditor from "../product/components/extendEditor";
import GatewayBoard from "./components/gatewayBoard.vue";
import ChildrenBoard from "./components/childrenBoard";
import BaseInfo from "@/views/iot/device/components/baseInfo.vue";
import MapBoard from "@/views/iot/device/components/mapBoard.vue";


export default {
  name: "DeviceInfo",
  dicts: [],
  components: {
    BaseInfo,
    GatewayBoard,
    InputTableSelect,
    DeviceBoard,
    TopicBoard,
    ExtendEditor,
    ChildrenBoard,
    MapBoard,
    DeviceLogDialog,
    HistoryTable
  },
  data() {
    return {
      product: undefined,
      device: undefined,
      activeName: 'baseInfo', // 当前页的名称,查询页面
      deviceId: undefined,
      logVisible: false,
      historyVisible: false,
      isMobile: window.innerWidth <= 768,
    };
  },
  created() {
    this.deviceId = this.$route.query.id;
  },
  watch: {
    // 页面被 keep-alive 缓存，离开时 $route 会变成别的页面，其 query 里没有 id。
    // 只在当前路由仍是设备详情时才跟随 query.id，否则离开再返回会被当成“切换设备”，
    // 清空数据并回到第一个 tab。
    '$route.query.id'(id) {
      if (this.$route.name !== 'DeviceEdit' || !id) return;
      this.deviceId = id;
    },
    // 设备切换时清空上一台设备的 device/product，避免旧数据残留；
    // BaseInfo 以 :key=deviceId 重建并重新加载，再通过 onload 回填。
    // 同时把激活的 tab 复位到始终存在的“设备详情”，否则若当前停留在
    // “子设备”等条件 tab 上、而新设备不满足其显示条件（例如子设备不是
    // 网关），该 tab 会消失，导致页面看起来空白、像没加载。
    deviceId() {
      this.device = undefined;
      this.product = undefined;
      this.activeName = 'baseInfo';
    }
  },
  methods: {
    onDeviceLoad(info) {
      this.device = info.device;
      this.product = info.product;
      this.updateTagTitle();
    },
    // 标签栏标题显示具体的设备名称，而不是统一的「设备详情」
    updateTagTitle() {
      const title = this.device && (this.device.name || this.device.addr);
      if (!title || this.$route.name !== 'DeviceEdit') return;
      // 图标按设备类型：网关、子设备、其他（直连设备）
      const type = this.product && this.product.nodeType;
      const icon = type === 'gateway' ? 'gateway' : (type === 'children' ? 'sensor' : 'device');
      updateDetailTag(this, title, 'iot/device/index', icon);
    },
    handleTabClick(tab) {
      // 切到地图 tab 时：地图在隐藏时初始化，需要重算高度、尺寸并重新定位到设备
      if (tab && tab.name === 'mapTab') {
        this.$nextTick(() => {
          if (this.$refs.mapBoard && this.$refs.mapBoard.onShow) {
            this.$refs.mapBoard.onShow();
          }
        });
      }
    }
  }
};
</script>
<style lang="scss" scoped>

.title-dev {
  font-weight: 500;
  font-size: 21px;
  padding: 4px 0px 4px 0px;
  cursor:default;
}

.live-pane {
  position: relative;
  .log-btn {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 2;
    white-space: nowrap;
  }
}

// 小屏：按钮组不再悬浮在右上角，改为单独一行靠右，避免与下方内容错位
@media (max-width: 767px) {
  .live-pane .log-btn {
    position: static;
    display: block;
    text-align: right;
    margin-bottom: 8px;
  }
}

</style>

<!-- 弹窗 append-to-body，不在组件根节点内，需非 scoped 样式 -->
<style lang="scss">
.history-dialog .el-dialog__body {
  padding: 0 10px 10px;
}
</style>

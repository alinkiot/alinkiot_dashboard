<template>
  <el-dialog
    :title="'设备日志' + (device && device.name ? ' - ' + device.name : '')"
    :visible.sync="show"
    width="900px"
    append-to-body
    @open="onOpen"
  >
    <el-tabs v-if="isChild" v-model="activeTab" @tab-click="handleQuery">
      <el-tab-pane label="设备日志" name="device"/>
      <el-tab-pane :label="'网关日志' + (gateway && gateway.name ? ' - ' + gateway.name : '')" name="gateway"/>
    </el-tabs>
    <div class="log-toolbar">
      <el-form size="small" :inline="true" class="log-time-form" @submit.native.prevent>
        <DateTimePicker
          v-if="visible"
          :options="dict.type.echart_aggregate"
          :default-seconds="DEFAULT_SECONDS"
          @change="dateChange"
          prop="dateRange"/>
      </el-form>
      <el-button size="small" icon="el-icon-refresh" @click="handleQuery">刷新</el-button>
    </div>
    <el-table v-loading="loading" :data="list" max-height="420">
      <el-table-column label="时间" align="center" width="170">
        <template slot-scope="scope">{{ parseTime(scope.row.time) }}</template>
      </el-table-column>
      <el-table-column label="事件" align="center" width="100" :formatter="formatRow" prop="event"/>
      <el-table-column label="消息" align="left" prop="data" class-name="log-msg-cell"/>
      <el-table-column label="结果" align="center" width="140" :formatter="formatRow" prop="result"/>
    </el-table>
    <pagination
      v-show="total > 0"
      :total="total"
      :page.sync="queryParams.pageNum"
      :limit.sync="queryParams.pageSize"
      @pagination="getList"
    />
  </el-dialog>
</template>

<script>
import { queryDeviceLog } from "@/api/iot/system";
import { getGateway } from "@/api/iot/table";
import { getDateRange } from "@/assets/js/iot";
import DateTimePicker from "@/components/DateTimePicker/index.vue";

// 默认时间范围：最近 24 小时
const DEFAULT_SECONDS = 24 * 60 * 60;

export default {
  name: "DeviceLogDialog",
  components: { DateTimePicker },
  dicts: ['echart_aggregate'],
  props: {
    visible: { type: Boolean, default: false },
    device: { type: Object, default: undefined },
    // 是否为子设备（子设备需额外显示网关日志）
    isChild: { type: Boolean, default: false }
  },
  data() {
    return {
      loading: false,
      total: 0,
      list: [],
      activeTab: 'device',
      gateway: undefined,
      DEFAULT_SECONDS,
      // 与历史曲线一致：dateMode 为 last（相对，值为秒）或 range（绝对，值为起止时间）
      dateMode: 'last',
      dateRange: DEFAULT_SECONDS,
      queryParams: { pageNum: 1, pageSize: 10 }
    };
  },
  computed: {
    show: {
      get() { return this.visible; },
      set(val) { this.$emit('update:visible', val); }
    }
  },
  methods: {
    onOpen() {
      this.dateMode = 'last';
      this.dateRange = DEFAULT_SECONDS;
      this.activeTab = 'device';
      this.gateway = undefined;
      if (this.isChild && this.device && this.device.addr) {
        const addr = this.device.addr;
        getGateway(addr).then(gw => {
          if (this.device && this.device.addr === addr) this.gateway = gw;
        }).catch(() => {});
      }
      this.handleQuery();
    },
    dateChange(mode, value) {
      // 弹窗打开时已按默认值查询，选择器初始化回调的相同值不重复查询
      if (mode === this.dateMode && JSON.stringify(value) === JSON.stringify(this.dateRange)) return;
      this.dateMode = mode;
      this.dateRange = value;
      if (mode === 'range' && !(value && value.length === 2)) return;
      this.handleQuery();
    },
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    getList() {
      const target = this.activeTab === 'gateway' ? this.gateway : this.device;
      if (!target || !target.addr) {
        this.list = [];
        this.total = 0;
        return;
      }
      const params = Object.assign({}, this.queryParams, {
        addr: target.addr,
        'orderBy[desc]': 'time'
      });
      // 相对时间在查询时换算成 yyyy-MM-dd HH:mm:ss，与原日志接口参数格式一致
      const range = getDateRange({ dateMode: this.dateMode, dateRange: this.dateRange });
      if (range && range.length === 2) {
        params['time[begin]'] = range[0];
        params['time[end]'] = range[1];
      }
      this.loading = true;
      queryDeviceLog(params).then(response => {
        this.list = response.rows || [];
        this.total = response.total || 0;
      }).finally(() => {
        this.loading = false;
      });
    },
    formatRow(row, column) {
      const value = row[column.property];
      if (column.property === 'event') {
        const map = { down_data: '下行', up_data: '上行', auth: '设备激活', logout: '设备退出' };
        return map[value] || value;
      }
      if (column.property === 'result') {
        if (value === '1') return '成功' + (row.reason || '');
        if (value === '0') return '失败' + (row.reason || '');
      }
      return value;
    }
  }
};
</script>

<style lang="scss" scoped>
.log-toolbar {
  display: flex;
  gap: 10px;
  margin-bottom: 12px;
}
::v-deep .log-msg-cell .cell {
  white-space: normal;
  word-break: break-all;
}
</style>

<template>
  <div class="header-msgbox">
    <el-badge is-dot :value="count" :hidden="!hasMsg" :max="99" class="badge-item">
      <i class="msgbox-icon el-icon-bell" @click.stop="click"></i>
    </el-badge>
    <MqttBoard @doMqttMessage="doMqttMessage" :subscription="subscription"/>
    <el-dialog title="消息中心" :visible.sync="showBox" append-to-body>
      <el-tabs v-model="activeTab" class="msg-tabs">
        <el-tab-pane v-if="canAlarm" name="alarm">
          <span slot="label" class="msg-tab-label">
            告警
            <em v-if="alarmTotal" class="msg-tab-count is-alarm">{{ alarmTotal > 99 ? '99+' : alarmTotal }}</em>
          </span>
          <el-table :data="alarmList" style="width: 100%;" v-loading="loading" empty-text="暂无未处理告警">
            <el-table-column prop="level" align="center" label="级别">
              <template slot-scope="scope">
                <i v-if="scope.row.level === 'warning'" style="color:#ffba00;" class="el-icon-warning">告警</i>
                <i v-else-if="scope.row.level === 'error'" style="color:#ff0000;" class="el-icon-error">错误</i>
                <i v-else class="el-icon-info" style="color:#2156a4;">提示</i>
              </template>
            </el-table-column>
            <el-table-column prop="msg" align="center" label="内容" />
            <el-table-column label="操作" align="center" width="120">
              <template slot-scope="scope">
                <el-button type="text" size="mini" @click="handleAlarmJump">查看详情</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
        <el-tab-pane name="notice">
          <span slot="label" class="msg-tab-label">
            通知公告
            <em v-if="noticeTotal" class="msg-tab-count is-notice">{{ noticeTotal > 99 ? '99+' : noticeTotal }}</em>
          </span>
          <el-table :data="noticeList" style="width: 100%;" v-loading="loading" empty-text="暂无通知公告">
            <el-table-column label="类型" align="center" width="100">
              <template slot-scope="scope">
                <dict-tag :options="dict.type.sys_notice_type" :value="scope.row.noticeType"/>
              </template>
            </el-table-column>
            <el-table-column prop="noticeTitle" align="center" label="标题" :show-overflow-tooltip="true" />
            <el-table-column label="发布时间" align="center" width="165">
              <template slot-scope="scope">
                <span>{{ parseTime(scope.row.createTime) }}</span>
              </template>
            </el-table-column>
            <el-table-column label="操作" align="center" width="100">
              <template slot-scope="scope">
                <el-button type="text" size="mini" @click="openNoticeDetail(scope.row)">查看</el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-dialog>

    <!-- 公告详情：直接在弹窗里查看正文，不再跳转到公告管理页 -->
    <el-dialog
      :title="noticeDetail.noticeTitle || '公告详情'"
      :visible.sync="noticeVisible"
      append-to-body
      width="760px"
      custom-class="msg-detail-dialog"
    >
      <div class="notice-meta">
        <dict-tag :options="dict.type.sys_notice_type" :value="noticeDetail.noticeType"/>
        <span v-if="noticeDetail.createBy">发布人：{{ noticeDetail.createBy }}</span>
        <span v-if="noticeDetail.createTime">发布时间：{{ parseTime(noticeDetail.createTime) }}</span>
      </div>
      <div class="notice-content" v-html="noticeDetail.noticeContent || '<p>暂无内容</p>'"></div>
      <div slot="footer">
        <el-button size="mini" @click="noticeVisible = false">关 闭</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>

import MqttBoard from "@/components/MqttBoard";
import { queryObject } from "@/api/iot/table";
import { listNotice } from "@/api/system/notice";
import store from "@/store";
import { checkPermi } from "@/utils/permission";


export default {
  name: 'HeaderMsgBox',
  components: { MqttBoard },
  dicts: ['sys_notice_type'],
  data() {
    return {
      loading: false,
      hasMsg: false,
      count: 0,
      showBox: false,
      activeTab: 'alarm',
      alarmTotal: 0,
      noticeTotal: 0,
      // 告警汇总入口
      alarmList: [],
      // 通知公告直接展示明细
      noticeList: [],
      // 公告详情弹窗
      noticeDetail: {},
      noticeVisible: false,
      subscription: {
        topic: 'p/system/' + store.getters.name,
        qos: 0
      }
    }
  },
  computed: {
    // 告警列表需要 system:alarm:list（或 *:*:*）；没有就不请求，告警页签也不显示
    canAlarm() {
      return checkPermi(['system:alarm:list']);
    }
  },
  mounted() {
    this.activeTab = this.canAlarm ? 'alarm' : 'notice';
    this.loadData();
  },
  methods: {
    loadData() {
      this.loading = true;
      Promise.all([this.queryAlarm(), this.queryNotice()]).finally(() => {
        this.loading = false;
      });
    },
    resetData() {
      this.alarmList = [];
      this.noticeList = [];
      this.alarmTotal = 0;
      this.noticeTotal = 0;
      this.syncBadge();
    },
    syncBadge() {
      this.count = this.alarmTotal + this.noticeTotal;
      this.hasMsg = this.count > 0;
    },
    queryNotice() {
      // 消息中心只展示已发布（status=1）的公告
      const query = { pageNum: 1, pageSize: 5, status: "1" };
      // 没有公告/告警权限（403）时静默：不弹提示，消息中心里对应数量为 0
      return listNotice(query, { rawError: true }).then(response => {
        this.noticeTotal = response.total || 0;
        this.noticeList = response.rows || [];
        this.syncBadge();
      }).catch(() => {
        this.noticeTotal = 0;
        this.noticeList = [];
        this.syncBadge();
      });
    },
    queryAlarm() {
      if (!this.canAlarm) {
        this.alarmTotal = 0;
        this.alarmList = [];
        this.syncBadge();
        return Promise.resolve();
      }
      const query = { status : 0, pageNum : 1, pageSize: 5 };
      query['orderBy[desc]'] = 'createTime';
      return queryObject('alarm', query, { rawError: true }).then(response => {
        this.alarmTotal = response.total || 0;
        this.alarmList = this.alarmTotal > 0 ? [{
          level : 'warning',
          msg : '您有' + this.alarmTotal + '条告警还未处理'
        }] : [];
        this.syncBadge();
      }).catch(() => {
        this.alarmTotal = 0;
        this.alarmList = [];
        this.syncBadge();
      });
    },
    click() {
      this.activeTab = this.canAlarm ? 'alarm' : 'notice';
      this.resetData();
      this.loadData();
      this.showBox = true;
    },
    // 告警：直接跳转到告警历史页，并带上未处理状态
    // 前缀由 permission.js 全局守卫统一补全，这里只写干净路径
    handleAlarmJump() {
      this.showBox = false;
      this.$router.push({
        path: '/alarm/alarmHistory',
        query: { status: 0 }
      }).catch(() => {});
    },
    // 公告详情：弹窗查看公告正文
    openNoticeDetail(row) {
      this.noticeDetail = row || {};
      this.noticeVisible = true;
    },
    doMqttMessage(topic, message){
      const data = JSON.parse(message);
      // console.log(data);
      if(data.alert_level){
        const msg = data.device + '发生了' +  data.alert_level + ',' + data.status;
        this.$notify({
          title: data.alert_level,
          dangerouslyUseHTMLString: true,
          message: msg,
          type: 'warning'
        });
      }
      if(data.title){
        const msg = data.device + ':' + data.status;
        this.$notify({
          title: data.title,
          dangerouslyUseHTMLString: true,
          message: msg,
          type: 'success'
        });
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.header-msgbox {
  display: flex;
  align-items: center;
  height: 100%;

  .msgbox-icon {
    display: block;
    cursor: pointer;
    font-size: 23px;
    font-weight: 500;
  }
  .badge-item {
    display: flex;
    align-items: center;
  }
}

.msg-tab-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.msg-tab-count {
  display: inline-block;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  font-size: 12px;
  font-style: normal;
  line-height: 18px;
  text-align: center;
}
.msg-tab-count.is-alarm {
  color: var(--ui-danger-text);
  background: var(--ui-danger-bg);
}
.msg-tab-count.is-notice {
  color: var(--ui-warning-text);
  background: var(--ui-warning-bg);
}

.notice-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
  color: var(--ui-text-secondary);
  font-size: 13px;
}
.notice-content {
  max-height: 60vh;
  overflow: auto;
  line-height: 1.8;
  word-break: break-word;
}
.notice-content ::v-deep img {
  max-width: 100%;
}
.notice-content ::v-deep p {
  margin: 0 0 8px;
}

::v-deep .el-tabs__header {
  margin-bottom: 8px;
}
::v-deep .el-table th{
  padding: 0px;
}
::v-deep .el-dialog__body{
  padding: 8px 16px 16px 16px;
}

</style>

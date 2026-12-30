<template>
  <div class="topic-board">
    <div class="section" v-if="hasDevice">
      <div class="section-header">
        <el-radio-group v-if="!fixedProtocol" v-model="activeProtocol" size="mini">
          <el-radio-button label="mqtt">MQTT 接入</el-radio-button>
          <el-radio-button label="tcp">TCP 透传接入</el-radio-button>
        </el-radio-group>
        <span v-else class="section-title access-title">{{ accessTitle }}</span>
      </div>

      <div v-if="!authLoaded"></div>
      <div v-else-if="!authRecord" class="auth-group">
        <div class="auth-block">
          <div class="auth-placeholder">
            <i class="el-icon-key auth-placeholder__icon" />
            <span class="auth-placeholder__text">
              未找到该设备的授权记录
              <el-button v-if="canOpenAuth" type="text" size="mini" class="auth-placeholder__link" @click="goAuthList">前往设备授权</el-button>
            </span>
          </div>
        </div>
      </div>
      <div v-else-if="isCustom" class="custom-access" v-html="customHelpHtml"></div>
      <div v-else class="auth-group">
        <div class="auth-block" v-for="block in authBlocks" :key="block.key">
          <div class="auth-block-head">
            <div class="auth-block-title">{{ block.title }}</div>
            <el-button
              v-if="block.configured && !block.credentials.some(c => hasMask(c.value))"
              class="copy-all-btn"
              type="text"
              size="mini"
              icon="el-icon-document-copy"
              v-clipboard:copy="block.text"
              v-clipboard:success="onCopySuccess"
            >复制全部</el-button>
          </div>
          <template v-if="block.configured">
            <div v-if="block.note" class="auth-note">{{ block.note }}</div>
            <div class="credential-row" v-for="item in block.credentials" :key="item.label">
              <span class="credential-label">{{ item.label }}</span>
              <code class="credential-value">{{ item.value }}</code>
              <el-button
                v-if="!hasMask(item.value)"
                class="copy-btn"
                icon="el-icon-document-copy"
                type="text"
                size="mini"
                v-clipboard:copy="item.value"
                v-clipboard:success="onCopySuccess"
              />
            </div>
          </template>
          <div v-else class="auth-placeholder">
            <i class="el-icon-key auth-placeholder__icon" />
            <span class="auth-placeholder__text">
              {{ block.emptyText }}
              <el-button
                v-if="block.jump"
                type="text"
                size="mini"
                class="auth-placeholder__link"
                @click="block.jump"
              >前往授权详情中设置</el-button>
            </span>
          </div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-header">
        <span class="section-title">订阅/发布 Topic</span>
      </div>
      <el-table :data="tabTopic" size="small" class="topic-table">
        <el-table-column prop="topic" label="Topic" min-width="240">
          <template slot-scope="{ row }">
            <code class="topic-value">{{ row.topic }}</code>
            <el-button
              class="copy-btn"
              icon="el-icon-document-copy"
              type="text"
              size="mini"
              v-clipboard:copy="row.topic"
              v-clipboard:success="onCopySuccess"
            />
          </template>
        </el-table-column>
        <el-table-column prop="action" label="动作" width="100">
          <template slot-scope="{ row }">
            <el-tag
              :type="row.action === 'publish' ? 'success' : ''"
              size="mini"
              effect="plain"
            >{{ row.action }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="desc" label="说明" min-width="180" />
      </el-table>
    </div>
  </div>
</template>

<script>
import {loadDeviceAuthRecord, readPkPs, rememberAuthRow, isDeviceSecretHidden} from "@/views/iot/product/components/authSupport";
import {checkPermi} from "@/utils/permission";

// 字典 remark 转 HTML：先转义，再把换行换成 <br/>
const escHtml = str => String(str).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

export default {
  dicts: ['iot_auth_transport'],
  props: {
    device: {
      type: Object,
      default: () => ({})
    },
    product: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      activeProtocol: 'mqtt',
      authRecord: null,
      authLoaded: false,
      tabTopic: []
    };
  },
  computed: {
    // 登录方式记录的通讯协议；无记录（含青云等无接口环境）为空串
    transport() {
      return (this.authRecord && this.authRecord.transport) || '';
    },
    // 按通讯协议固定接入方式：mqtt -> MQTT接入；uzy_tcp -> TCP接入；custom -> 自定义协议说明；
    // 为空、无登录方式记录（青云等）-> 空，保持 MQTT/TCP 两个切换按钮
    fixedProtocol() {
      if (this.transport === 'mqtt') return 'mqtt';
      if (this.transport === 'uzy_tcp') return 'tcp';
      if (this.transport === 'custom') return 'custom';
      return '';
    },
    isCustom() {
      return this.fixedProtocol === 'custom';
    },
    customDictItem() {
      const list = (this.dict && this.dict.type && this.dict.type.iot_auth_transport) || [];
      return list.find(d => d.value === 'custom') || null;
    },
    accessTitle() {
      if (this.fixedProtocol === 'mqtt') return 'MQTT接入';
      if (this.fixedProtocol === 'tcp') return 'TCP接入';
      return (this.customDictItem && this.customDictItem.label) || '自定义协议';
    },
    // 自定义协议：显示字典项 remark；remark 为空时显示简短提示
    customHelpHtml() {
      const item = this.customDictItem;
      const remark = item && item.raw ? item.raw.remark : '';
      if (remark) return escHtml(remark).replace(/\r?\n/g, '<br/>');
      return '请按设备协议文档接入';
    },
    // 设备密钥被隐藏（缺失或 ***）时显示 ***
    deviceSecretHidden() {
      return isDeviceSecretHidden(this.device);
    },
    deviceSecretText() {
      return this.deviceSecretHidden ? '***' : this.device.ds;
    },
    deviceCredentials() {
      if (this.activeProtocol === 'mqtt') {
        return [
          { label: 'ClientID', value: `uzy_1_${this.device.addr}` },
          { label: 'Username', value: this.device.dk },
          { label: 'Password', value: this.deviceSecretText }
        ];
      }
      return [
        { label: '注册报文', value: `reg,1,${this.device.addr},${this.device.dk},${this.deviceSecretText}\\r\\n` },
        { label: '心跳', value: 'ping\\r\\n' }
      ];
    },
    // 场景页的 TopicBoard 没有设备，不展示设备鉴权
    hasDevice() {
      return !!(this.device && this.device.id);
    },
    // 产品 Key/密钥只读授权记录
    // 没有设备授权菜单的账号点“前往设备授权”只会 404，不显示链接
    canOpenAuth() {
      return checkPermi(['system:auth_device:list']);
    },
    productPkPs() {
      return readPkPs(this.authRecord);
    },
    productCredentials() {
      const { pk, ps } = this.productPkPs;
      if (this.activeProtocol === 'mqtt') {
        return [
          { label: 'ClientID', value: `uzy_2_${this.device.addr}` },
          { label: 'Username', value: pk },
          { label: 'Password', value: ps }
        ];
      }
      return [
        { label: '注册报文', value: `reg,2,${this.device.addr},${pk},${ps}\\r\\n` },
        { label: '心跳', value: 'ping\\r\\n' }
      ];
    },
    deviceCredentialsText() {
      return this.deviceCredentials.map(c => `${c.label}: ${c.value}`).join('\n');
    },
    productCredentialsText() {
      return this.productCredentials.map(c => `${c.label}: ${c.value}`).join('\n');
    },
    authMode() {
      const m = this.authRecord && this.authRecord.authMode;
      return ['product_secret', 'device_secret', 'addr_only'].includes(m) ? m : '';
    },
    addrCredentials() {
      if (this.activeProtocol === 'mqtt') {
        return [
          { label: '设备地址', value: this.device.addr }
        ];
      }
      return [
        { label: '设备地址（登录标识）', value: this.device.addr },
        { label: '心跳', value: 'ping\\r\\n' }
      ];
    },
    authBlocks() {
      if (this.authMode === 'addr_only') {
        return [{
          key: 'addr',
          title: '地址认证',
          configured: true,
          note: '凭设备地址登录，无需密钥',
          credentials: this.addrCredentials,
          text: this.addrCredentials.map(c => `${c.label}: ${c.value}`).join('\n')
        }];
      }
      const deviceConfigured = !!(this.device.dk && (this.device.ds || this.deviceSecretHidden));
      const productConfigured = !!(this.productPkPs.pk && this.productPkPs.ps);
      const blocks = [
        {
          key: 'device',
          title: '一机一密',
          configured: deviceConfigured,
          credentials: this.deviceCredentials,
          text: this.deviceCredentialsText,
          emptyText: '未设置设备 Key 和密钥，请在设备详情中设置'
        },
        {
          key: 'product',
          title: '一型一密',
          configured: productConfigured,
          credentials: this.productCredentials,
          text: this.productCredentialsText,
          emptyText: '未设置产品 Key 和密钥',
          jump: productConfigured || !this.canOpenAuth ? null : this.goProductSetting
        }
      ];
      // 有配置的排前面，未配置的靠后（保持原相对顺序）
      if (this.authMode === 'device_secret') return blocks.filter(b => b.key === 'device');
      if (this.authMode === 'product_secret') return blocks.filter(b => b.key === 'product');
      return blocks.slice().sort((a, b) => (b.configured === a.configured ? 0 : (b.configured ? 1 : -1)));
    }
  },
  created() {
    this.updateTopic();
    this.loadAuthRecord();
  },
  methods: {
    // 值里含被隐藏的 ***（凭据没权限查看）时不提供复制，避免复制出假密钥
    hasMask(v) {
      return String(v).indexOf('***') >= 0;
    },
    loadAuthRecord() {
      const target = this.device;
      this.authRecord = null;
      this.authLoaded = false;
      // 场景页的 TopicBoard 没有设备，不探测
      if (!target || !target.id) return;
      loadDeviceAuthRecord(target, this.product).then(rec => {
        if (this.device !== target) return;
        this.authRecord = rec;
        this.authLoaded = true;
      });
    },
    onCopySuccess() {
      this.$message({ message: '已复制到剪贴板', type: 'success', duration: 1500 });
    },
    goProductSetting() {
      const rec = this.authRecord;
      if (!rec || !rec.id) return;
      rememberAuthRow(rec);
      const project = this.$route.params.project;
      this.$router.push({
        path: (project ? '/' + project : '') + '/device/authEdit',
        query: { id: rec.id, productId: rec.productId || this.product.id }
      });
    },
    // 查不到授权记录：去设备授权列表，按产品和设备所属用户筛选
    goAuthList() {
      const project = this.$route.params.project;
      const productId = this.product && this.product.id;
      const owner = this.device && this.device.owner;
      const query = {};
      if (productId) query.productId = productId;
      if (owner !== undefined && owner !== null && owner !== '') query.owner = owner;
      this.$router.push({ path: (project ? '/' + project : '') + '/device/auth', query });
    },
    // 解析产品级自定义 Topic（兼容 JSON 字符串 / 数组）
    parseCustomTopics(raw) {
      if (!raw) return [];
      if (Array.isArray(raw)) return raw;
      try {
        const arr = JSON.parse(raw);
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    },
    updateTopic() {
      const addr = this.device.addr || '${addr}';
      const project = this.project || '${projectId}';
      const scene = this.scene || '${sceneId}';
      const topics = [];
      // 通讯协议为有智云TCP/自定义：只列平台侧 Topic，不列设备侧 d/out、d/in 和产品自定义 Topic
      const platformOnly = this.transport === 'uzy_tcp' || this.transport === 'custom';
      // d/out、d/in 为 MQTT 设备特有，仅 MQTT 接入时展示
      if (!platformOnly && this.activeProtocol === 'mqtt') {
        topics.push(
          { topic: `d/out/${addr}`, action: 'publish', desc: '设备上报到平台' },
          { topic: `d/in/${addr}`, action: 'subscribe', desc: '平台下发给设备，设备订阅' }
        );
      }
      topics.push(
        { topic: `p/out/${addr}`, action: 'publish', desc: '平台发布设备上行消息' },
        { topic: `s/out/${project}/${scene}/${addr}`, action: 'publish', desc: '场景发布设备上行消息' },
        { topic: 'p/in', action: 'subscribe', desc: '平台订阅，如设备控制，数据同步' }
      );
      // 产品级自定义 Topic：把 {addr} 替换为真实设备地址
      const custom = platformOnly ? [] : this.parseCustomTopics(this.product && this.product.topic);
      custom.forEach(item => {
        if (!item || !item.topic) return;
        topics.push({
          topic: String(item.topic).replace(/\{addr\}/g, addr),
          action: item.action === 'publish' ? 'publish' : 'subscribe',
          desc: item.desc || '自定义 Topic'
        });
      });
      this.tabTopic = topics;
    }
  },
  watch: {
    device() {
      this.loadAuthRecord();
    },
    fixedProtocol(v) {
      if (v === 'mqtt' || v === 'tcp') this.activeProtocol = v;
    },
    transport() {
      this.updateTopic();
    },
    'device.addr'() {
      this.updateTopic();
    },
    activeProtocol() {
      this.updateTopic();
    },
    product: {
      deep: true,
      handler() {
        this.updateTopic();
      }
    }
  }
};
</script>

<style lang="scss" scoped>
.topic-board {
  padding: 4px 0;

  .section {
    margin-bottom: 28px;
    &:last-child {
      margin-bottom: 0;
    }
  }

  .section-header {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
  }

  .section-title {
    font-size: 15px;
    font-weight: 500;
  }

  .custom-access {
    padding: 12px 16px;
    font-size: 13px;
    line-height: 1.8;
    border-radius: 6px;
    background: var(--credential-bg, rgba(0, 0, 0, 0.03));
    word-break: break-word;
  }

  .auth-group {
    display: flex;
    gap: 24px;

    .auth-block {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
  }

  .auth-block-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    min-height: 24px;
  }

  .auth-block-title {
    font-size: 13px;
    font-weight: 500;
    opacity: 0.5;
  }

  .copy-all-btn {
    flex-shrink: 0;
    padding: 0;
  }

  .credential-row {
    display: flex;
    align-items: center;
    padding: 8px 12px;
    border-radius: 6px;
    margin-bottom: 4px;
    background: var(--credential-bg, rgba(0, 0, 0, 0.03));

    .credential-label {
      font-size: 12px;
      font-weight: 500;
      min-width: 64px;
      flex-shrink: 0;
      opacity: 0.5;
    }

    .credential-value {
      flex: 1;
      font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
      font-size: 12px;
      word-break: break-all;
      padding: 0 10px;
      background: none;
      border: none;
      color: inherit;
    }

    .copy-btn {
      flex-shrink: 0;
      opacity: 0;
      transition: opacity 0.15s;
      padding: 4px;
    }

    &:hover .copy-btn {
      opacity: 1;
    }
  }

  .auth-placeholder {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 96px;
    padding: 20px 12px;
    border: 1px dashed var(--placeholder-border, rgba(0, 0, 0, 0.12));
    border-radius: 8px;
    background: var(--placeholder-bg, rgba(0, 0, 0, 0.015));

    &__icon {
      font-size: 24px;
      opacity: 0.3;
    }

    &__text {
      font-size: 12px;
      opacity: 0.45;
    }

    &__link {
      padding: 0;
      margin-left: 4px;
      font-size: 12px;
      vertical-align: baseline;
    }
  }

  .topic-table {
    &::before {
      display: none;
    }
  }

  .topic-value {
    font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
    font-size: 12px;
    background: none;
    border: none;
    padding: 0;
    color: inherit;
  }

  .copy-btn {
    opacity: 0.4;
    padding: 4px;
    &:hover {
      opacity: 1;
    }
  }
}

@media (max-width: 767px) {
  .topic-board {
    .section {
      margin-bottom: 20px;
    }

    .auth-group {
      flex-direction: column;
      gap: 12px;
    }

    .credential-row {
      gap: 4px;
      padding: 8px;

      .credential-label {
        min-width: 60px;
      }

      .credential-value {
        min-width: 0;
        padding: 0 4px;
        font-size: 11px;
        overflow-wrap: anywhere;
      }

      .copy-btn {
        opacity: 1;
      }
    }

    .auth-placeholder {
      align-items: flex-start;
      min-height: 0;
      padding: 14px 10px;

      &__text {
        line-height: 1.6;
        word-break: break-word;
      }

      &__link {
        display: inline;
        white-space: normal;
      }
    }

    .topic-table {
      width: 100%;

      ::v-deep .el-table__body-wrapper {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
      }

      .topic-value {
        font-size: 11px;
        word-break: break-all;
      }
    }
  }
}
.auth-note {
  font-size: 13px;
  color: #606266;
  margin-bottom: 8px;
}
</style>

<style lang="scss">
.theme-dark,
.theme-dark-blue,
.theme-green {
  .topic-board {
    .credential-row,
    .custom-access {
      background: rgba(255, 255, 255, 0.05);
    }
    .auth-placeholder {
      border-color: rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.03);
    }
  }
}
</style>

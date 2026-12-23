<template>
  <div class="app-container">
    <div class="auth-title">{{ pageTitle }}</div>
    <el-tabs v-model="activeName" @tab-click="onTabClick">
      <el-tab-pane label="授权详情" name="baseInfo">
        <el-form v-loading="loading" ref="form" :model="form" :rules="rules" label-width="100px" class="auth-detail-form">
          <el-form-item label="产品">
            <span>{{ productName || (pid != null ? '#' + pid : '--') }}</span>
            <el-link v-if="pid != null" type="primary" :underline="false" class="device-link" @click="goDeviceList">设备列表</el-link>
          </el-form-item>
          <el-form-item label="认证方式" prop="authMode">
            <el-radio-group v-model="form.authMode" class="auth-mode-group">
              <div v-for="o in authOptions" :key="o.value" class="auth-mode-item"
                   :class="{'is-active': form.authMode === o.value}" @click="form.authMode = o.value">
                <el-radio :label="o.value">{{ o.label }}</el-radio>
                <div class="auth-mode-desc">{{ o.desc }}</div>
              </div>
            </el-radio-group>
            <div v-if="form.authMode === 'addr_only'" class="auth-risk-tip"><i class="el-icon-warning-outline"></i>{{ addrRiskTip }}</div>
          </el-form-item>
          <template v-if="form.authMode === 'product_secret'">
            <el-form-item label="产品Key" prop="pk">
              <el-input v-model="form.pk" placeholder="8位字母数字">
                <el-button slot="append" icon="el-icon-refresh" @click="form.pk = randomString(8)" />
              </el-input>
            </el-form-item>
            <el-form-item label="产品密钥" prop="ps">
              <el-input v-model="form.ps" placeholder="16位字母数字">
                <el-button slot="append" icon="el-icon-refresh" @click="form.ps = randomString(16)" />
              </el-input>
            </el-form-item>
            <el-alert title="警告:更新密钥会导致旧设备无法连接!" type="warning" :closable="false" class="auth-key-warn" />
          </template>
          <div v-else class="auth-hint">{{ keyHint(form.authMode) }}</div>
          <el-form-item label="协议标识" prop="protocol">
            <el-select v-model="form.protocol" placeholder="协议标识" style="width:100%">
              <el-option v-for="d in dict.type.iot_protocol_id" :key="d.value" :label="`${d.label}(${d.value})`" :value="d.value" />
            </el-select>
          </el-form-item>
          <el-form-item v-if="form.hasTransport" label="通讯协议" prop="transport">
            <el-select v-model="form.transport" clearable placeholder="通讯协议" style="width:100%">
              <el-option v-for="d in dict.type.iot_auth_transport" :key="d.value" :label="d.label" :value="d.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="注册类型" prop="autoRegister">
            <el-select v-model="form.autoRegister" placeholder="请选择注册类型" style="width:100%">
              <el-option v-for="d in dict.type.iot_auto_register" :key="d.value" :label="d.label" :value="d.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="备注" prop="name">
            <el-input v-model="form.name" maxlength="64" placeholder="如：生产环境、测试设备" />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" size="small" :loading="saving" @click="submit" v-hasPermi="['system:auth_device:edit']">保存</el-button>
          </el-form-item>
        </el-form>
      </el-tab-pane>

      <el-tab-pane label="协议配置" name="protocolTab">
        <div v-if="record.id && !inlineSupported" class="protocol-pane">
          <div class="protocol-line">当前协议：<b>{{ protocolLabel }}</b></div>
          <el-button type="primary" size="small" icon="el-icon-setting" @click="openProtocol" v-hasPermi="['system:auth_device:edit']">打开协议配置</el-button>
        </div>
        <ProtocolConfigEditor v-else-if="record.id" :key="'pc-' + pid + '-' + authId" ref="protocolEditor" inline
          :product="{ id: pid, name: productName }" :protocol-name="protocolName" :help-html="helpHtml"
          :record-table="AUTH_TABLE" :record-id="record.id" @saved="loadRecord" />
      </el-tab-pane>

    </el-tabs>

    <component
      :is="editorComp"
      v-if="editorProduct && editorComp"
      ref="protocolEditor"
      :product="editorProduct"
      :protocol-name="protocolName"
      :help-html="helpHtml"
      v-bind="editorProps"
      @saved="loadRecord" />
  </div>
</template>

<script>
import path from 'path';
import { getObject } from '@/api/iot/table';
import { updateDetailTag } from '@/utils/detailTag';
import ProtocolConfigEditor from '@/views/iot/product/components/protocolConfigEditor.vue';
import { findProtocol } from '@/views/iot/product/components/protocolRegistry';
import { AUTH_OPTIONS, AUTH_ADDR_RISK_TIP } from '@/views/iot/product/components/authModes';
import { AUTH_TABLE, readPkPs, buildFormBody, updateAuth, authErrorMessage, readAuthRow, rememberAuthRow, fetchAuthRow } from '@/views/iot/product/components/authSupport';
import { checkRegx, randomString } from '@/assets/js/iot';

// 设备授权详情：与产品详情一致的 tab 结构（授权详情 / 协议配置 / 设备列表）
export default {
  name: 'AuthEdit',
  dicts: ['iot_protocol_id', 'iot_auto_register', 'iot_auth_transport'],
  components: { ProtocolConfigEditor },
  data() {
    return {
      authId: undefined,
      activeName: 'baseInfo',
      loading: false,
      saving: false,
      record: {},
      form: { name: '', authMode: 'product_secret', protocol: undefined, autoRegister: undefined, transport: undefined, hasTransport: true, origTransport: undefined, pk: '', ps: '', origPk: '', origPs: '' },
      productName: '',
      authOptions: AUTH_OPTIONS,
      addrRiskTip: AUTH_ADDR_RISK_TIP,
      editorComp: null,
      editorProps: {},
      editorProduct: null,
      AUTH_TABLE,
      rules: {
        authMode: [{ required: true, message: '请选择认证方式', trigger: 'change' }],
        protocol: [{ required: true, message: '协议标识不能为空', trigger: 'change' }],
        autoRegister: [{ required: true, message: '请选择注册类型', trigger: 'change' }],
        pk: [{ required: true, len: 8, validator: checkRegx, message: '只能大小写字母，数字组成的8位字符串', trigger: 'blur' }],
        ps: [{ required: true, len: 16, validator: checkRegx, message: '只能大小写字母，数字组成的16位字符串', trigger: 'blur' }]
      }
    };
  },
  computed: {
    protocolHit() {
      return findProtocol(this.record.protocol, this.dict.type.iot_protocol_id);
    },
    protocolName() {
      const hit = this.protocolHit.hit;
      return hit && hit.label ? hit.label : String(this.record.protocol);
    },
    helpHtml() {
      const entry = this.protocolHit.entry;
      return entry ? entry.help : '';
    },
    // 转换配置编辑器可直接内联显示；Modbus 等写产品物模型的编辑器仍按产品用弹窗打开
    inlineSupported() {
      const entry = this.protocolHit.entry;
      return !entry || entry.editor === ProtocolConfigEditor;
    },
    // 产品 id：后端详情接口可能返回 productId / product_id，或把产品放在 product（对象或 id）里
    pid() {
      const r = this.record || {};
      // 最后回退列表跳转时带来的 query.productId（详情接口没返回产品 id 时）
      const v = [r.productId, r.product_id, r.product && typeof r.product === 'object' ? r.product.id : r.product, this.$route.query.productId]
        .find(x => x !== undefined && x !== null && x !== '');
      return v === undefined ? null : v;
    },
    // 标题：产品名（所属用户）；没有用户只显示产品名，没有产品名用 #id
    pageTitle() {
      const r = this.record;
      if (!r || r.id === undefined) return '';
      const name = this.productName || (this.pid != null ? '#' + this.pid : '#' + r.id);
      const owner = r.ownerName || r.owner;
      return owner !== undefined && owner !== null && owner !== '' ? `${name}（${owner}）` : name;
    },
    protocolLabel() {
      const p = this.record.protocol;
      if (p === undefined || p === null || p === '') return '--';
      const hit = (this.dict.type.iot_protocol_id || []).find(o => String(o.value) === String(p));
      return hit ? `${hit.label}(${p})` : String(p);
    }
  },
  created() {
    this.authId = this.$route.query.id;
    if (this.$route.query.tab) this.activeName = this.$route.query.tab;
    this.loadRecord();
  },
  watch: {
    // 同一路径标签页被复用（keep-alive），切换授权时 query.id 变化需同步刷新
    '$route.query.id'(id) {
      if (!id || this.$route.name !== 'AuthEdit') return;
      this.authId = id;
      this.loadRecord();
    }
  },
  methods: {
    randomString,
    keyHint(mode) {
      return mode === 'device_secret' ? '一机一密：每台设备使用自己的 dk/ds，无需产品密钥。'
        : mode === 'addr_only' ? '地址认证：设备凭设备地址登录，无需密钥。' : '';
    },
    // 不调单条接口 /system/auth_device/<id>：先用列表带来的缓存行，再用列表接口按 id 取最新；都没有时只剩 query.productId
    loadRecord() {
      if (!this.authId) return Promise.resolve();
      const cached = readAuthRow(this.authId);
      const q = this.$route.query;
      if (cached) this.applyRecord(cached);
      else if (q.productId) this.applyRecord({ id: this.authId, productId: isNaN(Number(q.productId)) ? q.productId : Number(q.productId) });
      this.loading = true;
      return fetchAuthRow(this.authId).then(row => {
        if (row) { rememberAuthRow(row); this.applyRecord(row); }
      }).catch(() => {}).finally(() => { this.loading = false; });
    },
    applyRecord(rec) {
      this.record = rec;
      const { pk, ps } = readPkPs(rec);
      this.form = {
        name: rec.name || '', authMode: rec.authMode || 'product_secret', protocol: rec.protocol, autoRegister: rec.autoRegister,
        hasTransport: 'transport' in rec, transport: rec.transport || undefined, origTransport: rec.transport || undefined,
        pk, ps, origPk: pk, origPs: ps
      };
      this.productName = rec.productName || (rec.product && rec.product.name) || '';
      if (!this.productName && this.pid != null) {
        getObject('product', this.pid).then(r => { if (r && r.data) { this.productName = r.data.name; this.updateTagTitle(); } }).catch(() => {});
      }
      this.updateTagTitle();
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    // 标签栏标题显示「产品名（所属用户）」
    updateTagTitle() {
      if (this.$route.name !== 'AuthEdit') return;
      updateDetailTag(this, this.pageTitle || '设备授权详情', 'iot/auth/index', 'documentation');
    },
    onTabClick(tab) {
    },
    submit() {
      this.$refs.form.validate(valid => {
        if (!valid) return;
        const data = buildFormBody({ ...this.form, id: this.record.id }, this.form.hasTransport);
        this.saving = true;
        updateAuth({ ...data, id: this.record.id }).then(() => {
          this.$modal.msgSuccess('保存成功');
          return this.loadRecord();
        }).catch(e => this.$modal.msgError(authErrorMessage(e).msg)).finally(() => { this.saving = false; });
      });
    },
    // 在侧边栏菜单里找设备列表（组件 iot/device/index，优先不带固定查询条件的），按产品过滤跳转；兼容新旧菜单路径
    goDeviceList() {
      const hits = [];
      const walk = (routes, base) => {
        (routes || []).forEach(r => {
          const full = path.resolve(base, r.path || '');
          if (r.meta && r.meta.component === 'iot/device/index') hits.push({ path: full, hasQuery: !!r.query });
          if (r.children) walk(r.children, full);
        });
      };
      walk(this.$store.getters.sidebarRouters, '/');
      const hit = hits.find(i => !i.hasQuery) || hits[0];
      const project = this.$route.params.project;
      const target = hit ? hit.path : (project ? '/' + project : '') + '/device/deviceIndex';
      this.$router.push({ path: target, query: { product: this.pid } });
    },
    // 协议配置：转换配置编辑器按记录模式读写这一行的 protocolConfig；Modbus 等写产品物模型的编辑器仍按产品打开
    openProtocol() {
      const rec = this.record;
      const entry = this.protocolHit.entry;
      if (entry && entry.editor !== ProtocolConfigEditor) {
        return getObject('product', this.pid).then(res => {
          if (!res || !res.data) return;
          this.editorProps = {};
          this.editorComp = entry.editor;
          this.editorProduct = res.data;
          this.$nextTick(() => this.$refs.protocolEditor.open());
        });
      }
      this.editorProps = { recordTable: AUTH_TABLE, recordId: rec.id };
      this.editorComp = ProtocolConfigEditor;
      this.editorProduct = { id: this.pid, name: this.productName };
      this.$nextTick(() => this.$refs.protocolEditor.open());
    }
  }
};
</script>

<style lang="scss" scoped>
.auth-title { font-weight: 500; font-size: 21px; padding: 4px 0; }
.auth-detail-form { max-width: 640px; }
.auth-hint { margin: 0 0 10px 100px; font-size: 13px; color: var(--ui-text-tertiary, #909399); }
.auth-key-warn { margin: 0 0 18px 100px; width: calc(100% - 100px); }
.auth-key-warn.el-alert--warning { background-color: var(--ui-warning-bg, #fdf6ec); ::v-deep .el-alert__title { color: var(--ui-warning-text, #e6a23c); } }
.auth-risk-tip { margin: 8px 0; font-size: 13px; color: var(--ui-warning-text, #e6a23c); line-height: 1.5; i { margin-right: 4px; } }
.auth-mode-group { display: block; width: 100%; }
.auth-mode-item {
  padding: 10px 14px; margin-bottom: 10px; border: 1px solid var(--ui-border, #dcdfe6); border-radius: 4px; cursor: pointer;
  line-height: 1.5; transition: border-color .2s, background-color .2s;
  &:hover { border-color: var(--ui-text-tertiary, #c0c4cc); }
  &.is-active { border-color: var(--current-color, #409eff); background-color: var(--ui-info-bg, #ecf5ff); }
}
.auth-mode-desc { margin: 4px 0 0 24px; font-size: 12px; line-height: 1.6; color: var(--ui-text-tertiary, #909399); white-space: normal; word-break: break-all; }
.device-link { margin-left: 12px; vertical-align: baseline; }
.protocol-pane { padding: 8px 0; }
.protocol-line { margin-bottom: 6px; }
.protocol-tip { margin-left: 0; }
@media (max-width: 767px) {
  .auth-hint, .auth-key-warn { margin-left: 0; width: 100%; }
}
</style>

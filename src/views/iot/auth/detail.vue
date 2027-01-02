<template>
  <div class="app-container" :class="{'is-drawer': drawer}">
    <div v-if="!drawer" class="auth-title">{{ pageTitle }}</div>
    <div v-if="!drawer" class="auth-info-bar">
      <div class="auth-info-item"><span class="auth-info-label">产品名称：</span><span class="auth-info-value" :title="infoProduct">{{ infoProduct }}</span></div>
      <div class="auth-info-item"><span class="auth-info-label">所属用户：</span><span class="auth-info-value" :title="infoOwner">{{ infoOwner }}</span></div>
      <div class="auth-info-item"><span class="auth-info-label">设备数：</span><span class="auth-info-value">{{ infoDeviceCount }}</span></div>
    </div>
    <el-tabs v-model="activeName">
      <el-tab-pane label="授权详情" name="baseInfo">
        <el-form v-loading="loading" ref="form" :model="form" :rules="rules" label-width="100px" class="auth-detail-form" :disabled="!canEdit">
          <el-form-item label="产品">
            <span>{{ productName || (pid != null ? '#' + pid : '--') }}</span>
            <el-link v-if="pid != null && !drawer" type="primary" :underline="false" class="device-link" @click="goDeviceList">设备列表</el-link>
          </el-form-item>
          <el-form-item label="所属用户">
            <!-- 管理员可改所属用户（带上该用户的部门），其他人只读；只在值变化时提交 -->
            <el-select v-if="isAdmin" v-model="form.owner" placeholder="请选择所属用户" filterable remote
                       :remote-method="searchUsers" :loading="userLoading" style="width:100%" @focus="searchUsers('')">
              <el-option v-for="u in userOptions" :key="u.value" :label="u.label" :value="u.value" />
            </el-select>
            <span v-else>{{ record.ownerName || record.owner || '--' }}</span>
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
              <el-input v-model="form.pk" placeholder="8位字母数字" :readonly="isMasked(form.pk)">
                <el-button v-if="!isMasked(form.pk)" slot="append" icon="el-icon-refresh" @click="form.pk = randomString(8)" />
              </el-input>
            </el-form-item>
            <el-form-item label="产品密钥" prop="ps">
              <el-input v-model="form.ps" placeholder="16位字母数字" :readonly="isMasked(form.ps)">
                <el-button v-if="!isMasked(form.ps)" slot="append" icon="el-icon-refresh" @click="form.ps = randomString(16)" />
              </el-input>
            </el-form-item>
            <el-alert v-if="canEdit && !isMasked(form.pk)" title="警告:更新密钥会导致旧设备无法连接!" type="warning" :closable="false" class="auth-key-warn" />
          </template>
          <div v-else class="auth-hint">{{ keyHint(form.authMode) }}</div>
          <el-form-item label="注册类型" prop="autoRegister">
            <el-select v-model="form.autoRegister" :disabled="!isAdmin" placeholder="请选择注册类型" style="width:100%">
              <el-option v-for="d in dict.type.iot_auto_register" :key="d.value" :label="d.label" :value="d.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="备注" prop="name">
            <el-input v-model="form.name" maxlength="64" placeholder="如：生产环境、测试设备" />
          </el-form-item>
          <el-form-item class="auth-save-bar">
            <el-button type="primary" size="small" :loading="saving" @click="submit" v-hasPermi="['system:auth_device:edit']">保存</el-button>
          </el-form-item>
        </el-form>
      </el-tab-pane>
    </el-tabs>

  </div>
</template>

<script>
import path from 'path';
import { getObject } from '@/api/iot/table';
import { updateDetailTag } from '@/utils/detailTag';
import { AUTH_OPTIONS, AUTH_ADDR_RISK_TIP } from '@/views/iot/product/components/authModes';
import { readPkPs, searchUserOptions, ownerFields, buildFormBody, updateAuth, authErrorMessage, readAuthRow, rememberAuthRow, fetchAuthRow, isMasked, checkRegxMaskable } from '@/views/iot/product/components/authSupport';
import { checkRegx, randomString } from '@/assets/js/iot';
import { isAdmin } from '@/utils/account';

// 设备授权详情
export default {
  name: 'AuthEdit',
  dicts: ['iot_auto_register'],
  props: {
    // drawer 模式（授权列表的编辑抽屉）：记录 id 由 id 传入，不读路由参数、不改标签页标题；保存成功 emit('saved')；抽屉里不显示设备列表入口
    drawer: { type: Boolean, default: false },
    id: { type: [String, Number], default: undefined }
  },
  data() {
    return {
      authId: undefined,
      activeName: 'baseInfo',
      loading: false,
      saving: false,
      record: {},
      form: { name: '', authMode: 'product_secret', autoRegister: undefined, pk: '', ps: '', origPk: '', origPs: '' },
      productName: '',
      userOptions: [],
      userLoading: false,
      authOptions: AUTH_OPTIONS,
      addrRiskTip: AUTH_ADDR_RISK_TIP,
      rules: {
        authMode: [{ required: true, message: '请选择认证方式', trigger: 'change' }],
        autoRegister: [{ required: isAdmin(), message: '请选择注册类型', trigger: 'change' }],
        pk: [{ required: true, len: 8, validator: checkRegxMaskable, message: '只能大小写字母，数字组成的8位字符串', trigger: 'blur' }],
        ps: [{ required: true, len: 16, validator: checkRegxMaskable, message: '只能大小写字母，数字组成的16位字符串', trigger: 'blur' }]
      }
    };
  },
  computed: {
    // 管理员（与授权列表页同一判断）：可以修改所属用户
    // 没有 system:auth_device:edit 时表单只读，不显示保存
    canEdit() {
      return this.$auth.hasPermi('system:auth_device:edit');
    },
    isAdmin() {
      return isAdmin();
    },
    // 产品 id：后端详情接口可能返回 productId / product_id，或把产品放在 product（对象或 id）里
    pid() {
      const r = this.record || {};
      // 最后回退列表跳转时带来的 query.productId（详情接口没返回产品 id 时）
      const v = [r.productId, r.product_id, r.product && typeof r.product === 'object' ? r.product.id : r.product, this.drawer ? undefined : this.$route.query.productId]
        .find(x => x !== undefined && x !== null && x !== '');
      return v === undefined ? null : v;
    },
    // tab 上方信息栏：取不到时显示「--」
    infoProduct() {
      return this.productName || '--';
    },
    // 设备数：后端 deviceCount，null / 缺字段（旧后端）显示「-」，0 照常显示
    infoDeviceCount() {
      const v = (this.record || {}).deviceCount;
      return v === undefined || v === null || v === '' ? '-' : v;
    },
    infoOwner() {
      const r = this.record || {};
      // 没有人（空值或 0，0 表示无归属）显示「无」
      const v = r.ownerName || r.owner;
      return v !== undefined && v !== null && v !== '' && v !== 0 && v !== '0' ? String(v) : '无';
    },
    // 标题（同时用于标签页标题）：只显示产品名；详情还没加载时为空，标签页回退「设备授权详情」
    pageTitle() {
      const r = this.record;
      if (!r || r.id === undefined) return '';
      return this.productName || (this.pid != null ? '#' + this.pid : '#' + r.id);
    }
  },
  created() {
    if (this.drawer) this.authId = this.id;
    else {
      this.authId = this.$route.query.id;
      if (this.$route.query.tab) this.activeName = this.$route.query.tab;
    }
    this.loadRecord();
  },
  watch: {
    // 同一路径标签页被复用（keep-alive），切换授权时 query.id 变化需同步刷新
    id(id) {
      if (!this.drawer || id === undefined || id === null || id === '') return;
      this.authId = id;
      this.loadRecord();
    },
    '$route.query.id'(id) {
      if (this.drawer) return;
      if (!id || this.$route.name !== 'AuthEdit') return;
      this.authId = id;
      this.loadRecord();
    }
  },
  methods: {
    isMasked,
    randomString,
    keyHint(mode) {
      return mode === 'device_secret' ? '一机一密：每台设备使用自己的 dk/ds，无需产品密钥。'
        : mode === 'addr_only' ? '地址认证：设备凭设备地址登录，无需密钥。' : '';
    },
    // 不调单条接口 /system/auth_device/<id>：先用列表带来的缓存行，再用列表接口按 id 取最新；都没有时只剩 query.productId
    loadRecord() {
      if (!this.authId) return Promise.resolve();
      const cached = readAuthRow(this.authId);
      const q = this.drawer ? {} : this.$route.query;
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
        name: rec.name || '', authMode: rec.authMode || 'product_secret', autoRegister: rec.autoRegister,
        pk, ps, origPk: pk, origPs: ps,
        owner: rec.owner
      };
      this.userOptions = rec.owner !== undefined && rec.owner !== null ? [{ value: rec.owner, label: rec.ownerName || String(rec.owner) }] : [];
      this.productName = rec.productName || (rec.product && rec.product.name) || '';
      if (!this.productName && this.pid != null) {
        getObject('product', this.pid).then(r => { if (r && r.data) { this.productName = r.data.name; this.updateTagTitle(); } }).catch(() => {});
      }
      this.updateTagTitle();
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    // 标签栏标题显示「产品名（所属用户）」
    updateTagTitle() {
      if (this.drawer || this.$route.name !== 'AuthEdit') return;
      updateDetailTag(this, this.pageTitle || '设备授权详情', 'iot/auth/index', 'documentation');
    },
    searchUsers(keyword) {
      if (!this.isAdmin) return Promise.resolve();
      this.userLoading = true;
      return searchUserOptions(keyword).then(list => {
        const cur = this.form.owner;
        if (cur !== undefined && cur !== null && !list.some(o => o.value === cur)) {
          const old = this.userOptions.find(o => o.value === cur);
          list.push(old || { value: cur, label: this.record.ownerName || String(cur) });
        }
        this.userOptions = list;
      }).finally(() => { this.userLoading = false; });
    },
    submit() {
      this.$refs.form.validate(valid => {
        if (!valid) return;
        const data = buildFormBody({ ...this.form, id: this.record.id });
        this.saving = true;
        // 管理员改了所属用户才提交 owner
        const ownerData = this.isAdmin ? ownerFields(this.userOptions, this.form.owner, this.record.owner) : {};
        updateAuth({ ...data, ...ownerData, id: this.record.id }).then(() => {
          this.$modal.msgSuccess('保存成功');
          this.$emit('saved');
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
    }
  }
};
</script>

<style lang="scss" scoped>
.auth-title { font-weight: 500; font-size: 21px; padding: 4px 0; }
.auth-info-bar {
  display: flex; flex-wrap: wrap; gap: 4px 32px; padding: 8px 0 12px; font-size: 14px; line-height: 1.5;
  color: var(--ui-text-primary, #303133);
}
.auth-info-item { display: flex; min-width: 0; max-width: 100%; }
.auth-info-label { flex: none; color: var(--ui-text-tertiary, #909399); }
.auth-info-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
// 抽屉模式：不显示 tab 头（只有一个 tab），内容直接贴标题栏
.app-container.is-drawer {
  padding: 16px 20px;
  ::v-deep .el-tabs__header { display: none; }
  ::v-deep .el-tabs__content { padding: 0; }
}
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
@media (max-width: 767px) {
  .auth-hint, .auth-key-warn { margin-left: 0; width: 100%; }
}

// 手机屏抽屉：标签在输入项上方，控件 100% 宽、16px 字号（避免 iOS 聚焦缩放），保存按钮固定在抽屉底部
@media (max-width: 768px) {
  .app-container.is-drawer {
    padding: 12px 16px 0;
    // el-tabs 内容默认 overflow:hidden，会让 sticky 的保存栏以它为滚动容器而失效
    ::v-deep .el-tabs__content { overflow: visible; }
    ::v-deep .auth-detail-form {
      max-width: 100%;
      .el-form-item { margin-bottom: 16px; }
      .el-form-item__label { float: none; display: block; width: auto !important; text-align: left; line-height: 1.5; padding: 0 0 6px; }
      .el-form-item__content { margin-left: 0 !important; line-height: 1.5; }
      .el-input__inner, .el-select .el-input__inner { height: 40px; line-height: 40px; font-size: 16px; }
      .el-input-group__append .el-button { min-width: 40px; }
      .el-select, .el-input { width: 100%; }
      .auth-mode-item { padding: 12px 14px; }
      .auth-mode-item .el-radio { white-space: normal; display: flex; align-items: center; min-height: 24px; }
      .auth-hint, .auth-key-warn { margin-left: 0; width: 100%; }
      .auth-save-bar {
        position: sticky; bottom: 0; z-index: 2; margin: 0 -16px; padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
        background: var(--ui-surface, #fff); border-top: 1px solid var(--ui-border, rgba(0, 0, 0, 0.08));
        .el-button { width: 100%; height: 44px; font-size: 16px; }
      }
    }
  }
}
</style>

<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
      <el-form-item label="产品" prop="productId">
        <el-select v-model="queryParams.productId" placeholder="请选择产品" clearable filterable remote
                   :remote-method="searchProducts" :loading="productLoading" @change="handleQuery" @focus="searchProducts('')">
          <el-option v-for="p in productOptions" :key="p.id" :label="p.name" :value="p.id" />
        </el-select>
      </el-form-item>
      <el-form-item label="认证方式" prop="authMode">
        <el-select v-model="queryParams.authMode" placeholder="请选择认证方式" clearable>
          <el-option v-for="o in authOptions" :key="o.value" :label="o.label" :value="o.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="通讯协议" prop="transport">
        <el-select v-model="queryParams.transport" placeholder="请选择通讯协议" clearable>
          <el-option v-for="d in dict.type.iot_auth_transport" :key="d.value" :label="d.label" :value="d.value" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
        <el-button icon="el-icon-refresh" size="mini" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button type="primary" icon="el-icon-plus" size="mini" @click="openForm()" v-hasPermi="['system:auth_device:add']">新增</el-button>
      </el-col>
      <right-toolbar :table="table" :showSearch.sync="showSearch" @queryTable="getList" />
    </el-row>

    <el-table v-loading="loading" :data="tableList">
      <el-table-column label="产品" align="center" min-width="140" show-overflow-tooltip>
        <template slot-scope="scope">{{ productLabel(scope.row) }}</template>
      </el-table-column>
      <el-table-column label="认证方式" align="center" width="100">
        <template slot-scope="scope">{{ authLabel(scope.row.authMode) }}</template>
      </el-table-column>
      <el-table-column label="通讯协议" align="center" width="100">
        <template slot-scope="scope">{{ transportLabel(scope.row.transport) }}</template>
      </el-table-column>
      <el-table-column label="协议标识" align="center" prop="protocol" min-width="120" show-overflow-tooltip>
        <template slot-scope="scope">
          <dict-tag :options="dict.type.iot_protocol_id" :value="scope.row.protocol" :show-label="true" />
        </template>
      </el-table-column>
      <el-table-column label="注册类型" align="center" width="100">
        <template slot-scope="scope">
          <dict-tag :options="dict.type.iot_auto_register" :value="scope.row.autoRegister" />
        </template>
      </el-table-column>
      <el-table-column label="产品Key" align="center" width="110">
        <template slot-scope="scope">{{ scope.row.authMode === 'product_secret' ? (scope.row.pk || '--') : '--' }}</template>
      </el-table-column>
      <el-table-column v-if="isAdmin" label="所属用户" align="center" width="110" show-overflow-tooltip>
        <template slot-scope="scope">{{ scope.row.ownerName || scope.row.owner }}</template>
      </el-table-column>
      <el-table-column label="标注" align="center" prop="name" min-width="110" show-overflow-tooltip>
        <template slot-scope="scope">{{ scope.row.name || '--' }}</template>
      </el-table-column>
      <el-table-column label="创建时间" align="center" prop="createTime" width="165">
        <template slot-scope="scope"><span>{{ parseTime(scope.row.createTime) }}</span></template>
      </el-table-column>
      <el-table-column label="操作" align="left" :fixed="isMobile ? false : 'right'" class-name="small-padding fixed-width auth-ops" width="300">
        <template slot-scope="scope">
          <el-button size="mini" type="text" icon="el-icon-edit" @click="openForm(scope.row)" v-hasPermi="['system:auth_device:edit']">编辑</el-button>
          <el-button size="mini" type="text" icon="el-icon-setting" @click="openProtocol(scope.row)" v-hasPermi="['system:auth_device:edit']">协议配置</el-button>
          <el-button v-if="scope.row.authMode === 'product_secret'" size="mini" type="text" icon="el-icon-key"
                     @click="openSecret(scope.row)" v-hasPermi="['system:auth_device:edit']">修改密钥</el-button>
          <el-button size="mini" type="text" style="color:red;" icon="el-icon-delete" @click="handleDelete(scope.row)" v-hasPermi="['system:auth_device:remove']">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <pagination v-show="total>0" :total="total" :page.sync="queryParams.pageNum" :limit.sync="queryParams.pageSize" @pagination="getList" />

    <el-drawer :title="form.id ? '编辑设备授权' : '新增设备授权'" :visible.sync="formOpen" direction="rtl"
               :size="isMobile ? '92%' : '480px'" append-to-body :wrapper-closable="false">
      <el-form ref="form" :model="form" :rules="rules" label-width="90px" class="auth-form">
        <el-form-item label="产品" prop="productId">
          <el-select v-model="form.productId" placeholder="请选择产品" filterable remote :disabled="!!form.id"
                     :remote-method="searchProducts" :loading="productLoading" style="width:100%" @focus="searchProducts('')">
            <el-option v-for="p in productOptions" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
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
        <el-form-item label="协议标识" prop="protocol">
          <el-select v-model="form.protocol" placeholder="协议标识" style="width:100%">
            <el-option v-for="d in dict.type.iot_protocol_id" :key="d.value" :label="`${d.label}(${d.value})`" :value="d.value" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="transportSupported" label="通讯协议" prop="transport">
          <el-select v-model="form.transport" clearable placeholder="通讯协议" style="width:100%">
            <el-option v-for="d in dict.type.iot_auth_transport" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="注册类型" prop="autoRegister">
          <el-select v-model="form.autoRegister" placeholder="请选择注册类型" style="width:100%">
            <el-option v-for="d in dict.type.iot_auto_register" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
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
          <el-alert v-if="form.id" title="警告:更新密钥会导致旧设备无法连接!" type="warning" :closable="false" />
        </template>
        <div v-else class="auth-hint">{{ keyHint(form.authMode) }}</div>
        <el-form-item label="标注" prop="name">
          <el-input v-model="form.name" maxlength="64" placeholder="如：生产环境、测试设备" />
        </el-form-item>
      </el-form>
      <div class="auth-form-footer">
        <el-button @click="formOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </div>
    </el-drawer>

    <el-dialog title="设置产品密钥" :visible.sync="secretOpen" width="480px" append-to-body custom-class="auth-dialog">
      <el-form ref="keyForm" status-icon :rules="keyRules" :model="secret" label-width="80px">
        <el-form-item label="产品Key" prop="key">
          <el-input v-model="secret.key" placeholder="请输入产品Key">
            <el-button slot="append" icon="el-icon-refresh" @click="secret.key = randomString(8)" />
          </el-input>
        </el-form-item>
        <el-form-item label="产品密钥" prop="value">
          <el-input v-model="secret.value" placeholder="请输入产品密钥">
            <el-button slot="append" icon="el-icon-refresh" @click="secret.value = randomString(16)" />
          </el-input>
        </el-form-item>
        <el-alert title="警告:更新密钥会导致旧设备无法连接!" type="warning" :closable="false" style="margin-bottom:10px;"/>
        <el-form-item>
          <el-button type="primary" :loading="saving" @click="saveSecret">更新</el-button>
        </el-form-item>
      </el-form>
    </el-dialog>

    <component
      :is="editorComp"
      v-if="editorProduct && editorComp"
      ref="protocolEditor"
      :product="editorProduct"
      :protocol-name="protocolName"
      :help-html="helpHtml"
      v-bind="editorProps"
      @saved="getList" />
  </div>
</template>

<script>
import { queryObject, getObject } from '@/api/iot/table';
import ProtocolConfigEditor from '@/views/iot/product/components/protocolConfigEditor.vue';
import { findProtocol } from '@/views/iot/product/components/protocolRegistry';
import { AUTH_OPTIONS, AUTH_ADDR_RISK_TIP } from '@/views/iot/product/components/authModes';
import { AUTH_TABLE, readPkPs, buildFormBody, buildSecretBody, createAuth, updateAuth, deleteAuth, authErrorMessage } from '@/views/iot/product/components/authSupport';
import { checkRegx, randomString } from '@/assets/js/iot';

// 设备授权：auth_device 记录的独立管理页（原产品详情页「登录方式」块）。
// 普通用户只能看到自己的记录（服务端过滤），管理员看到全部。
export default {
  name: 'Auth',
  dicts: ['iot_protocol_id', 'iot_auto_register', 'iot_auth_transport'],
  data() {
    return {
      table: AUTH_TABLE,
      ownPath: '',
      loading: true,
      showSearch: true,
      total: 0,
      tableList: [],
      queryParams: { pageNum: 1, pageSize: 10, productId: undefined, authMode: undefined, transport: undefined },
      authOptions: AUTH_OPTIONS,
      addrRiskTip: AUTH_ADDR_RISK_TIP,
      // 产品下拉选项（自己的 + 公共的）与 id → 名称缓存（列表里缺 productName 时回退用）
      productOptions: [],
      productLoading: false,
      productNames: {},
      isMobile: window.innerWidth < 768,
      formOpen: false,
      saving: false,
      form: this.emptyForm(),
      secretOpen: false,
      secret: { id: undefined, key: '', value: '', orig: {} },
      editorComp: null,
      editorProps: {},
      editorProduct: null,
      protocolName: '',
      helpHtml: '',
      rules: {
        productId: [{ required: true, message: '请选择产品', trigger: 'change' }],
        authMode: [{ required: true, message: '请选择认证方式', trigger: 'change' }],
        protocol: [{ required: true, message: '协议标识不能为空', trigger: 'change' }],
        autoRegister: [{ required: true, message: '请选择注册类型', trigger: 'change' }],
        pk: [{ required: true, len: 8, validator: checkRegx, message: '只能大小写字母，数字组成的8位字符串', trigger: 'blur' }],
        ps: [{ required: true, len: 16, validator: checkRegx, message: '只能大小写字母，数字组成的16位字符串', trigger: 'blur' }]
      },
      keyRules: {
        key: [{ required: true, len: 8, validator: checkRegx, message: '只能大小写字母，数字组成的8位字符串', trigger: 'blur' }],
        value: [{ required: true, len: 16, validator: checkRegx, message: '只能大小写字母，数字组成的16位字符串', trigger: 'blur' }]
      }
    };
  },
  computed: {
    user() {
      return (this.$store && this.$store.state && this.$store.state.user) || {};
    },
    isAdmin() {
      const u = this.user;
      return (u.roles || []).includes('admin') || (u.permissions || []).includes('*:*:*');
    },
    // 没有 transport 列的后端：记录里没有该键，整列和表单项隐藏
    transportSupported() {
      if (this.form.id) return this.form.hasTransport;
      return !this.tableList.length || this.tableList.some(r => 'transport' in r);
    }
  },
  watch: {
    // 页面标签被缓存复用，从产品详情带不同产品跳转过来时重新过滤；只处理指向本实例自己路由的跳转
    '$route.query.productId'(id) {
      if (!id || this.$route.path !== this.ownPath) return;
      this.applyProductFilter(id);
      this.queryParams.pageNum = 1;
      this.getList();
    }
  },
  created() {
    this.ownPath = this.$route.path;
    const id = this.$route.query.productId;
    if (id) this.applyProductFilter(id);
    this.getList();
  },
  methods: {
    randomString,
    emptyForm() {
      return { id: undefined, productId: undefined, name: '', authMode: 'product_secret', protocol: undefined, autoRegister: undefined, transport: undefined, hasTransport: true, origTransport: undefined, pk: '', ps: '' };
    },
    keyHint(mode) {
      return mode === 'device_secret' ? '一机一密：每台设备使用自己的 dk/ds，无需产品密钥。'
        : mode === 'addr_only' ? '地址认证：设备凭设备地址登录，无需密钥。' : '';
    },
    authLabel(mode) {
      const o = this.authOptions.find(i => i.value === mode);
      return o ? o.label : (mode || '--');
    },
    transportLabel(v) {
      if (v === '' || v === null || v === undefined) return '--';
      const hit = (this.dict.type.iot_auth_transport || []).find(o => String(o.value) === String(v));
      return hit ? hit.label : v;
    },
    productLabel(row) {
      return row.productName || this.productNames[row.productId] || row.productId;
    },
    rememberProducts(list) {
      (list || []).forEach(p => { if (p && p.id !== undefined) this.$set(this.productNames, p.id, p.name); });
    },
    // 预选产品（?productId）：先放一个占位选项，再补查名称
    applyProductFilter(id) {
      this.queryParams.productId = isNaN(Number(id)) ? id : Number(id);
      this.ensureProductName(this.queryParams.productId);
    },
    ensureProductName(id) {
      if (id === undefined || id === null || id === '') return Promise.resolve();
      if (this.productNames[id] !== undefined) return Promise.resolve();
      this.$set(this.productNames, id, '');
      return getObject('product', id).then(res => {
        if (res && res.data) this.rememberProducts([res.data]);
      }).catch(() => {}).then(() => {
        if (!this.productNames[id]) this.$set(this.productNames, id, String(id));
        // 让下拉框能显示已选产品的名称
        if (!this.productOptions.some(p => String(p.id) === String(id))) this.productOptions.push({ id, name: this.productNames[id] });
      });
    },
    // 可选产品 = 自己的 + 公共的（scope = public）
    searchProducts(keyword) {
      const base = { pageNum: 1, pageSize: 50 };
      if (keyword) base['name[like]'] = keyword;
      const reqs = [queryObject('product', { ...base, scope: 'public' })];
      if (this.user.id !== undefined) reqs.unshift(queryObject('product', { ...base, owner: this.user.id }));
      this.productLoading = true;
      return Promise.all(reqs.map(r => r.catch(() => null))).then(results => {
        const map = new Map();
        results.forEach(res => ((res && res.rows) || []).forEach(p => { if (!map.has(String(p.id))) map.set(String(p.id), p); }));
        const list = Array.from(map.values());
        // 已选中的产品（预选、编辑）必须保留在选项里，否则下拉显示成 id
        [this.queryParams.productId, this.form.productId].forEach(id => {
          if (id !== undefined && id !== null && id !== '' && !map.has(String(id))) {
            list.push({ id, name: this.productNames[id] || String(id) });
          }
        });
        this.rememberProducts(list);
        this.productOptions = list;
      }).finally(() => { this.productLoading = false; });
    },
    getList() {
      this.loading = true;
      const q = { pageNum: this.queryParams.pageNum, pageSize: this.queryParams.pageSize, 'orderBy[desc]': 'createTime' };
      ['productId', 'authMode', 'transport'].forEach(k => {
        if (this.queryParams[k] !== undefined && this.queryParams[k] !== null && this.queryParams[k] !== '') q[k] = this.queryParams[k];
      });
      return queryObject(this.table, q).then(res => {
        this.tableList = (res && res.rows) || [];
        this.total = (res && res.total) || 0;
        // 后端没给 productName 时，按 id 补查产品名称
        this.tableList.forEach(r => { if (!r.productName) this.ensureProductName(r.productId); });
      }).finally(() => { this.loading = false; });
    },
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    resetQuery() {
      this.resetForm('queryForm');
      this.queryParams.productId = undefined;
      this.handleQuery();
    },
    defaultOption(list, preferred) {
      if (preferred !== undefined && preferred !== null && preferred !== '') return preferred;
      return list && list.length ? list[0].value : undefined;
    },
    openForm(rec) {
      if (rec) {
        const { pk, ps } = readPkPs(rec);
        this.form = {
          id: rec.id, productId: rec.productId, name: rec.name || '', authMode: rec.authMode || 'product_secret',
          protocol: rec.protocol, autoRegister: rec.autoRegister,
          hasTransport: 'transport' in rec, transport: rec.transport || undefined, origTransport: rec.transport || undefined,
          pk, ps
        };
        this.ensureProductName(rec.productId);
      } else {
        this.form = {
          ...this.emptyForm(),
          productId: this.queryParams.productId,
          protocol: this.defaultOption(this.dict.type.iot_protocol_id),
          autoRegister: this.defaultOption(this.dict.type.iot_auto_register),
          pk: randomString(8), ps: randomString(16)
        };
      }
      this.searchProducts('');
      this.formOpen = true;
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    submit() {
      this.$refs.form.validate(valid => {
        if (!valid) return;
        const f = this.form;
        const data = buildFormBody(f, this.transportSupported);
        this.saving = true;
        const req = f.id ? updateAuth({ ...data, id: f.id }) : createAuth({ ...data, productId: f.productId });
        req.then(() => {
          this.$modal.msgSuccess('保存成功');
          this.formOpen = false;
          return this.getList();
        }).catch(e => this.onWriteError(e, true)).finally(() => { this.saving = false; });
      });
    },
    openSecret(rec) {
      const { pk, ps } = readPkPs(rec);
      this.secret = { id: rec.id, key: pk, value: ps, orig: { pk, ps } };
      this.secretOpen = true;
      this.$nextTick(() => this.$refs.keyForm && this.$refs.keyForm.clearValidate());
    },
    saveSecret() {
      this.$refs.keyForm.validate(valid => {
        if (!valid) return;
        const body = buildSecretBody(this.secret.id, this.secret.orig, this.secret.key, this.secret.value);
        if (!body) { this.secretOpen = false; return; }
        this.saving = true;
        updateAuth(body).then(() => {
          this.$modal.msgSuccess('保存成功');
          this.secretOpen = false;
          return this.getList();
        }).catch(e => this.onWriteError(e, false)).finally(() => { this.saving = false; });
      });
    },
    // 服务端提示原样显示（含「无权使用该产品」）；唯一键冲突翻译成中文
    onWriteError(e, closeForm) {
      const { msg, duplicateOwner } = authErrorMessage(e);
      this.$modal.msgError(msg);
      if (duplicateOwner) {
        if (closeForm) this.formOpen = false;
        return this.getList();
      }
    },
    handleDelete(rec) {
      this.$modal.confirm('确认删除设备授权「' + (rec.name || rec.id) + '」？删除后使用它接入的设备将无法登录。').then(() => {
        return deleteAuth(rec.id).catch(e => { this.$modal.msgError(authErrorMessage(e).msg); throw e; });
      }).then(() => {
        this.$modal.msgSuccess('删除成功');
        return this.getList();
      }).catch(() => {});
    },
    // 协议配置：转换配置编辑器按记录模式读写这一行的 protocolConfig；Modbus 等写产品物模型的编辑器仍按产品打开
    openProtocol(rec) {
      const { entry, hit } = findProtocol(rec.protocol, this.dict.type.iot_protocol_id);
      this.protocolName = hit && hit.label ? hit.label : String(rec.protocol);
      this.helpHtml = entry ? entry.help : '';
      const name = this.productLabel(rec);
      if (entry && entry.editor !== ProtocolConfigEditor) {
        return getObject('product', rec.productId).then(res => {
          if (!res || !res.data) return;
          this.editorProps = {};
          this.editorComp = entry.editor;
          this.editorProduct = res.data;
          this.$nextTick(() => this.$refs.protocolEditor.open());
        });
      }
      this.editorProps = { recordTable: AUTH_TABLE, recordId: rec.id };
      this.editorComp = ProtocolConfigEditor;
      this.editorProduct = { id: rec.productId, name };
      this.$nextTick(() => this.$refs.protocolEditor.open());
    }
  }
};
</script>

<style lang="scss" scoped>
::v-deep .auth-ops .cell { white-space: nowrap; }
.auth-form { padding: 0 20px; }
.auth-form-footer { padding: 10px 20px; text-align: right; }
.auth-hint { margin: 0 0 10px 90px; font-size: 13px; color: #909399; }
.auth-risk-tip { margin: 8px 0; font-size: 13px; color: #e6a23c; line-height: 1.5; i { margin-right: 4px; } }
.auth-mode-group { display: block; width: 100%; }
.auth-mode-item {
  padding: 10px 14px; margin-bottom: 10px; border: 1px solid #dcdfe6; border-radius: 4px; cursor: pointer;
  line-height: 1.5; transition: border-color .2s, background-color .2s;
  &:hover { border-color: #c0c4cc; }
  &.is-active { border-color: #409eff; background-color: #ecf5ff; }
}
.auth-mode-desc { margin: 4px 0 0 24px; font-size: 12px; line-height: 1.6; color: #909399; white-space: normal; word-break: break-all; }
</style>
<style lang="scss">
.auth-dialog { max-width: 92vw; }
</style>

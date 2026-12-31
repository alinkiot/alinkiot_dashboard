<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
      <el-form-item v-if="isAdmin" label="所属用户" prop="owner">
        <!-- 必选，没有「全部」：默认选中路由 owner 或下拉第一个；切换后重新查询 -->
        <el-select v-model="queryParams.owner" placeholder="请选择所属用户" filterable remote
                   :remote-method="searchFilterUsers" :loading="filterUserLoading" @change="handleOwnerChange" @focus="searchFilterUsers('')">
          <el-option v-for="u in filterUserOptions" :key="u.value" :label="u.label" :value="u.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品" prop="productId">
        <!-- 管理员：选项限定为所选所属用户名下有授权记录的产品；没有所属用户控件（非管理员）或取数降级时为全部可见产品 -->
        <el-select v-model="queryParams.productId" :placeholder="ownerNoProduct ? '该用户名下暂无授权产品' : '请选择产品'" :disabled="ownerNoProduct"
                   clearable filterable remote
                   :remote-method="searchFilterProducts" :loading="productLoading || ownerProductsLoading" @change="handleQuery" @focus="searchFilterProducts('')">
          <el-option v-for="p in filterProductOptions" :key="p.id" :label="p.name" :value="p.id" />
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
      <el-col :span="1.5">
        <el-button type="danger" plain icon="el-icon-delete" size="mini" :disabled="!selection.length" @click="handleBatchDelete" v-hasPermi="['system:auth_device:remove']">删除</el-button>
      </el-col>
      <right-toolbar :table="table" :showSearch.sync="showSearch" @queryTable="getList" />
    </el-row>

    <el-table ref="authTable" v-loading="loading" :empty-text="ownerEmpty ? '暂无可选的所属用户' : '暂无数据'" :data="tableList" row-key="id" @selection-change="selection = $event">
      <el-table-column type="selection" width="50" align="center" />
      <el-table-column label="产品" align="center" min-width="180" show-overflow-tooltip>
        <template slot-scope="scope"><el-button type="text" size="mini" @click="handleDetail(scope.row)">{{ productLabel(scope.row) }}</el-button></template>
      </el-table-column>
      <el-table-column label="认证方式" align="center" min-width="120">
        <template slot-scope="scope">{{ authLabel(scope.row.authMode) }}</template>
      </el-table-column>
      <el-table-column label="通讯协议" align="center" min-width="110">
        <template slot-scope="scope">{{ transportLabel(scope.row.transport) }}</template>
      </el-table-column>
      <el-table-column label="注册类型" align="center" min-width="100">
        <template slot-scope="scope">
          <dict-tag :options="dict.type.iot_auto_register" :value="scope.row.autoRegister" />
        </template>
      </el-table-column>
      <el-table-column v-if="isAdmin" label="所属用户" align="center" min-width="110" show-overflow-tooltip>
        <template slot-scope="scope">{{ scope.row.ownerName || scope.row.owner }}</template>
      </el-table-column>
      <el-table-column label="设备数" align="center" min-width="80">
        <template slot-scope="scope">{{ deviceCountText(scope.row.deviceCount) }}</template>
      </el-table-column>
      <el-table-column label="创建时间" align="center" prop="createTime" min-width="170">
        <template slot-scope="scope"><span>{{ parseTime(scope.row.createTime) }}</span></template>
      </el-table-column>
      <el-table-column label="操作" align="center" class-name="small-padding fixed-width auth-ops" width="100">
        <template slot-scope="scope">
          <el-button size="mini" type="text" icon="el-icon-info" @click="handleDetail(scope.row)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <pagination v-show="total>0" :total="total" :page.sync="queryParams.pageNum" :limit.sync="queryParams.pageSize" @pagination="getList" />

    <el-drawer title="新增设备授权" :visible.sync="formOpen" direction="rtl"
               :size="isMobile ? '92%' : '480px'" append-to-body :wrapper-closable="false">
      <el-form ref="form" :model="form" :rules="rules" label-width="90px" class="auth-form">
        <el-form-item label="产品" prop="productId">
          <el-select v-model="form.productId" placeholder="请选择产品" filterable remote :disabled="!!form.id"
                     :remote-method="searchProducts" :loading="productLoading" style="width:100%" @focus="searchProducts('')">
            <el-option v-for="p in productOptions" :key="p.id" :label="p.name" :value="p.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="isAdmin" label="所属用户" prop="owner">
          <!-- 只有管理员能指定所属用户（后端：用户列表和 owner 仅管理员可用）；默认是自己 -->
          <el-select v-model="form.owner" placeholder="请选择所属用户" filterable remote
                     :remote-method="searchUsers" :loading="userLoading" style="width:100%" @focus="searchUsers('')">
            <el-option v-for="u in userOptions" :key="u.value" :label="u.label" :value="u.value" />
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
        <el-form-item v-if="transportSupported" label="通讯协议" prop="transport">
          <el-select v-model="form.transport" clearable placeholder="通讯协议" style="width:100%">
            <el-option v-for="d in dict.type.iot_auth_transport" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="注册类型" prop="autoRegister">
          <el-select v-model="form.autoRegister" :disabled="!isAdmin" placeholder="请选择注册类型" style="width:100%">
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
          <el-alert class="auth-key-warn" v-if="form.id" title="警告:更新密钥会导致旧设备无法连接!" type="warning" :closable="false" />
        </template>
        <div v-else class="auth-hint">{{ keyHint(form.authMode) }}</div>
        <el-form-item label="备注" prop="name">
          <el-input v-model="form.name" maxlength="64" placeholder="如：生产环境、测试设备" />
        </el-form-item>
      </el-form>
      <div class="auth-form-footer">
        <el-button @click="formOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </div>
    </el-drawer>

  </div>
</template>

<script>
import { queryObject, getObject } from '@/api/iot/table';
import { AUTH_OPTIONS, AUTH_ADDR_RISK_TIP } from '@/views/iot/product/components/authModes';
import { AUTH_TABLE, userOption, searchUserOptions, ownerFields, buildFormBody, rememberAuthRow, createAuth, deleteAuth, authErrorMessage } from '@/views/iot/product/components/authSupport';
import { checkRegx, randomString } from '@/assets/js/iot';
import { isAdmin, currentOwnerId as ownerId } from '@/utils/account';

// 设备授权：auth_device 记录的独立管理页（原产品详情页「登录方式」块）。
// 普通用户只能看到自己的记录（服务端过滤），管理员看到全部。
export default {
  name: 'Auth',
  dicts: ['iot_auto_register', 'iot_auth_transport'],
  data() {
    return {
      table: AUTH_TABLE,
      ownPath: '',
      loading: true,
      showSearch: true,
      total: 0,
      tableList: [],
      selection: [],
      queryParams: { pageNum: 1, pageSize: 10, productId: undefined, owner: undefined, authMode: undefined, transport: undefined },
      authOptions: AUTH_OPTIONS,
      addrRiskTip: AUTH_ADDR_RISK_TIP,
      // 产品下拉选项（自己的 + 公共的）与 id → 名称缓存（列表里缺 productName 时回退用）
      productOptions: [],
      productLoading: false,
      productNames: {},
      // 搜索栏「产品」下拉选项；ownerProductIds 为所选所属用户名下有授权记录的产品 id 列表，null 表示不收窄
      filterProductOptions: [],
      ownerProductIds: null,
      ownerProductsLoading: false,
      // 搜索栏「所属用户」下拉选项（管理员）
      filterUserOptions: [],
      filterUserLoading: false,
      // 管理员取不到任何所属用户
      ownerEmpty: false,
      defaultOwner: undefined,
      // 所属用户下拉选项 { value: 用户id, label: 昵称(用户名) }
      userOptions: [],
      userLoading: false,
      isMobile: window.innerWidth < 768,
      formOpen: false,
      saving: false,
      form: this.emptyForm(),
      rules: {
        productId: [{ required: true, message: '请选择产品', trigger: 'change' }],
        authMode: [{ required: true, message: '请选择认证方式', trigger: 'change' }],
        autoRegister: [{ required: isAdmin(), message: '请选择注册类型', trigger: 'change' }],
        pk: [{ required: true, len: 8, validator: checkRegx, message: '只能大小写字母，数字组成的8位字符串', trigger: 'blur' }],
        ps: [{ required: true, len: 16, validator: checkRegx, message: '只能大小写字母，数字组成的16位字符串', trigger: 'blur' }]
      }
    };
  },
  computed: {
    user() {
      return (this.$store && this.$store.state && this.$store.state.user) || {};
    },
    isAdmin() {
      return isAdmin();
    },
    // 所选所属用户名下没有任何授权记录
    ownerNoProduct() {
      return Array.isArray(this.ownerProductIds) && this.ownerProductIds.length === 0;
    },
    // 没有 transport 列的后端：记录里没有该键，整列和表单项隐藏
    transportSupported() {
      if (this.form.id) return this.form.hasTransport;
      return !this.tableList.length || this.tableList.some(r => 'transport' in r);
    }
  },
  watch: {
    // 页面标签被缓存复用：从产品详情 / 设备详情带 ?productId=、?owner= 跳转过来时按它们过滤；
    // 从侧边栏点菜单进来（没有参数）时恢复为全部；点顶部标签回来（参数与上次应用的相同）不重置。
    // 只处理指向本实例自己路由的跳转
    '$route.query'(q) {
      if (this.$route.path !== this.ownPath) return;
      const id = (q && q.productId) || '';
      const owner = this.isAdmin && q && q.owner ? q.owner : '';
      if (String(id) === this.appliedProductId && String(owner) === this.appliedOwner) return;
      this.appliedProductId = String(id);
      this.appliedOwner = String(owner);
      if (id) this.applyProductFilter(id);
      else this.queryParams.productId = undefined;
      if (owner) this.applyOwnerFilter(owner);
      else if (this.isAdmin) this.queryParams.owner = this.defaultOwner;
      this.queryParams.pageNum = 1;
      this.loadOwnerProducts();
      this.getList();
    }
  },
  created() {
    this.ownPath = this.$route.path;
    const id = this.$route.query.productId;
    this.appliedProductId = id ? String(id) : '';
    if (id) this.applyProductFilter(id);
    const owner = this.isAdmin ? this.$route.query.owner : '';
    this.appliedOwner = owner ? String(owner) : '';
    if (owner) this.applyOwnerFilter(owner);
    // 管理员：所属用户默认值就绪后才发第一次列表请求
    if (this.isAdmin) this.initOwner(owner).then(() => { this.loadOwnerProducts(); return this.getList(); });
    else this.getList();
  },
  methods: {
    randomString,
    emptyForm() {
      return { id: undefined, owner: undefined, productId: undefined, name: '', authMode: 'product_secret', autoRegister: undefined, transport: undefined, hasTransport: true, origTransport: undefined, pk: '', ps: '', origPk: '', origPs: '' };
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
    // 设备数：null / 缺字段（旧后端）显示「-」，0 照常显示
    deviceCountText(v) {
      return v === undefined || v === null || v === '' ? '-' : v;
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
    // 可选产品以后端返回的产品列表为准（自己的、公共的、自己名下设备在用的），前端不再按 owner / scope 过滤
    searchProducts(keyword) {
      const base = { pageNum: 1, pageSize: 50 };
      if (keyword) base['name[like]'] = keyword;
      const reqs = [queryObject('product', base)];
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
    // 取所选所属用户名下有授权记录的产品：通用列表接口按 owner 过滤，每页 500 条，最多 2000 条；
    // 接口没有「只取某一列」的能力，取整行后前端提取 productId / productName。
    // 不做去重：后端保证同一所属用户在同一产品下只有一条授权（产品+所属者唯一），按所属用户取到的 productId 本身不重复。
    // 超过上限或分页拿不全时降级为不收窄（ownerProductIds = null）并在控制台警告
    loadOwnerProducts() {
      const owner = this.queryParams.owner;
      const token = (this.ownerProductsToken = (this.ownerProductsToken || 0) + 1);
      if (!this.isAdmin || owner === undefined || owner === null || owner === '') {
        this.ownerProductIds = null;
        return this.searchFilterProducts('');
      }
      const PAGE = 500, MAX = 2000;
      const ids = [];
      this.ownerProductsLoading = true;
      const fetchPage = (pageNum, got) => queryObject(this.table, { pageNum, pageSize: PAGE, owner }).then(res => {
        const rows = (res && res.rows) || [];
        const total = (res && res.total) || 0;
        if (total > MAX) throw new Error('该用户授权记录 ' + total + ' 条，超过 ' + MAX + ' 条上限');
        rows.forEach(r => {
          if (r.productId === undefined || r.productId === null || r.productId === '') return;
          if (r.productName) this.$set(this.productNames, r.productId, r.productName);
          ids.push(r.productId);
        });
        got += rows.length;
        if (got >= total) return;
        if (!rows.length || rows.length < PAGE) throw new Error('分页返回不足，total=' + total + '，已取 ' + got);
        return fetchPage(pageNum + 1, got);
      });
      return fetchPage(1, 0).then(() => ids, e => {
        console.warn('[设备授权] 无法取全该所属用户的授权产品，产品下拉不收窄：', e && e.message);
        return null;
      }).then(list => {
        if (token !== this.ownerProductsToken) return;
        this.ownerProductIds = list;
        // 补查缺名称的产品
        return list ? Promise.all(list.filter(id => !this.productNames[id]).map(id => this.ensureProductName(id))) : null;
      }).finally(() => {
        if (token === this.ownerProductsToken) this.ownerProductsLoading = false;
      }).then(() => token === this.ownerProductsToken ? this.searchFilterProducts('') : null);
    },
    // 搜索栏产品下拉：已按所属用户收窄时在该用户的产品里本地按名称过滤，否则查全部可见产品
    searchFilterProducts(keyword) {
      if (!Array.isArray(this.ownerProductIds)) {
        return this.searchProducts(keyword).then(() => { this.filterProductOptions = this.productOptions.slice(); });
      }
      const kw = (keyword || '').toLowerCase();
      const list = this.ownerProductIds
        .map(id => ({ id, name: this.productNames[id] || String(id) }))
        .filter(p => !kw || String(p.name).toLowerCase().includes(kw));
      this.filterProductOptions = list;
      return Promise.resolve();
    },
    getList() {
      if (this.isAdmin && this.ownerEmpty) {
        this.tableList = []; this.total = 0; this.selection = []; this.loading = false;
        return Promise.resolve();
      }
      this.loading = true;
      const q = { pageNum: this.queryParams.pageNum, pageSize: this.queryParams.pageSize, 'orderBy[desc]': 'createTime' };
      ['productId', 'owner', 'authMode', 'transport'].forEach(k => {
        if (this.queryParams[k] !== undefined && this.queryParams[k] !== null && this.queryParams[k] !== '') q[k] = this.queryParams[k];
      });
      return queryObject(this.table, q).then(res => {
        this.selection = [];
        this.tableList = (res && res.rows) || [];
        this.total = (res && res.total) || 0;
        // 后端没给 productName 时，按 id 补查产品名称
        this.tableList.forEach(r => { if (!r.productName) this.ensureProductName(r.productId); });
      }).finally(() => { this.loading = false; });
    },
    // 管理员默认所属用户：路由 owner 优先，否则下拉（远程搜索第一页）第一项；取不到则列表置空并提示
    initOwner(routeOwner) {
      if (routeOwner) { this.defaultOwner = this.queryParams.owner; return Promise.resolve(); }
      return searchUserOptions('').then(list => list || []).catch(() => []).then(list => {
        if (list.length) {
          this.filterUserOptions = list;
          this.defaultOwner = list[0].value;
          this.queryParams.owner = this.defaultOwner;
        } else {
          this.ownerEmpty = true;
        }
      });
    },
    // 切换所属用户：产品下拉重新收窄，已选产品不在新用户的授权产品里才清空，在范围内保留；然后回第一页查询
    handleOwnerChange() {
      this.queryParams.pageNum = 1;
      return this.loadOwnerProducts().then(() => {
        const pid = this.queryParams.productId;
        if (pid !== undefined && pid !== null && pid !== '' && Array.isArray(this.ownerProductIds) &&
            !new Set(this.ownerProductIds.map(String)).has(String(pid))) {
          this.queryParams.productId = undefined;
        }
        return this.searchFilterProducts('');
      }).then(() => this.handleQuery());
    },
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    resetQuery() {
      this.resetForm('queryForm');
      this.queryParams.productId = undefined;
      this.queryParams.owner = this.isAdmin ? this.defaultOwner : undefined;
      this.loadOwnerProducts();
      this.handleQuery();
    },
    defaultOption(list, preferred) {
      if (preferred !== undefined && preferred !== null && preferred !== '') return preferred;
      return list && list.length ? list[0].value : undefined;
    },
    // 预选所属用户（?owner）：补查昵称后再放进选项，下拉框才能显示名称
    applyOwnerFilter(id) {
      const v = isNaN(Number(id)) ? id : Number(id);
      this.queryParams.owner = v;
      if (this.filterUserOptions.some(o => String(o.value) === String(v))) return;
      getObject('user', v).then(res => {
        const u = res && res.data;
        return u ? { ...userOption(u), value: v } : { value: v, label: String(v) };
      }).catch(() => ({ value: v, label: String(v) })).then(opt => {
        if (!this.filterUserOptions.some(o => String(o.value) === String(v))) this.filterUserOptions.push(opt);
      });
    },
    // 搜索栏所属用户（仅管理员）；已选中的用户必须留在选项里
    searchFilterUsers(keyword) {
      if (!this.isAdmin) return Promise.resolve();
      this.filterUserLoading = true;
      return searchUserOptions(keyword).then(list => {
        const cur = this.queryParams.owner;
        if (cur !== undefined && cur !== null && cur !== '' && !list.some(o => String(o.value) === String(cur))) {
          const old = this.filterUserOptions.find(o => String(o.value) === String(cur));
          list.push(old || { value: cur, label: String(cur) });
        }
        this.filterUserOptions = list;
      }).finally(() => { this.filterUserLoading = false; });
    },
    // 按用户名/昵称搜索用户（仅管理员）；当前选中的用户（默认是自己）必须留在选项里，否则下拉显示成 id
    searchUsers(keyword) {
      if (!this.isAdmin) return Promise.resolve();
      this.userLoading = true;
      return searchUserOptions(keyword).then(list => {
        const cur = this.form.owner;
        if (cur !== undefined && !list.some(o => o.value === cur)) {
          const old = this.userOptions.find(o => o.value === cur);
          list.push(old || { value: cur, label: String(cur) === String(ownerId()) ? (this.user.name || String(cur)) : String(cur) });
        }
        this.userOptions = list;
      }).finally(() => { this.userLoading = false; });
    },
    openForm() {
      this.form = {
        ...this.emptyForm(),
        owner: ownerId(),
        productId: this.queryParams.productId,
        autoRegister: this.isAdmin ? this.defaultOption(this.dict.type.iot_auto_register) : '0',
        pk: randomString(8), ps: randomString(16)
      };
      this.userOptions = this.user.id !== undefined ? [{ value: this.user.id, label: this.user.name || String(this.user.id) }] : [];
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
        createAuth({ ...data, productId: f.productId, ...(this.isAdmin ? ownerFields(this.userOptions, f.owner, ownerId()) : {}) }).then(() => {
          this.$modal.msgSuccess('保存成功');
          this.formOpen = false;
          return this.getList();
        }).catch(e => this.onWriteError(e, true)).finally(() => { this.saving = false; });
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
    // 进入授权详情页（与产品列表的「详情」一致）
    handleDetail(rec) {
      rememberAuthRow(rec);
      const project = this.$route.params.project;
      this.$router.push({ path: (project ? '/' + project : '') + '/device/authEdit', query: { id: rec.id, productId: rec.productId } });
    },
    handleBatchDelete() {
      const rows = this.selection.slice();
      if (!rows.length) return;
      const label = r => r.name || r.id;
      const shown = rows.slice(0, 5).map(r => '「' + label(r) + '」').join('、');
      const more = rows.length > 5 ? ' 等 ' + rows.length + ' 条' : '';
      this.$modal.confirm('确认删除选中的 ' + rows.length + ' 条设备授权：' + shown + more + '？删除后使用它们接入的设备将无法登录。').then(async () => {
        const failed = [];
        for (const r of rows) {
          try { await deleteAuth(r.id); } catch (e) { failed.push(label(r) + '（' + authErrorMessage(e).msg + '）'); }
        }
        await this.getList();
        if (!failed.length) this.$modal.msgSuccess('删除成功');
        else this.$modal.msgError('删除失败 ' + failed.length + ' 条：' + failed.slice(0, 3).join('；') + (failed.length > 3 ? ' 等' : ''));
      }).catch(() => {});
    }
  }
};
</script>

<style lang="scss" scoped>
::v-deep .auth-ops .cell { white-space: nowrap; }
::v-deep .el-table .cell { white-space: nowrap; }
.auth-form { padding: 0 20px; }
.auth-form-footer { padding: 10px 20px; text-align: right; }
.auth-key-warn.el-alert--warning { background-color: var(--ui-warning-bg, #fdf6ec); ::v-deep .el-alert__title { color: var(--ui-warning-text, #e6a23c); } }
.auth-hint { margin: 0 0 10px 90px; font-size: 13px; color: var(--ui-text-tertiary, #909399); }
.auth-risk-tip { margin: 8px 0; font-size: 13px; color: var(--ui-warning-text, #e6a23c); line-height: 1.5; i { margin-right: 4px; } }
.auth-mode-group { display: block; width: 100%; }
.auth-mode-item {
  padding: 10px 14px; margin-bottom: 10px; border: 1px solid var(--ui-border, #dcdfe6); border-radius: 4px; cursor: pointer;
  line-height: 1.5; transition: border-color .2s, background-color .2s;
  &:hover { border-color: var(--ui-text-tertiary, #c0c4cc); }
  &.is-active { border-color: var(--current-color, #409eff); background-color: var(--ui-info-bg, #ecf5ff); }
}
.auth-mode-desc { margin: 4px 0 0 24px; font-size: 12px; line-height: 1.6; color: var(--ui-text-tertiary, #909399); white-space: normal; word-break: break-all; }
</style>
<style lang="scss">
.auth-dialog { max-width: 92vw; }
</style>

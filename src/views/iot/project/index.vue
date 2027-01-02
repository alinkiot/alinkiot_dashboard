<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
      <el-form-item v-for="item in column" v-if="item.isSearch" :label="item.label" :key="item.key" :prop="item.key">
        <el-input v-model="item.value" :placeholder="item.label" clearable/>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
        <el-button icon="el-icon-refresh" size="mini" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>
    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button
            type="primary"

            icon="el-icon-plus"
            size="mini"
            @click="handleAdd"
            v-hasPermi="['system:project:add']"
        >新增</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button
            type="danger"
            icon="el-icon-delete"
            size="mini"
            @click="handleDeleteClick"
            v-hasPermi="['system:project:remove']"
        >{{ selectionMode ? '删除' + (ids.length > 0 ? '(' + ids.length + ')' : '') : '删除' }}</el-button>
      </el-col>
    </el-row>
    <div v-if="tableList.length > 0" v-loading="loading">
      <el-row :gutter="16">
        <el-col :xs="24" :sm="12" :md="8" :lg="8" :xl="6" v-for="project in tableList" :key="project.name" style="margin-bottom: 16px;">
          <el-card class="project-card" :class="{'project-card--active': currProject===project.name}" shadow="never">
            <div slot="header" class="card-header">
              <div class="card-header-left">
                <el-checkbox v-if="selectionMode" @change="checked => handleSelectionChange(checked, project)" />
                <div class="card-header-logo" v-if="project.logo">
                  <ImagePreview :src="project.logo"/>
                </div>
                <div class="card-header-logo card-header-logo--placeholder" v-else>
                  <i class="el-icon-folder-opened"></i>
                </div>
                <div class="card-header-info">
                  <span class="card-header-title" @click="handleUpdate(project)">{{ project.title }}</span>
                  <span class="card-header-name" :title="project.name || undefined">{{ project.name }}</span>
                </div>
              </div>
              <template v-if="currProject===project.name">
                <span class="status-badge" :style="'background:'+ theme + ';'">
                  <i class="el-icon-check"></i> 当前
                </span>
              </template>
            </div>
            <div class="card-body">
              <div class="card-info-list">
                <div class="card-info-item" v-for="item in column" :key="item.key">
                  <span class="card-info-label"><i class="card-info-icon" :class="item.icon"></i><span class="card-info-text">{{ item.label }}</span></span>
                  <span class="card-info-value" :title="getValue(project, item) || '--'">{{ getValue(project, item) || '--' }}</span>
                </div>
                <div class="card-info-item">
                  <span class="card-info-label"><i class="card-info-icon el-icon-user"></i><span class="card-info-text">管理员</span></span>
                  <span class="card-info-value" :title="ownerText(project) || '--'">{{ ownerText(project) || '--' }}</span>
                </div>
                <div class="card-info-item">
                  <span class="card-info-label"><i class="card-info-icon el-icon-time"></i><span class="card-info-text">创建时间</span></span>
                  <span class="card-info-value" :title="parseTime(project.createTime, '{y}-{m}-{d}') || '--'">{{ parseTime(project.createTime, '{y}-{m}-{d}') || '--' }}</span>
                </div>
              </div>
            </div>
            <div class="card-footer">
              <el-button
                size="mini"
                icon="el-icon-edit-outline"
                v-hasPermi="['system:project:query']"
                @click="handleUpdate(project)"
              >{{ checkPermi(['system:project:edit']) ? '编辑' : '详情' }}</el-button>
              <el-button
                size="mini"
                icon="el-icon-s-custom"
                v-if="isAdminUser"
                v-hasPermi="['system:project:transfer']"
                @click="handleAssign(project)"
              >分配</el-button>
              <el-button
                v-if="currProject!==project.name"
                size="mini"
                type="primary"
                icon="el-icon-s-home"
                @click="goProject('change', project)"
              >访问</el-button>
              <el-button
                v-else
                size="mini"
                type="danger"
                icon="el-icon-close"
                @click="goProject('logout', project)"
              >退出</el-button>
            </div>
          </el-card>
        </el-col>
      </el-row>
      <pagination
        v-show="total>0"
        :total="total"
        :page.sync="queryParams.pageNum"
        :limit.sync="queryParams.pageSize"
        @pagination="getList"
      />
    </div>
    <el-empty v-else description="无项目"/>

    <el-drawer :title="title" :visible.sync="open" direction="rtl" size="40%">
      <el-tabs v-model="drawerTab" class="drawer-tabs">
      <el-tab-pane label="基本信息" name="base">
      <el-form ref="createForm" :model="form" :rules="rules" label-width="80px" style="padding: 10px;" :disabled="!canSaveProject">
        <el-form-item label="项目标识" prop="name">
          <el-input v-model="form.name" placeholder="请输入项目标识" />
        </el-form-item>
        <el-form-item label="项目名称" prop="title">
          <el-input v-model="form.title" placeholder="请输入项目名称" />
        </el-form-item>
        <el-form-item label="所属公司" prop="productType">
          <el-input v-model="form.company" />
        </el-form-item>
        <el-form-item label="项目图标" prop="logo">
          <ImageUpload :limit=1 @input="handleFile" :value="form.logo"/>
        </el-form-item>
        <el-form-item label="行业分类" prop="category">
          <el-select v-model="form.category" placeholder="请选择行业分类">
            <el-option
                v-for="dict in dict.type.iot_category"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="是否禁用" prop="status">
          <el-switch
            v-model="form.status"
            active-value="0"
            inactive-value="1"
          ></el-switch>
        </el-form-item>
        <el-form-item label="访问域名" prop="domain">
          <el-input v-model="form.domain" placeholder="访问域名" />
        </el-form-item>
        <el-form-item label="备注" prop="remark">
          <el-input v-model="form.remark" type="textarea" placeholder="请输入内容" />
        </el-form-item>
        <el-form-item class="drawer-footer">
          <el-button size="mini" type="primary" @click="submitForm" v-if="canSaveProject">确 定</el-button>
          <el-button size="mini" :disabled="false" @click="cancel">取 消</el-button>
        </el-form-item>
      </el-form>
      </el-tab-pane>
      <el-tab-pane v-if="canMembers && form.id" label="授权成员" name="members" lazy>
        <project-members :project-id="form.id" :tenant-id="form.owner" :admin="isAdminUser" />
      </el-tab-pane>
      </el-tabs>
    </el-drawer>

    <el-dialog title="分配管理员" :visible.sync="assignOpen" width="460px" append-to-body>
      <el-form label-width="80px">
        <el-form-item label="项目">{{ assignProject && assignProject.title }}</el-form-item>
        <el-form-item label="管理员">
          <el-select v-model="assignOwner" placeholder="请选择租户主账号" filterable style="width:100%" @change="onAssignOwnerChange">
            <el-option v-for="t in tenantOwners" :key="t.userId" :label="tenantLabel(t)" :value="t.userId" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="!hasAuthRecords" label="产品">
          <el-radio-group v-model="assignProductMode">
            <el-radio label="copy">复制</el-radio>
            <el-radio label="move">迁移</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-form>
      <div class="assign-tip">
        项目下的设备、应用、场景会一并迁移。
        <template v-if="hasAuthRecords">设备用到的一型一密授权会随设备处理，分配后会列出处理结果。</template>
        <template v-else-if="assignProductMode === 'copy'">设备用到的产品复制一份给新管理员（不含产品密钥，需自行重新生成），设备改用复制出的产品，原产品保留给原管理员。</template>
        <template v-else>设备用到的产品直接改归新管理员，产品密钥不变；其他项目的设备如果也用这些产品，产品同样会归新管理员。</template>
      </div>
      <div slot="footer">
        <el-button size="mini" type="primary" :loading="assigning" @click="submitAssign">确 定</el-button>
        <el-button size="mini" @click="assignOpen = false">取 消</el-button>
      </div>
    </el-dialog>

    <!-- 分配结果：汇总 + 授权处理明细（后端返回 authRecords 时显示） -->
    <el-dialog title="分配结果" :visible.sync="resultOpen" width="820px" append-to-body>
      <el-alert v-if="resultKept.length" type="warning" show-icon :closable="false" class="result-kept-tip"
                title="以下一型一密授权仍被项目外设备共用，未转给新管理员，需要人工处理" />
      <div class="result-summary">
        <span>设备 <b>{{ resultData.devices || 0 }}</b> 台</span>
        <span>应用 <b>{{ resultData.apps || 0 }}</b> 个</span>
        <span>场景 <b>{{ resultData.scenes || 0 }}</b> 个</span>
        <!-- 授权汇总：为 0 的项不显示 -->
        <span v-if="resultAuth.updated">授权更新 <b>{{ resultAuth.updated }}</b></span>
        <span v-if="resultAuth.created">新建 <b>{{ resultAuth.created }}</b></span>
        <span v-if="resultAuth.repointed">改挂 <b>{{ resultAuth.repointed }}</b></span>
        <span v-if="resultAuth.kept" class="is-kept">保留 <b>{{ resultAuth.kept }}</b></span>
      </div>
      <el-table v-if="resultNotices.length" :data="resultNotices" size="small" border max-height="360"
                :row-class-name="({ row }) => row.action === 'kept' ? 'notice-kept' : ''">
        <el-table-column label="产品" min-width="130" show-overflow-tooltip>
          <template slot-scope="{ row }">{{ row.productName || row.productId || '--' }}</template>
        </el-table-column>
        <el-table-column label="动作" width="90">
          <template slot-scope="{ row }">{{ actionLabel(row.action) }}</template>
        </el-table-column>
        <el-table-column label="说明" min-width="240">
          <template slot-scope="{ row }">
            <!-- message 有值优先显示，reason 作为标签；没有 message 时用 reason 的说明 -->
            <el-tag v-if="row.reason" size="mini" effect="plain" :type="row.action === 'kept' ? 'warning' : 'info'" class="reason-tag">{{ reasonLabel(row.reason).tag }}</el-tag>
            <span>{{ row.message || reasonLabel(row.reason).text || (row.reason ? '' : '--') }}</span>
          </template>
        </el-table-column>
        <el-table-column label="授权记录" width="130">
          <template slot-scope="{ row }">
            <!-- 分配前 → 分配后设备解析到的记录；null 显示「无」，有 id 的可点开授权详情 -->
            <a v-if="hasId(row.previousRecordId)" class="record-link" @click="openRecord(row.previousRecordId, row.productId)">#{{ row.previousRecordId }}</a>
            <span v-else>无</span>
            <span class="record-arrow">→</span>
            <a v-if="hasId(row.recordId)" class="record-link" @click="openRecord(row.recordId, row.productId)">#{{ row.recordId }}</a>
            <span v-else>无</span>
          </template>
        </el-table-column>
        <el-table-column label="涉及设备" min-width="150">
          <template slot-scope="{ row }">
            <el-tooltip v-if="deviceText(row.devices).full" placement="top" :content="deviceText(row.devices).full">
              <span>{{ deviceText(row.devices).short }}</span>
            </el-tooltip>
            <span v-else>{{ deviceText(row.devices).short }}</span>
          </template>
        </el-table-column>
      </el-table>
      <div slot="footer">
        <el-button size="mini" type="primary" @click="resultOpen = false">知道了</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import { queryObject, getObject, delObject, createObject, updateObject } from "@/api/iot/table";
import { checkPermi } from "@/utils/permission";
import {toProject, getProject, transferProject} from "@/api/iot/system";
import ProjectMembers from "./components/ProjectMembers";
import { listTenantOwners } from "@/api/system/subuser";
import { isAdmin, isTenantOwner } from "@/utils/account";
import {validate2Check} from "@/assets/js/iot";
import {detectAuthRecords} from "@/views/iot/product/components/authSupport";

// 授权处理动作（后端 authRecords.notices[].action）；未知值原样显示
const ACTION_LABELS = { updated: '更新', kept: '保留' };
// notices[].reason：标签 + 没有 message 时的说明；未知 reason 原样显示
const REASON_LABELS = {
  shared_product_secret: { tag: '一型一密共用', text: '一型一密被项目外设备共用' },
  shared_record: { tag: '授权共用', text: '授权被项目外设备共用' },
  target_exists: { tag: '已有授权', text: '新管理员在该产品已有授权，设备将使用它' },
  product_owner_record: { tag: '产品创建者授权', text: '设备用的是产品创建者的授权，不变' },
  fallback_record: { tag: '回退授权', text: '设备回退使用产品创建者的授权' }
};
export default {
  name: "Project",
  components: { ProjectMembers },
  dicts: ['sys_normal_disable', 'iot_category'],
  data() {
    return {
      table: 'project',
      // 「分配」弹窗：被分配的项目、选中的新管理员
      assignOpen: false,
      assigning: false,
      assignProject: null,
      assignOwner: undefined,
      assignOwnerName: '',
      // 「分配」下拉：只列租户主账号
      tenantOwners: [],
      // 抽屉页签
      drawerTab: 'base',
      assignProductMode: 'copy',
      // 有 auth_device 的环境没有「复制/迁移产品」选项，也不传 productMode
      hasAuthRecords: false,
      resultOpen: false,
      resultData: {},
      resultAuth: {},
      desc: '项目',
      // 遮罩层
      loading: true,
      // 选中数组
      ids: [],
      // 非单个禁用
      single: true,
      // 非多个禁用
      multiple: true,
      // 选择模式
      selectionMode: false,
      // 显示搜索条件
      showSearch: true,
      // 总条数
      total: 0,
      // 表格数据
      tableList: [],
      // 管理员名称缓存：{ [userId]: 昵称 }，查不到的记为空串
      ownerNames: {},
      // 弹出层标题
      title: "",
      // 是否显示弹出层
      selection:[],
      open: false,
      column: [],
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: 10
      },
      //当前项目
      currProject: undefined,
      // 表单参数
      form: {  },
      // 表单校验
      rules: {
        name: [
          {required: true, validator: validate2Check, message: "项目标识只能为0-9、a-z、A-Z", trigger: "blur"}
        ],
        title: [
          { required: true, message: "项目名称不能为空", trigger: "blur" }
        ]
      }
    };
  },
  computed:{
    isAdminUser() { return isAdmin(); },
    // 抽屉里新增需要 system:project:add，修改需要 system:project:edit；没有时表单只读、不显示确定
    canSaveProject() { return checkPermi([this.form && this.form.id ? 'system:project:edit' : 'system:project:add']); },
    // 授权成员：只有管理员和租户主账号可见，且有查询权限
    canMembers() { return (isAdmin() || isTenantOwner()) && checkPermi(['system:project:query']); },
    resultNotices() { return (this.resultAuth && this.resultAuth.notices) || []; },
    resultKept() { return this.resultNotices.filter(n => n.action === 'kept'); },
    theme() {
      return this.$store.state.settings.theme;
    }
  },
  created() {
    const project = this.$route.params.project;
    this.currProject = getProject(project);
    this.column = [
      {label:'项目名称', key:'title', isSearch: true, regx: true, icon:'el-icon-folder'},
      {label:'所属公司', key:'company', icon:'el-icon-office-building'}
    ];
    this.getList();
  },
  methods: {
    checkPermi,
    getValue(project, item) {
      return project[item.key];
    },
    // 管理员显示：优先用列表自带的名称字段，其次按 owner(用户ID) 映射用户昵称，都没有显示「--」
    ownerText(project) {
      const direct = project.ownerName || project.ownerNickName || project.adminName;
      if (direct) return direct;
      const id = project.owner;
      if (id === undefined || id === null || id === '') return '--';
      return this.ownerNames[id] || '--';
    },
    loadOwnerNames(rows) {
      const ids = [...new Set((rows || [])
        .filter(r => !(r.ownerName || r.ownerNickName || r.adminName))
        .map(r => r.owner)
        .filter(id => id !== undefined && id !== null && id !== '' && !(id in this.ownerNames)))];
      ids.forEach(id => {
        // 先占位，避免重复请求；失败/无此用户保持「--」
        this.$set(this.ownerNames, id, '');
        getObject('user', id).then(res => {
          const data = res && res.data;
          const u = Array.isArray(data) ? data[0] : data;
          if (u) this.$set(this.ownerNames, id, u.nickName || u.userName || '');
        }).catch(() => {});
      });
    },
    /** 查询列表 */
    getList() {
      this.loading = true;
      const query = {
        pageNum: this.queryParams.pageNum,
        pageSize: this.queryParams.pageSize
      };
      this.column.filter(item => {
        if(item.isSearch && item.value && item !== ''){
          const name = item.regx ? item.key + '[like]' : item.key;
          query[name] = item.value;
        }
      });
      queryObject(this.table, query).then(response => {
        this.tableList = response.rows;
        this.total = response.total;
        this.loading = false;
        this.loadOwnerNames(response.rows);
      }).catch(() => {
        this.loading = false;
      });
    },
    // 取消按钮
    cancel() {
      this.open = false;
      this.reset();
    },
    // 表单重置
    reset() {
      this.drawerTab = 'base';
      this.form = {
        name: undefined,
        title: undefined,
        company: undefined,
        category:"0",
        status: "0",
        remark: undefined
      };
      this.resetForm("createForm");
    },
    /** 搜索按钮操作 */
    handleQuery() {
      this.column.filter(item => {
        if(item.isSearch){
          if(item.value && item !== ''){
            this.queryParams[item.key] = item.value;
          }else{
            this.queryParams[item.key] = undefined;
          }
        }
      });
      this.queryParams.pageNum = 1;
      this.getList();
    },
    /** 重置按钮操作 */
    resetQuery() {
      this.resetForm("queryForm");
      this.handleQuery();
    },
    // 多选框选中数据

    handleSelectionChange(checked, project) {
      if(checked){
        this.selection.push(project)
      }else{
        this.selection = this.selection.filter(item => { return item.id !== project.id })
      }
      this.ids = this.selection.map(item => item.id)
      this.single = this.selection.length!==1
      this.multiple = !this.selection.length
    },
    /** 新增按钮操作 */
    handleAdd() {
      this.reset();
      this.open = true;
      this.title = "添加" + this.desc;
    },
    /** 修改按钮操作 */
    handleUpdate(row) {
      this.reset();
      this.drawerTab = 'base';
      const id = row.id
      this.loading = true;
      getObject(this.table, id).then(response => {
        this.form = response.data;
        this.loading = false;
        this.open = true;
        this.title = (checkPermi(['system:project:edit']) ? "修改" : "") + this.desc + (checkPermi(['system:project:edit']) ? "" : "详情");
      });
    },
    handleFile(path) {
      this.form.logo = path;
    },
    /** 提交按钮 */
    submitForm: function() {
      this.$refs["queryForm"].validate(valid => {
        if (valid) {
          if (this.form.id !== undefined) {
            updateObject(this.table, this.form).then(response => {
              this.$modal.msgSuccess("修改成功");
              this.open = false;
              this.getList();
            });
          } else {
            createObject(this.table, this.form).then(response => {
              this.$modal.msgSuccess("新增成功");
              this.open = false;
              this.getList();
            });
          }
        }
      });
    },
    /** 分配按钮：只改管理员，不打开编辑抽屉 */
    handleAssign(project) {
      listTenantOwners().then(res => { this.tenantOwners = res.rows || []; }).catch(() => {});
      this.assignProject = project;
      this.assignOwner = undefined;
      this.assignOwnerName = '';
      this.assignProductMode = 'copy';
      this.assignOpen = true;
      detectAuthRecords().then(v => { this.hasAuthRecords = !!v; });
    },
    reasonLabel(reason) {
      if (!reason) return { tag: '', text: '' };
      return REASON_LABELS[reason] || { tag: reason, text: '' };
    },
    hasId(id) {
      return id !== undefined && id !== null && id !== '';
    },
    // 打开授权详情（与授权列表「详情」同一方式：带 id 和 productId）
    openRecord(id, productId) {
      const project = this.$route.params.project;
      this.resultOpen = false;
      this.$router.push({ path: (project ? '/' + project : '') + '/device/authEdit', query: { id, productId } });
    },
    actionLabel(action) {
      return ACTION_LABELS[action] || action || '--';
    },
    // 涉及设备：数组（取前 5 个，其余折叠）或数量都兼容
    deviceText(devices) {
      if (Array.isArray(devices)) {
        const names = devices.map(d => (d && typeof d === 'object') ? (d.name || d.addr || d.id) : d);
        if (!names.length) return { short: '--', full: '' };
        const head = names.slice(0, 5).join('、');
        return names.length > 5 ? { short: head + ' 等 ' + names.length + ' 台', full: names.join('、') } : { short: head, full: '' };
      }
      if (devices === undefined || devices === null || devices === '') return { short: '--', full: '' };
      return { short: typeof devices === 'number' ? devices + ' 台' : String(devices), full: '' };
    },
    tenantLabel(t) {
      const name = t.nickName && t.nickName !== t.userName ? t.nickName + '（' + t.userName + '）' : t.userName;
      return t.isDefaultTenant === true ? name + ' · 默认项目管理员' : name;
    },
    onAssignOwnerChange(id) {
      const t = this.tenantOwners.find(o => o.userId === id);
      this.assignOwnerName = t ? (t.nickName || t.userName) : '';
    },
    submitAssign() {
      const project = this.assignProject;
      if (this.assignOwner === undefined) {
        this.$modal.msgWarning("请选择管理员");
        return;
      }
      // 允许分配给当前管理员：项目后来新增的设备、应用、场景可能不属于他，再分配一次会把它们补迁过去
      const same = this.assignOwner === project.owner;
      const mode = this.assignProductMode;
      const productText = this.hasAuthRecords ? '设备用到的一型一密授权会随之处理' : mode === 'move' ? '设备用到的产品直接迁移给该管理员' : '设备用到的产品复制一份给该管理员';
      const head = same
        ? '「' + this.assignOwnerName + '」已是项目「' + project.title + '」的管理员，确认重新分配？项目下还不属于他的设备、应用、场景会迁移给他，'
        : '确认将项目「' + project.title + '」分配给「' + this.assignOwnerName + '」？项目下的设备、应用、场景会一并迁移，';
      this.$modal.confirm(head + productText + '（已属于该管理员的产品不处理）。移交后，该项目的成员授权会清空。').then(() => {
        this.assigning = true;
        return transferProject(Object.assign({ id: project.id, owner: this.assignOwner }, this.hasAuthRecords ? {} : { productMode: mode })).then(res => {
          const r = (res && res.data) || {};
          if (r.authRecords) {
            this.resultData = r;
            this.resultAuth = r.authRecords;
            this.assignOpen = false;
            this.resultOpen = true;
            this.getList();
            return;
          }
          this.$modal.msgSuccess("已迁移：设备 " + (r.devices || 0) + " 台，应用 " + (r.apps || 0)
            + " 个，场景 " + (r.scenes || 0) + " 个，" + (mode === 'move' ? '迁移' : '复制') + "产品 " + (r.products || 0) + " 个");
          this.assignOpen = false;
          this.getList();
        });
      }).catch(() => {}).then(() => { this.assigning = false; });
    },

    handleConfig(row) {
      const project = this.$route.params.project;
      if(project){
        this.$router.push({
          path: '/' + project + '/project/config',
          query: { projectId: row.id }
        });
      }else{
        this.$router.push({
          path: '/project/config',
          query: { projectId: row.id }
        });
      }
    },
    goProject(type, project) {
      if(type === 'logout'){
        // 退出项目：保留登录状态，回到不带项目前缀的根路径
        location.href = '/index';
      }else{
        // 使用 siteInfo 接口按 project 查询参数检测站点配置是否存在。
        // 注意：不能用 listConfig，因为 request 拦截器会把当前激活项目写入
        // project 请求头，导致查询的是“当前项目”而非被点击项目的配置，
        // 从而出现“接口有数据却仍提示未配置”的问题。
        location.href = '/' + toProject(project.name) + '/index';
      }
    },
    handleDeleteClick() {
      if (!this.selectionMode) {
        this.selectionMode = true;
        this.ids = [];
        this.selection = [];
      } else if (this.ids.length > 0) {
        this.handleDelete({});
      } else {
        this.selectionMode = false;
      }
    },
    /** 删除按钮操作 */
    handleDelete(row) {
      const ids = row.id || this.ids;
      const table = this.table;
      this.$modal.confirm('是否确认删除'+this.desc+'ID为"' + ids + '"的数据项？').then(function() {
        return delObject(table, ids);
      }).then(() => {
        this.getList();
        this.$modal.msgSuccess("删除成功");
      }).catch(() => {});
    }
  }
};
</script>

<style lang="scss" scoped>
.drawer-tabs {
  padding: 0 10px;
}
.result-kept-tip { margin-bottom: 12px; }
.reason-tag { margin-right: 6px; }
.record-link { color: var(--current-color, #409eff); cursor: pointer; }
.record-arrow { margin: 0 4px; color: var(--ui-text-tertiary, #909399); }
.result-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--ui-text-secondary, #606266);
  b { color: var(--ui-text-primary, #303133); font-size: 15px; }
  .is-kept b { color: var(--ui-warning-text, #e6a23c); }
}
::v-deep .notice-kept td { background: var(--ui-warning-bg, #fdf6ec) !important; color: var(--ui-warning-text, #e6a23c); }

.el-row {
  display: flex;
  flex-wrap: wrap;
}

.project-card {
  height: 100%;
  border-radius: 8px;
  overflow: hidden;
  // 覆盖全局 .el-card 的 hover 阴影（apple-overrides.scss），避免卡片浮出
  box-shadow: none !important;

  &:hover {
    box-shadow: none !important;
    transform: none !important;
  }

  &--active {
    border: 1px solid var(--el-color-primary, #0071e3);
  }
}

::v-deep .el-card__header {
  padding: 14px 16px;
  border-bottom: 1px solid #f0f2f5;
  background: #fbfbfd;
}

::v-deep .el-card__body {
  padding: 0;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.card-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  overflow: hidden;
}

.card-header-logo {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;

  ::v-deep img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  &--placeholder {
    background: rgba(0, 113, 227, 0.08);
    color: #0071e3;
    font-size: 20px;
  }
}

.card-header-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
}

.card-header-title {
  font-size: 15px;
  font-weight: 500;
  color: #303133;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;

  &:hover {
    color: #0071e3;
  }
}

.card-header-name {
  font-size: 12px;
  color: #86868b;
  margin-top: 2px;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.status-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  border-radius: 10px;
  color: #fff;
  font-size: 12px;
  white-space: nowrap;
  flex-shrink: 0;
}

.card-body {
  padding: 16px;
}

.card-info-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.card-info-item {
  display: flex;
  align-items: center;
  font-size: 13px;
  line-height: 1.4;
}

.card-info-label {
  color: var(--ui-text-secondary, #86868b);
  display: flex;
  align-items: center;
  white-space: nowrap;
  // 图标 16px + 间距 6px + 4 个字标签 + 冒号，所有行同宽，值从同一列开始
  width: 84px;
  flex-shrink: 0;

  &::after {
    content: ':';
    flex: 0 0 8px;
    text-align: center;
  }
}

.card-info-icon {
  flex: 0 0 16px;
  width: 16px;
  margin-right: 6px;
  font-size: 15px;
  text-align: center;
  color: currentColor;
}

// 固定 4 字宽并两端对齐，「项目名称」「所属公司」「管理员」「创建时间」等宽
.card-info-text {
  flex: 0 0 4em;
  width: 4em;
  text-align: justify;
  text-align-last: justify;
}

.card-info-value {
  min-width: 0;
  padding-left: 6px;
  color: var(--ui-text-primary, #303133);
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 10px 16px;
  border-top: 1px solid #f0f2f5;
  background: #fafbfc;
  gap: 4px;
}

.assign-tip {
  padding: 0 10px;
  font-size: 12px;
  line-height: 20px;
  color: #909399;
}
</style>

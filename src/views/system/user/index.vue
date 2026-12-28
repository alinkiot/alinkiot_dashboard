<template>
  <div class="app-container">
    <div class="user-content">
        <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
          <el-form-item label="所属租户" prop="tenantId">
            <el-select v-model="queryParams.tenantId" placeholder="全部租户" clearable filterable>
              <el-option v-for="t in tenantOptions" :key="t.userId" :label="tenantLabel(t)" :value="t.userId" />
            </el-select>
          </el-form-item>
          <el-form-item label="账号类型" prop="accountType">
            <el-select v-model="queryParams.accountType" placeholder="全部类型" clearable>
              <el-option v-for="o in accountTypeOptions" :key="o.value" :label="o.label" :value="o.value" />
            </el-select>
          </el-form-item>
          <el-form-item label="生命周期" prop="lifecycle">
            <el-select v-model="queryParams.lifecycle" placeholder="全部" clearable>
              <el-option label="正常" value="0" />
              <el-option label="待清理" value="1" />
            </el-select>
          </el-form-item>
          <el-form-item label="用户名称" prop="userName">
            <el-input
              v-model="queryParams.userName"
              placeholder="请输入用户名称"
              clearable
              @keyup.enter.native="handleQuery"
            />
          </el-form-item>
          <el-form-item label="手机号码" prop="phonenumber">
            <el-input
              v-model="queryParams.phonenumber"
              placeholder="请输入手机号码"
              clearable
              @keyup.enter.native="handleQuery"
            />
          </el-form-item>
          <el-form-item label="状态" prop="status">
            <el-select
              v-model="queryParams.status"
              placeholder="用户状态"
              clearable
            >
              <el-option
                v-for="dict in dict.type.sys_normal_disable"
                :key="dict.value"
                :label="dict.label"
                :value="dict.value"
              />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-tooltip content="名下没有设备、项目、产品、授权记录" placement="top">
              <el-checkbox v-model="filterNoData" @change="handleQuery">无数据</el-checkbox>
            </el-tooltip>
            <el-tooltip content="超过 90 天没登录，或从未登录" placement="top">
              <el-checkbox v-model="filterNoLogin" @change="handleQuery">近 90 天无登录</el-checkbox>
            </el-tooltip>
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
              v-hasPermi="['system:user:add']"
            >新增</el-button>
          </el-col>
          <el-col :span="1.5">
            <el-tooltip :disabled="!hasNonSubSelected" content="只能删除子账号，租户主账号请用待清理和停用" placement="top">
              <span>
                <el-button
                  type="danger"
                  icon="el-icon-delete"
                  size="mini"
                  :disabled="multiple || hasNonSubSelected"
                  @click="handleDelete"
                  v-hasPermi="['system:user:remove']"
                >删除</el-button>
              </span>
            </el-tooltip>
          </el-col>
          <el-col :span="1.5">
            <el-button
              type="warning"
              plain
              icon="el-icon-collection-tag"
              size="mini"
              :disabled="!lifecycleSelectable"
              @click="handleLifecycle('1')"
              v-hasPermi="['system:user:edit']"
            >标记待清理</el-button>
          </el-col>
          <el-col :span="1.5">
            <el-button
              plain
              icon="el-icon-circle-close"
              size="mini"
              :disabled="!lifecycleSelectable"
              @click="handleLifecycle('0')"
              v-hasPermi="['system:user:edit']"
            >取消标记</el-button>
          </el-col>
          <right-toolbar table="user" :showSearch.sync="showSearch" @queryTable="getList" :columns="columns"></right-toolbar>
        </el-row>

        <div class="table-scroll">
        <el-table v-loading="loading" :data="userList" style="min-width: 1300px" @selection-change="handleSelectionChange">
          <el-table-column type="selection" width="50" align="center" />
          <el-table-column label="用户名称" align="center" key="userName" prop="userName" v-if="columns[1].visible" :show-overflow-tooltip="true" />
          <el-table-column label="用户昵称" align="center" key="nickName" prop="nickName" v-if="columns[2].visible" :show-overflow-tooltip="true" />
          <el-table-column label="账号类型" align="center" key="accountType" v-if="columns[3].visible" width="100">
            <template slot-scope="scope">{{ accountTypeText(scope.row.accountType) }}</template>
          </el-table-column>
          <el-table-column label="租户" align="center" key="tenant" v-if="columns[4].visible" min-width="120" :show-overflow-tooltip="true">
            <template slot-scope="scope">{{ scope.row.tenantName || '-' }}</template>
          </el-table-column>
          <el-table-column label="手机号码" align="center" key="phonenumber" prop="phonenumber" v-if="columns[5].visible" width="120" />
          <el-table-column label="生命周期" align="center" key="lifecycle" v-if="columns[6].visible" width="100">
            <template slot-scope="scope">
              <el-tooltip v-if="scope.row.lifecycle === '1'" placement="top" :content="lifecycleTip(scope.row)">
                <el-tag size="mini" type="warning">待清理</el-tag>
              </el-tooltip>
              <span v-else-if="scope.row.lifecycle === '0'">正常</span>
              <span v-else>-</span>
            </template>
          </el-table-column>
          <el-table-column label="状态" align="center" key="status" v-if="columns[7].visible">
            <template slot-scope="scope">
              <el-switch
                v-model="scope.row.status"
                active-value="0"
                inactive-value="1"
                :loading="scope.row.statusLoading"
                @change="handleStatusChange(scope.row)"
              ></el-switch>
            </template>
          </el-table-column>
          <el-table-column label="创建时间" align="center" prop="createTime" v-if="columns[8].visible" width="160">
            <template slot-scope="scope">
              <span>{{ parseTime(scope.row.createTime) }}</span>
            </template>
          </el-table-column>
          <el-table-column
            label="操作"
            align="center"
            width="260"
            class-name="small-padding fixed-width"
          >
            <template slot-scope="scope" v-if="scope.row.userId !== 1">
              <el-button
                size="mini"
                type="text"
                icon="el-icon-edit"
                @click="handleUpdate(scope.row)"
                v-hasPermi="['system:user:edit']"
              >修改</el-button>
              <el-button
                v-if="String(scope.row.accountType) === '2'"
                size="mini"
                type="text"
                icon="el-icon-delete"
                @click="handleDelete(scope.row)"
                v-hasPermi="['system:user:remove']"
              >删除</el-button>
              <el-button
                size="mini"
                type="text"
                icon="el-icon-key"
                @click="handleResetPwd(scope.row)"
                v-hasPermi="['system:user:resetPwd']"
              >重置密码</el-button>
            </template>
          </el-table-column>
        </el-table>
        </div>

        <pagination
          v-show="total>0"
          :total="total"
          :page.sync="queryParams.pageNum"
          :limit.sync="queryParams.pageSize"
          @pagination="getList"
        />
    </div>

    <!-- 添加或修改用户配置对话框 -->
    <el-dialog :title="title" :visible.sync="open" width="600px" append-to-body>
      <el-form ref="form" :model="form" :rules="rules" label-width="90px">
        <el-form-item v-if="form.userId == undefined" label="账号类型" prop="accountType">
          <el-radio-group v-model="form.accountType" @change="onAccountTypeChange">
            <el-radio label="1">租户主账号</el-radio>
            <el-radio label="2">子账号</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.userId == undefined && form.accountType === '2'" label="所属租户" prop="tenantId">
          <el-select v-model="form.tenantId" placeholder="请选择所属租户" filterable style="width:100%" @change="onTenantChange">
            <el-option v-for="t in tenantOptions" :key="t.userId" :label="tenantLabel(t)" :value="t.userId" />
          </el-select>
          <div class="form-tip">体验账号请选“默认项目管理员”。</div>
        </el-form-item>
        <el-row>
          <el-col :span="12">
            <el-form-item v-if="form.userId == undefined" label="用户名称" prop="userName">
              <el-input v-model="form.userName" placeholder="请输入用户名称" maxlength="30" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item v-if="form.userId == undefined" label="用户密码" prop="password">
              <el-input v-model="form.password" placeholder="请输入用户密码" type="password" maxlength="20" show-password/>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="12">
            <el-form-item label="用户昵称" prop="nickName">
              <el-input v-model="form.nickName" placeholder="请输入用户昵称" maxlength="30" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="手机号码" prop="phonenumber">
              <el-input v-model="form.phonenumber" placeholder="请输入手机号码" maxlength="11" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="12">
            <el-form-item label="邮箱" prop="email">
              <el-input v-model="form.email" placeholder="请输入邮箱" maxlength="50" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="用户性别">
              <el-select v-model="form.sex" placeholder="请选择性别">
                <el-option
                  v-for="dict in dict.type.sys_user_sex"
                  :key="dict.value"
                  :label="dict.label"
                  :value="dict.value"
                ></el-option>
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item v-if="form.accountType === '2'" label="角色" prop="roleId">
          <el-select v-model="form.roleId" placeholder="请选择角色" style="width:100%" :disabled="!form.tenantId">
            <el-option
              v-for="item in roleChoices"
              :key="item.roleId"
              :label="item.label"
              :value="item.roleId"
            ></el-option>
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="form.status">
            <el-radio
              v-for="dict in dict.type.sys_normal_disable"
              :key="dict.value"
              :label="dict.value"
            >{{dict.label}}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" type="textarea" placeholder="请输入内容"></el-input>
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button type="primary" :loading="submitting" @click="submitForm">确 定</el-button>
        <el-button @click="cancel">取 消</el-button>
      </div>
    </el-dialog>

    <!-- 标记/取消标记待清理 -->
    <el-dialog :title="lifecycleForm.lifecycle === '1' ? '标记待清理' : '取消标记'" :visible.sync="lifecycleOpen" width="480px" append-to-body>
      <div class="form-tip" style="margin-bottom:10px">已选 {{ ids.length }} 个租户主账号。待清理账号仍可登录，只是进入清理候选。</div>
      <el-form :model="lifecycleForm" label-width="70px">
        <el-form-item label="说明">
          <el-input v-model="lifecycleForm.remark" type="textarea" :rows="3" maxlength="200" show-word-limit placeholder="请填写标记原因" />
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button type="primary" :loading="submitting" @click="submitLifecycle">确 定</el-button>
        <el-button @click="lifecycleOpen = false">取 消</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import { listUser, getUser, delUser, addUser, updateUser, resetUserPwd, changeUserStatus, updateUserLifecycle } from "@/api/system/user";
import { roleOptions, listTenantOwners } from "@/api/system/subuser";
import { isAdmin } from "@/utils/account";

// 账号类型（后端字符串）：0 管理员、1 租户主账号、2 子账号
const parseTimeText = v => String(v);
const ACCOUNT_TYPES = [
  { value: '0', label: '管理员' },
  { value: '1', label: '租户主账号' },
  { value: '2', label: '子账号' }
];

export default {
  name: "User",
  dicts: ['sys_normal_disable', 'sys_user_sex'],
  data() {
    return {
      // 遮罩层
      loading: true,
      submitting: false,
      // 选中数组
      ids: [],
      selection: [],
      // 非多个禁用
      multiple: true,
      // 显示搜索条件
      showSearch: true,
      // 总条数
      total: 0,
      // 用户表格数据
      userList: null,
      // 弹出层标题
      title: "",
      // 租户主账号列表（所属租户下拉）
      tenantOptions: [],
      accountTypeOptions: ACCOUNT_TYPES,
      // 是否显示弹出层
      open: false,
      // 默认密码
      initPassword: "123456",
      // 角色选项（子账号：所选租户的租户角色）
      roleOptions: [],
      // 表单参数
      form: {},
      filterNoData: false,
      filterNoLogin: false,
      lifecycleOpen: false,
      lifecycleForm: { lifecycle: '1', remark: '' },
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        userName: undefined,
        phonenumber: undefined,
        status: undefined,
        tenantId: undefined,
        accountType: undefined,
        lifecycle: undefined
      },
      // 列信息
      columns: [
        { key: 0, label: `用户编号`, visible: true },
        { key: 1, label: `用户名称`, visible: true },
        { key: 2, label: `用户昵称`, visible: true },
        { key: 3, label: `账号类型`, visible: true },
        { key: 4, label: `租户`, visible: true },
        { key: 5, label: `手机号码`, visible: true },
        { key: 6, label: `生命周期`, visible: true },
        { key: 7, label: `状态`, visible: true },
        { key: 8, label: `创建时间`, visible: true }
      ],
      // 表单校验
      rules: {
        accountType: [{ required: true, message: "请选择账号类型", trigger: "change" }],
        tenantId: [{ required: true, message: "请选择所属租户", trigger: "change" }],
        roleId: [{ required: true, message: "请选择角色", trigger: "change" }],
        userName: [
          { required: true, message: "用户名称不能为空", trigger: "blur" },
          { min: 2, max: 20, message: '用户名称长度必须介于 2 和 20 之间', trigger: 'blur' }
        ],
        nickName: [
          { required: true, message: "用户昵称不能为空", trigger: "blur" }
        ],
        password: [
          { required: true, message: "用户密码不能为空", trigger: "blur" },
          { min: 5, max: 20, message: '用户密码长度必须介于 5 和 20 之间', trigger: 'blur' }
        ],
        email: [
          {
            type: "email",
            message: "请输入正确的邮箱地址",
            trigger: ["blur", "change"]
          }
        ],
        phonenumber: [
          {
            pattern: /^1[3|4|5|6|7|8|9][0-9]\d{8}$/,
            message: "请输入正确的手机号码",
            trigger: "blur"
          }
        ]
      }
    };
  },
  computed: {
    // 角色下拉：不列已停用的角色；编辑时该账号当前绑定的角色即使已停用也保留并标注“已停用”，避免回显成数字
    roleChoices() {
      const cur = this.form.roleId;
      const list = this.roleOptions.filter(r => r.status !== '1' || r.roleId === cur)
        .map(r => ({ roleId: r.roleId, label: r.status === '1' ? r.roleName + '（已停用）' : r.roleName }));
      if (cur !== undefined && cur !== null && !list.some(r => r.roleId === cur)) {
        list.push({ roleId: cur, label: this.form.roleName || ('#' + cur) });
      }
      return list;
    },
    // 标记待清理只能操作租户主账号：选中项必须全是 accountType='1'
    lifecycleSelectable() {
      return this.isAdminUser && this.selection.length > 0 && this.selection.every(r => String(r.accountType) === '1');
    },
    isAdminUser() {
      return isAdmin();
    },
    // 一期只能删除子账号：选中项里有管理员或租户主账号就禁用批量删除
    hasNonSubSelected() {
      return this.selection.some(r => String(r.accountType) !== '2');
    }
  },
  created() {
    this.getList();
    listTenantOwners().then(res => { this.tenantOptions = res.rows || []; }).catch(() => {});
  },
  methods: {
    accountTypeText(v) {
      const o = ACCOUNT_TYPES.find(t => t.value === String(v));
      return o ? o.label : '-';
    },
    // 待清理的提示：标记时间和说明（生命周期一期只有 0 正常、1 待清理）
    lifecycleTip(row) {
      const t = row.lifecycleTime ? parseTimeText(row.lifecycleTime) : '';
      return [t ? '标记时间：' + t : '', row.lifecycleRemark ? '说明：' + row.lifecycleRemark : ''].filter(Boolean).join('；') || '待清理';
    },
    tenantLabel(t) {
      const name = t.nickName && t.nickName !== t.userName ? t.nickName + '（' + t.userName + '）' : t.userName;
      return t.isDefaultTenant === true ? name + ' · 默认项目管理员' : name;
    },
    /** 查询用户列表 */
    getList() {
      this.loading = true;
      const params = { ...this.queryParams, 'orderBy[desc]': 'createTime' };
      if (this.filterNoData) params.noData = 1;
      if (this.filterNoLogin) params.noLoginDays = 90;
      Object.keys(params).forEach(k => { if (params[k] === undefined || params[k] === '') delete params[k]; });
      listUser(params).then(response => {
          this.userList = response.rows;
          this.total = response.total;
          this.loading = false;
        }
      ).catch(() => {
        this.loading = false;
      });
    },
    // 用户状态修改
    handleStatusChange(row) {
      let text = row.status === "0" ? "启用" : "停用";
      this.$modal.confirm('确认要"' + text + '""' + row.userName + '"用户吗？').then(() => {
        this.$set(row, 'statusLoading', true);
        return changeUserStatus(row.userId, row.status);
      }).then(() => {
        this.$modal.msgSuccess(text + "成功");
      }).catch(() => {
        row.status = row.status === "0" ? "1" : "0";
      }).finally(() => {
        this.$set(row, 'statusLoading', false);
      });
    },
    // 取消按钮
    cancel() {
      this.open = false;
      this.reset();
    },
    // 表单重置
    reset() {
      this.form = {
        userId: undefined,
        accountType: '1',
        tenantId: undefined,
        roleId: undefined,
        userName: undefined,
        nickName: undefined,
        password: undefined,
        phonenumber: undefined,
        email: undefined,
        sex: undefined,
        status: "0",
        remark: undefined
      };
      this.roleOptions = [];
      this.resetForm("form");
    },
    /** 搜索按钮操作 */
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    /** 重置按钮操作 */
    resetQuery() {
      this.resetForm("queryForm");
      this.queryParams.tenantId = undefined;
      this.queryParams.accountType = undefined;
      this.queryParams.lifecycle = undefined;
      this.filterNoData = false;
      this.filterNoLogin = false;
      this.handleQuery();
    },
    // 多选框选中数据
    handleSelectionChange(selection) {
      this.selection = selection;
      this.ids = selection.map(item => item.userId);
      this.multiple = !selection.length;
    },
    onAccountTypeChange() {
      this.form.tenantId = undefined;
      this.form.roleId = undefined;
      this.roleOptions = [];
    },
    // 所选租户变化：重新取该租户的租户角色（/system/role/optionselect?tenantId=）
    onTenantChange(tenantId) {
      this.form.roleId = undefined;
      this.loadRoles(tenantId);
    },
    loadRoles(tenantId) {
      this.roleOptions = [];
      if (!tenantId) return Promise.resolve();
      return roleOptions({ tenantId }).then(res => { this.roleOptions = res.data || []; }).catch(() => {});
    },
    /** 新增按钮操作 */
    handleAdd() {
      this.reset();
      this.open = true;
      this.title = "添加用户";
      this.form.password = this.initPassword;
    },
    /** 修改按钮操作 */
    handleUpdate(row) {
      this.reset();
      const userId = row.userId || this.ids;
      getUser(userId).then(response => {
        const u = response.data || {};
        this.form.userId = u.userId;
        this.form.accountType = u.accountType !== undefined && u.accountType !== null ? String(u.accountType) : String(row.accountType);
        this.form.tenantId = u.tenantId;
        this.form.userName = u.userName;
        this.form.nickName = u.nickName;
        this.form.phonenumber = u.phonenumber;
        this.form.email = u.email;
        this.form.sex = u.sex;
        this.form.status = u.status;
        this.form.remark = u.remark;
        this.form.roleId = u.roleId;
        this.form.roleName = row.roleName;
        this.open = true;
        this.title = "修改用户";
        // 子账号可改角色：取其租户的租户角色
        if (this.form.accountType === '2') this.loadRoles(u.tenantId);
      });
    },
    /** 重置密码按钮操作 */
    handleResetPwd(row) {
      this.$prompt('请输入"' + row.userName + '"的新密码', "提示", {
        confirmButtonText: "确定",
        cancelButtonText: "取消",
        closeOnClickModal: false,
        inputPattern: /^.{5,20}$/,
        inputErrorMessage: "用户密码长度必须介于 5 和 20 之间"
      }).then(({ value }) => {
          resetUserPwd(row.userId, value).then(response => {
            this.$modal.msgSuccess("密码重置成功");
          });
        }).catch(() => {});
    },
    /** 提交按钮 */
    submitForm: function() {
      this.$refs["form"].validate(valid => {
        if (!valid) return;
        const f = this.form;
        const body = {
          nickName: f.nickName,
          phonenumber: f.phonenumber,
          email: f.email,
          sex: f.sex,
          status: f.status,
          remark: f.remark
        };
        let req;
        if (f.userId != undefined) {
          body.userId = f.userId;
          // 修改不能改 accountType / tenantId；子账号可改 roleId
          if (f.accountType === '2') body.roleId = f.roleId;
          req = updateUser(body);
        } else {
          // 管理员新建必须传 accountType；accountType=2 时带 tenantId 和 roleId，租户主账号角色由后端自动设置
          body.userName = f.userName;
          body.password = f.password;
          body.accountType = f.accountType;
          if (f.accountType === '2') {
            body.tenantId = f.tenantId;
            body.roleId = f.roleId;
          }
          req = addUser(body);
        }
        this.submitting = true;
        req.then(() => {
          this.$modal.msgSuccess(f.userId != undefined ? "修改成功" : "新增成功");
          this.open = false;
          this.getList();
        }).catch(() => {}).finally(() => { this.submitting = false; });
      });
    },
    /** 删除按钮操作 */
    handleDelete(row) {
      const userIds = row.userId || this.ids;
      const userName = row.userName || '所选用户';
      this.$modal.confirm('是否确认删除用户"' + userName + '"？').then(function() {
        return delUser(userIds);
      }).then(() => {
        this.getList();
        this.$modal.msgSuccess("删除成功");
      }).catch(() => {});
    },
    /** 批量标记待清理 / 取消标记 */
    handleLifecycle(lifecycle) {
      this.lifecycleForm = { lifecycle, remark: '' };
      this.lifecycleOpen = true;
    },
    submitLifecycle() {
      this.submitting = true;
      updateUserLifecycle({
        userIds: this.ids,
        lifecycle: this.lifecycleForm.lifecycle,
        remark: this.lifecycleForm.remark
      }).then(res => {
        const n = res && res.data && res.data.updated;
        this.$modal.msgSuccess(n !== undefined ? '已更新 ' + n + ' 个账号' : '操作成功');
        this.lifecycleOpen = false;
        this.getList();
      }).catch(() => {}).finally(() => { this.submitting = false; });
    }
  }
};
</script>

<style scoped>
.table-scroll {
  width: 100%;
  overflow-x: auto;
}
.form-tip {
  font-size: 12px;
  line-height: 1.5;
  margin-top: 4px;
  color: var(--ui-text-tertiary, #909399);
}

/* 搜索字段保持统一宽度 */
.search-form ::v-deep .el-input,
.search-form ::v-deep .el-select {
  width: 200px;
}
</style>

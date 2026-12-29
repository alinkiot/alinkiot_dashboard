<template>
  <div class="app-container">
    <div class="user-content">
        <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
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
          <right-toolbar table="user" :showSearch.sync="showSearch" @queryTable="getList" :columns="columns"></right-toolbar>
        </el-row>

                <el-table v-loading="loading" :data="userList">
          <el-table-column label="用户名称" align="center" key="userName" prop="userName" v-if="columns[1].visible" min-width="110" :show-overflow-tooltip="true" />
          <el-table-column label="用户昵称" align="center" key="nickName" prop="nickName" v-if="columns[2].visible" min-width="100" :show-overflow-tooltip="true" />
          <el-table-column label="状态" align="center" key="status" v-if="columns[3].visible" width="80">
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
          <el-table-column label="设备数" align="center" key="deviceCount" v-if="columns[4].visible" width="80">
            <template slot-scope="scope">{{ dash(scope.row.deviceCount) }}</template>
          </el-table-column>
          <el-table-column label="项目数" align="center" key="projectCount" v-if="columns[5].visible" width="80">
            <template slot-scope="scope">{{ dash(scope.row.projectCount) }}</template>
          </el-table-column>
          <el-table-column label="最后登录" align="center" key="lastLoginTime" v-if="columns[6].visible" width="160">
            <template slot-scope="scope">{{ fmtTime(scope.row.lastLoginTime) }}</template>
          </el-table-column>
          <el-table-column label="创建时间" align="center" prop="createTime" v-if="columns[7].visible" width="160">
            <template slot-scope="scope">{{ fmtTime(scope.row.createTime) }}</template>
          </el-table-column>
          <el-table-column
            label="操作"
            align="center"
            width="230"
            fixed="right"
            class-name="small-padding fixed-width table-op-col"
          >
            <template slot-scope="scope" v-if="scope.row.userId !== 1">
              <el-button
                size="mini"
                type="text"
                icon="el-icon-view"
                @click="handleUpdate(scope.row)"
                v-hasPermi="['system:user:query']"
              >查看</el-button>
              <el-button
                size="mini"
                type="text"
                icon="el-icon-user"
                @click="handleSubUsers(scope.row)"
              >子账号({{ scope.row.subCount || 0 }})</el-button>
              <el-dropdown trigger="click" style="margin-left: 6px" v-hasPermi="['system:user:resetPwd']">
                <el-button size="mini" type="text" icon="el-icon-d-arrow-right">更多</el-button>
                <el-dropdown-menu slot="dropdown">
                  <el-dropdown-item icon="el-icon-key" @click.native="handleResetPwd(scope.row)">重置密码</el-dropdown-item>
                </el-dropdown-menu>
              </el-dropdown>
            </template>
          </el-table-column>
        </el-table>

        <pagination
          v-show="total>0"
          :total="total"
          :page.sync="queryParams.pageNum"
          :limit.sync="queryParams.pageSize"
          @pagination="getList"
        />
    </div>

    <!-- 添加或修改用户配置对话框 -->
    <el-dialog :title="title" :visible.sync="open" width="600px" custom-class="user-info-dialog" append-to-body @closed="onDialogClosed">
      <el-switch
        v-if="viewMode && open"
        v-model="editing"
        class="edit-switch"
        active-text="编辑"
        v-hasPermi="['system:user:edit']"
        @change="onEditToggle"
      ></el-switch>
      <el-form v-if="viewMode && !editing" class="readonly-form" label-width="90px">
        <el-form-item label="用户名称">{{ dash(viewData.userName) }}</el-form-item>
        <el-form-item label="用户昵称">{{ dash(viewData.nickName) }}</el-form-item>
        <el-form-item label="手机号码">{{ dash(viewData.phonenumber) }}</el-form-item>
        <el-form-item label="邮箱">{{ dash(viewData.email) }}</el-form-item>
        <el-form-item label="用户性别">{{ dictText(dict.type.sys_user_sex, viewData.sex) }}</el-form-item>
        <el-form-item label="状态">{{ dictText(dict.type.sys_normal_disable, viewData.status) }}</el-form-item>
        <el-form-item label="角色">{{ dash(viewData.roleName) }}</el-form-item>
        <el-form-item label="到期时间">{{ fmtTime(viewData.expireTime) }}</el-form-item>
        <el-form-item label="创建时间">{{ fmtTime(viewData.createTime) }}</el-form-item>
        <el-form-item label="最后登录">{{ fmtTime(viewData.lastLoginTime) }}</el-form-item>
        <el-form-item label="备注">{{ dash(viewData.remark) }}</el-form-item>
      </el-form>
      <el-form v-show="!viewMode || editing" ref="form" :model="form" :rules="rules" label-width="90px">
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
        <template v-if="!viewMode || editing">
          <el-button type="primary" :loading="submitting" @click="submitForm">{{ viewMode ? '保 存' : '确 定' }}</el-button>
          <el-button @click="cancel">取 消</el-button>
        </template>
        <el-button v-else @click="cancel">关 闭</el-button>
      </div>
    </el-dialog>

    <!-- 查看子账号（只读） -->
    <el-dialog :title="'子账号：' + subTenantName" :visible.sync="subOpen" width="1000px" custom-class="sub-account-dialog" append-to-body>
      <div class="sub-toolbar">
        <el-button type="primary" plain icon="el-icon-plus" size="mini" v-hasPermi="['system:user:add']" @click="handleSubAdd">新增子账号</el-button>
      </div>
      <el-table v-loading="subLoading" :data="subList" max-height="420">
        <el-table-column label="用户名称" align="center" prop="userName" min-width="110" :show-overflow-tooltip="true" />
        <el-table-column label="用户昵称" align="center" prop="nickName" min-width="110" :show-overflow-tooltip="true" />
        <el-table-column label="角色" align="center" min-width="120" :show-overflow-tooltip="true">
          <template slot-scope="scope">{{ dash(scope.row.roleName) }}</template>
        </el-table-column>
        <el-table-column label="部门" align="center" min-width="120" :show-overflow-tooltip="true">
          <template slot-scope="scope">{{ dash(scope.row.deptName) }}</template>
        </el-table-column>
        <el-table-column label="岗位" align="center" min-width="110" :show-overflow-tooltip="true">
          <template slot-scope="scope">{{ dash(scope.row.postNames) }}</template>
        </el-table-column>
        <el-table-column label="状态" align="center" width="70">
          <template slot-scope="scope">{{ scope.row.status === '0' ? '正常' : (scope.row.status === '1' ? '停用' : '--') }}</template>
        </el-table-column>
        <el-table-column label="最后登录" align="center" width="170">
          <template slot-scope="scope">{{ fmtTime(scope.row.lastLoginTime) }}</template>
        </el-table-column>
        <el-table-column label="到期时间" align="center" width="170">
          <template slot-scope="scope">{{ fmtTime(scope.row.expireTime) }}</template>
        </el-table-column>
      </el-table>
      <pagination
        v-show="subTotal>0"
        :total="subTotal"
        :page.sync="subQuery.pageNum"
        :limit.sync="subQuery.pageSize"
        @pagination="getSubList"
      />
    </el-dialog>

    <!-- 新增子账号（系统管理员替项目管理员建） -->
    <el-dialog title="新增子账号" :visible.sync="subAddOpen" width="520px" custom-class="sub-account-dialog" append-to-body :close-on-click-modal="false" @closed="resetSubAdd">
      <el-form ref="subAddForm" :model="subForm" :rules="subRules" label-width="90px">
        <el-form-item label="所属项目管理员">
          <span>{{ subTenantName }}</span>
        </el-form-item>
        <el-form-item label="用户名" prop="userName">
          <el-input v-model="subForm.userName" placeholder="请输入用户名" maxlength="20" />
        </el-form-item>
        <el-form-item label="昵称" prop="nickName">
          <el-input v-model="subForm.nickName" placeholder="请输入昵称" maxlength="30" />
        </el-form-item>
        <el-form-item label="手机号" prop="phonenumber">
          <el-input v-model="subForm.phonenumber" placeholder="选填，手机号全局唯一" maxlength="11" />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input v-model="subForm.password" type="password" placeholder="请输入密码" maxlength="20" show-password />
        </el-form-item>
        <el-form-item label="角色" prop="roleId">
          <el-select v-model="subForm.roleId" v-loading="subRoleLoading" placeholder="请选择角色" style="width:100%">
            <el-option v-for="r in subRoleChoices" :key="r.roleId" :label="r.label" :value="r.roleId" />
          </el-select>
          <div v-if="subRoleEmpty" class="form-tip" style="color:#f56c6c">该项目管理员还没有角色,请先创建</div>
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-radio-group v-model="subForm.status">
            <el-radio label="0">正常</el-radio>
            <el-radio label="1">停用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="到期时间" prop="expireTime">
          <el-date-picker v-model="subForm.expireTime" type="datetime" value-format="yyyy-MM-dd HH:mm:ss"
            placeholder="不填为长期有效" style="width:100%" />
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button type="primary" :loading="subSubmitting" :disabled="subRoleEmpty" @click="submitSubAdd">确 定</el-button>
        <el-button @click="subAddOpen = false">取 消</el-button>
      </div>
    </el-dialog>

  </div>
</template>

<script>
import { roleOptions } from "@/api/system/subuser";
import { listUser, getUser, addUser, updateUser, resetUserPwd, changeUserStatus } from "@/api/system/user";

export default {
  name: "User",
  dicts: ['sys_normal_disable', 'sys_user_sex'],
  data() {
    return {
      // 遮罩层
      loading: true,
      submitting: false,
      // 用户信息弹窗：查看/编辑
      viewMode: false,
      editing: false,
      viewData: {},
      // 显示搜索条件
      showSearch: true,
      // 总条数
      total: 0,
      // 用户表格数据
      userList: null,
      // 弹出层标题
      title: "",
      // 子账号弹窗
      subOpen: false,
      subLoading: false,
      subList: [],
      subTotal: 0,
      subTenantName: '',
      subQuery: { pageNum: 1, pageSize: 10, tenantId: undefined },
      // 新增子账号
      subAddOpen: false,
      subSubmitting: false,
      subRoleLoading: false,
      subRoleList: [],
      subForm: {},
      subRules: {
        userName: [
          { required: true, message: '用户名不能为空', trigger: 'blur' },
          { min: 2, max: 20, message: '用户名长度必须介于 2 和 20 之间', trigger: 'blur' }
        ],
        nickName: [{ required: true, message: '昵称不能为空', trigger: 'blur' }],
        phonenumber: [{ pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号', trigger: 'blur' }],
        password: [
          { required: true, message: '密码不能为空', trigger: 'blur' },
          { min: 5, max: 20, message: '密码长度必须介于 5 和 20 之间', trigger: 'blur' }
        ],
        roleId: [{ required: true, message: '请选择角色', trigger: 'change' }]
      },
      // 是否显示弹出层
      open: false,
      // 默认密码
      initPassword: "123456",
      // 表单参数
      form: {},
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        userName: undefined,
        phonenumber: undefined,
        status: undefined
      },
      // 列信息
      columns: [
        { key: 0, label: `用户编号`, visible: true },
        { key: 1, label: `用户名称`, visible: true },
        { key: 2, label: `用户昵称`, visible: true },
        { key: 3, label: `状态`, visible: true },
        { key: 4, label: `设备数`, visible: true },
        { key: 5, label: `项目数`, visible: true },
        { key: 6, label: `最后登录`, visible: true },
        { key: 7, label: `创建时间`, visible: true }
      ],
      // 表单校验
      rules: {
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
    // 角色下拉：不列已停用角色
    subRoleChoices() {
      return this.subRoleList.filter(r => r.status !== '1').map(r => ({ roleId: r.roleId, label: r.roleName }));
    },
    subRoleEmpty() {
      return this.subAddOpen && !this.subRoleLoading && this.subRoleChoices.length === 0;
    }
  },
  created() {
    this.getList();
  },
  methods: {
    dictText(list, v) {
      const hit = (list || []).find(d => d.value === v);
      return hit ? hit.label : this.dash(v);
    },
    onEditToggle(on) {
      if (!on) {
        // 关闭编辑：丢弃未保存修改，表单回到原值
        this.fillForm(this.viewData);
        this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
      }
    },
    onDialogClosed() {
      this.editing = false;
      this.viewMode = false;
    },
    fillForm(u) {
      this.form.userId = u.userId;
      this.form.userName = u.userName;
      this.form.nickName = u.nickName;
      this.form.phonenumber = u.phonenumber;
      this.form.email = u.email;
      this.form.sex = u.sex;
      this.form.status = u.status;
      this.form.remark = u.remark;
    },
    dash(v) {
      return v === undefined || v === null || v === '' ? '--' : v;
    },
    fmtTime(v) {
      return v ? this.parseTime(v) : '--';
    },
    /** 查询用户列表 */
    getList() {
      this.loading = true;
      const params = { ...this.queryParams, accountType: 1, 'orderBy[desc]': 'createTime' };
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
        userName: undefined,
        nickName: undefined,
        password: undefined,
        phonenumber: undefined,
        email: undefined,
        sex: undefined,
        status: "0",
        remark: undefined
      };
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
      this.handleQuery();
    },
    /** 查看子账号 */
    handleSubUsers(row) {
      this.subTenantName = row.nickName || row.userName;
      this.subQuery = { pageNum: 1, pageSize: 10, tenantId: row.userId };
      this.subList = [];
      this.subTotal = 0;
      this.subOpen = true;
      this.getSubList();
    },
    getSubList() {
      this.subLoading = true;
      listUser({ ...this.subQuery, accountType: 2 }).then(res => {
        this.subList = res.rows || [];
        this.subTotal = res.total || 0;
      }).catch(() => {}).finally(() => { this.subLoading = false; });
    },
    /** 新增子账号：角色取该项目管理员的租户角色 */
    handleSubAdd() {
      this.resetSubAdd();
      this.subAddOpen = true;
      this.subRoleLoading = true;
      roleOptions({ tenantId: this.subQuery.tenantId }).then(res => {
        this.subRoleList = res.data || [];
      }).catch(() => { this.subRoleList = []; }).finally(() => { this.subRoleLoading = false; });
    },
    resetSubAdd() {
      this.subForm = { userName: undefined, nickName: undefined, phonenumber: undefined, password: undefined, roleId: undefined, status: '0', expireTime: undefined };
      this.subRoleList = [];
      this.subRoleLoading = false;
      this.$nextTick(() => { this.$refs.subAddForm && this.$refs.subAddForm.clearValidate(); });
    },
    submitSubAdd() {
      this.$refs.subAddForm.validate(valid => {
        if (!valid) return;
        const f = this.subForm;
        // 字段与子账号管理页新增一致（单个 roleId），不带部门、岗位
        const body = {
          userName: f.userName,
          nickName: f.nickName,
          phonenumber: f.phonenumber,
          password: f.password,
          roleId: f.roleId,
          status: f.status,
          expireTime: f.expireTime || null,
          accountType: '2',
          tenantId: this.subQuery.tenantId
        };
        this.subSubmitting = true;
        // 失败 msg（含 403）由请求拦截器弹出，这里不重复提示
        addUser(body).then(() => {
          this.$modal.msgSuccess('新增成功');
          this.subAddOpen = false;
          this.subQuery.pageNum = 1;
          this.getSubList();
          this.getList();
        }).catch(() => {}).finally(() => { this.subSubmitting = false; });
      });
    },
    /** 新增按钮操作 */
    handleAdd() {
      this.reset();
      this.viewMode = false;
      this.editing = false;
      this.open = true;
      this.title = "添加用户";
      this.form.password = this.initPassword;
    },
    /** 修改按钮操作 */
    handleUpdate(row) {
      this.reset();
      this.editing = false;
      getUser(row.userId).then(response => {
        const u = response.data || {};
        // 接口详情缺失的字段回退用列表行（如到期时间、最后登录）
        const pick = k => (u[k] !== undefined && u[k] !== null ? u[k] : row[k]);
        this.viewData = {
          userId: pick('userId'), userName: pick('userName'), nickName: pick('nickName'),
          phonenumber: pick('phonenumber'), email: pick('email'), sex: pick('sex'),
          status: pick('status'), remark: pick('remark'), expireTime: pick('expireTime'),
          createTime: pick('createTime'), lastLoginTime: pick('lastLoginTime'),
          roleName: pick('roleName') || (Array.isArray(u.roles) ? u.roles.map(r => r.roleName).join('、') : undefined)
        };
        this.fillForm(this.viewData);
        this.viewMode = true;
        this.open = true;
        this.title = "用户信息";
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
          req = updateUser(body);
        } else {
          // 固定创建项目管理员，后端没有 accountType 默认值，必须传 1
          body.userName = f.userName;
          body.password = f.password;
          body.accountType = 1;
          req = addUser(body);
        }
        this.submitting = true;
        req.then(() => {
          this.$modal.msgSuccess(f.userId != undefined ? "修改成功" : "新增成功");
          if (f.userId != undefined) {
            // 编辑保存后回到只读，展示最新值
            this.viewData = Object.assign({}, this.viewData, body);
            this.editing = false;
          } else {
            this.open = false;
          }
          this.getList();
        }).catch(() => {}).finally(() => { this.submitting = false; });
      });
    }
  }
};
</script>

<style scoped>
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

<style>
/* 子账号弹窗：窄屏不超出视口 */
.sub-account-dialog {
  max-width: 95%;
}
.user-info-dialog {
  max-width: 95%;
}
.user-info-dialog .edit-switch {
  position: absolute;
  top: 18px;
  right: 56px;
}
.readonly-form .el-form-item {
  margin-bottom: 8px;
  word-break: break-all;
}
.sub-toolbar {
  margin-bottom: 10px;
}
</style>

<template>
  <div class="app-container">
    <el-row :gutter="20" type="flex" class="user-layout">
      <!--部门数据-->
      <el-col :span="4" :xs="24" class="dept-col">
        <div class="dept-tree-panel">
          <el-tree
            :data="deptTreeData"
            :props="defaultProps"
            node-key="id"
            :expand-on-click-node="false"
            ref="tree"
            default-expand-all
            highlight-current
            @node-click="handleNodeClick"
          >
            <span slot-scope="{ data }" class="dept-tree-node" :class="{ 'is-no-dept': data.isNoDept }">
              <i v-if="data.isNoDept" class="el-icon-warning-outline"></i>
              <span>{{ data.label }}</span>
            </span>
          </el-tree>
        </div>
      </el-col>
      <!--用户数据-->
      <el-col :span="20" :xs="24">
        <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
          <el-form-item label="部门" prop="deptId">
            <treeselect
              v-model="queryParams.deptId"
              :options="deptOptions"
              :show-count="true"
              :clearable="true"
              placeholder="请选择部门"
              class="dept-search-select"
              @input="handleDeptChange"
            />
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
            <el-button
              type="danger"
              icon="el-icon-delete"
              size="mini"
              :disabled="multiple"
              @click="handleDelete"
              v-hasPermi="['system:user:remove']"
            >删除</el-button>
          </el-col>
<!--          <el-col :span="1.5">-->
<!--            <el-button-->
<!--              type="info"-->
<!--              -->
<!--              icon="el-icon-upload2"-->
<!--              size="mini"-->
<!--              @click="handleImport"-->
<!--              v-hasPermi="['system:user:import']"-->
<!--            >导入</el-button>-->
<!--          </el-col>-->
          <right-toolbar table="user" :showSearch.sync="showSearch" @queryTable="getList" :columns="columns" @download="handleExport"></right-toolbar>
        </el-row>

        <el-table v-loading="loading" :data="userList" @selection-change="handleSelectionChange">
          <el-table-column type="selection" width="50" align="center" />
<!--          <el-table-column label="用户编号" align="center" key="userId" prop="userId" v-if="columns[0].visible" />-->
          <el-table-column label="用户名称" align="center" key="userName" prop="userName" v-if="columns[1].visible" :show-overflow-tooltip="true" />
          <el-table-column label="用户昵称" align="center" key="nickName" prop="nickName" v-if="columns[2].visible" :show-overflow-tooltip="true" />
          <el-table-column label="部门" align="center" key="deptName" prop="deptName" v-if="columns[3].visible" :show-overflow-tooltip="true">
            <template slot-scope="scope">
              <span v-if="scope.row.deptName">{{ scope.row.deptName }}</span>
              <span v-else class="dept-empty">未分配</span>
            </template>
          </el-table-column>
          <el-table-column label="手机号码" align="center" key="phonenumber" prop="phonenumber" v-if="columns[4].visible" width="120" />
          <el-table-column label="状态" align="center" key="status" v-if="columns[5].visible">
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
          <el-table-column label="创建时间" align="center" prop="createTime" v-if="columns[6].visible" width="160">
            <template slot-scope="scope">
              <span>{{ parseTime(scope.row.createTime) }}</span>
            </template>
          </el-table-column>
          <el-table-column
            label="操作"
            align="center"
            width="200"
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
                size="mini"
                type="text"
                icon="el-icon-delete"
                @click="handleDelete(scope.row)"
                v-hasPermi="['system:user:remove']"
              >删除</el-button>
              <el-dropdown size="mini" @command="(command) => handleCommand(command, scope.row)" v-hasPermi="['system:user:resetPwd', 'system:user:edit']">
                <span class="el-dropdown-link">
                  <i class="el-icon-d-arrow-right el-icon--right"></i>更多
                </span>
                <el-dropdown-menu slot="dropdown">
                  <el-dropdown-item command="handleResetPwd" icon="el-icon-key"
                    v-hasPermi="['system:user:resetPwd']">重置密码</el-dropdown-item>
                  <el-dropdown-item command="handleAuthRole" icon="el-icon-circle-check"
                    v-hasPermi="['system:user:edit']">分配角色</el-dropdown-item>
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
          @pagination="handlePagination"
        />
      </el-col>
    </el-row>

    <!-- 添加或修改用户配置对话框 -->
    <el-dialog :title="title" :visible.sync="open" width="600px">
      <el-form ref="form" :model="form" :rules="rules" label-width="80px">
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
            <el-form-item label="归属部门" prop="deptId">
              <treeselect v-model="form.deptId" :options="deptOptions" :show-count="true" placeholder="请选择归属部门" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="12">
            <el-form-item label="手机号码" prop="phonenumber">
              <el-input v-model="form.phonenumber" placeholder="请输入手机号码" maxlength="11" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="邮箱" prop="email">
              <el-input v-model="form.email" placeholder="请输入邮箱" maxlength="50" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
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
          <el-col :span="12">
            <el-form-item label="状态">
              <el-radio-group v-model="form.status">
                <el-radio
                  v-for="dict in dict.type.sys_normal_disable"
                  :key="dict.value"
                  :label="dict.value"
                >{{dict.label}}</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="12">
            <el-form-item label="岗位">
              <el-select v-model="form.postIds" multiple placeholder="请选择岗位">
                <el-option
                  v-for="item in postOptions"
                  :key="item.postId"
                  :label="item.postName"
                  :value="item.postId"
                  :disabled="item.status == 1"
                ></el-option>
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="角色">
              <el-select v-model="form.roleIds" multiple placeholder="请选择角色">
                <el-option
                  v-for="item in roleOptions"
                  :key="item.roleId"
                  :label="item.roleName"
                  :value="item.roleId"
                  :disabled="item.status == 1"
                ></el-option>
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row>
          <el-col :span="24">
            <el-form-item label="备注">
              <el-input v-model="form.remark" type="textarea" placeholder="请输入内容"></el-input>
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button type="primary" @click="submitForm">确 定</el-button>
        <el-button @click="cancel">取 消</el-button>
      </div>
    </el-dialog>

    <!-- 分配角色对话框 -->
    <el-dialog title="分配角色" :visible.sync="authRoleOpen" width="600px" @close="authRoleClose">
      <div style="margin-bottom:16px">
        <span style="margin-right:24px">用户昵称：<b>{{ authRoleForm.nickName }}</b></span>
        <span>登录账号：<b>{{ authRoleForm.userName }}</b></span>
      </div>
      <el-table
        v-loading="authRoleLoading"
        :data="authRoleList"
        :row-key="row => row.roleId"
        ref="authRoleTable"
        @row-click="row => $refs.authRoleTable.toggleRowSelection(row)"
        @selection-change="sel => authRoleIds = sel.map(i => i.roleId)"
      >
        <el-table-column type="selection" :reserve-selection="true" width="50" align="center" />
        <el-table-column label="角色名称" prop="roleName" />
        <el-table-column label="权限字符" prop="roleKey" />
      </el-table>
      <div slot="footer">
        <el-button type="primary" @click="submitAuthRole">确 定</el-button>
        <el-button @click="authRoleClose">取 消</el-button>
      </div>
    </el-dialog>
<!--    <el-dialog :title="upload.title" :visible.sync="upload.open" width="400px" >-->
<!--      <el-upload-->
<!--        ref="upload"-->
<!--        :limit="1"-->
<!--        accept=".csv"-->
<!--        :headers="upload.headers"-->
<!--        :action="upload.url + '?updateSupport=' + upload.updateSupport"-->
<!--        :disabled="upload.isUploading"-->
<!--        :on-progress="handleFileUploadProgress"-->
<!--        :on-success="handleFileSuccess"-->
<!--        :auto-upload="false"-->
<!--        drag-->
<!--      >-->
<!--        <i class="el-icon-upload"></i>-->
<!--        <div class="el-upload__text">将文件拖到此处，或<em>点击上传</em></div>-->
<!--        <div class="el-upload__tip text-center" slot="tip">-->
<!--          <div class="el-upload__tip" slot="tip">-->
<!--            <el-checkbox v-model="upload.updateSupport" /> 是否更新已经存在的用户数据-->
<!--          </div>-->
<!--          <span>仅允许导入csv格式文件。</span>-->
<!--          <el-link type="primary" :underline="false" style="font-size:12px;vertical-align: baseline;" @click="importTemplate">下载模板</el-link>-->
<!--        </div>-->
<!--      </el-upload>-->
<!--      <div slot="footer" class="dialog-footer">-->
<!--        <el-button type="primary" @click="submitFileForm">确 定</el-button>-->
<!--        <el-button @click="upload.open = false">取 消</el-button>-->
<!--      </div>-->
<!--    </el-dialog>-->
  </div>
</template>

<script>
import { listUser, getUser, delUser, addUser, updateUser, resetUserPwd, changeUserStatus, getAuthRole, updateAuthRole } from "@/api/system/user";
import { getToken } from "@/utils/auth";
import { treeselect } from "@/api/system/dept";
import Treeselect from "@riophae/vue-treeselect";
import "@riophae/vue-treeselect/dist/vue-treeselect.css";
import { saveAs } from "file-saver";

// 左侧部门树里的虚拟节点：查看没有部门的用户
const NO_DEPT_NODE_ID = "__no_dept__";
// 无部门筛选需要先拉全量再本地过滤，给一个足够大的分页上限
const NO_DEPT_FETCH_SIZE = 100000;

export default {
  name: "User",
  dicts: ['sys_normal_disable', 'sys_user_sex'],
  components: { Treeselect },
  data() {
    return {
      // 遮罩层
      loading: true,
      // 选中数组
      ids: [],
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
      // 部门树选项
      deptOptions: undefined,
      // 是否处于“未分配部门”筛选模式
      noDeptMode: false,
      // “未分配部门”筛选下缓存的全量用户，用于本地分页
      noDeptRows: [],
      // 是否显示弹出层
      open: false,
      // 默认密码
      initPassword: "123456",
      // 岗位选项
      postOptions: [],
      // 角色选项
      roleOptions: [],
      // 表单参数
      form: {},
      defaultProps: {
        children: "children",
        label: "label"
      },
      // 用户导入参数
      // upload: {
      //   // 是否显示弹出层（用户导入）
      //   open: false,
      //   // 弹出层标题（用户导入）
      //   title: "",
      //   // 是否禁用上传
      //   isUploading: false,
      //   // 是否更新已经存在的用户数据
      //   updateSupport: 0,
      //   // 设置上传的请求头部
      //   headers: { Authorization: "Bearer " + getToken() },
      //   // 上传的地址
      //   url: process.env.VUE_APP_BASE_API + "/system/user/importData"
      // },
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        userName: undefined,
        phonenumber: undefined,
        status: undefined,
        deptId: undefined
      },
      // 列信息
      columns: [
        { key: 0, label: `用户编号`, visible: true },
        { key: 1, label: `用户名称`, visible: true },
        { key: 2, label: `用户昵称`, visible: true },
        { key: 3, label: `部门`, visible: true },
        { key: 4, label: `手机号码`, visible: true },
        { key: 5, label: `状态`, visible: true },
        { key: 6, label: `创建时间`, visible: true }
      ],
      // 分配角色弹窗
      authRoleOpen: false,
      authRoleLoading: false,
      authRoleForm: {},
      authRoleList: [],
      authRoleIds: [],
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
    // 真实部门树 + 虚拟的“未分配部门”节点（只用于左侧树，不污染右侧下拉选项）
    deptTreeData() {
      const depts = Array.isArray(this.deptOptions) ? this.deptOptions : [];
      return [
        { id: NO_DEPT_NODE_ID, label: "未分配部门", isNoDept: true },
        ...depts
      ];
    }
  },
  created() {
    this.getList();
    this.getTreeselect();
    // this.getConfigKey("sys.user.initPassword").then(response => {
    //   this.initPassword = response.msg;
    // });
  },
  methods: {
    /** 查询用户列表 */
    getList() {
      if (this.noDeptMode) {
        this.getNoDeptList();
        return;
      }
      this.loading = true;
      listUser(this.queryParams).then(response => {
          this.userList = response.rows;
          this.total = response.total;
          this.loading = false;
        }
      );
    },
    /** 查询没有部门的用户：接口不支持按“无部门”筛选，先拉全量再本地过滤分页 */
    getNoDeptList() {
      this.loading = true;
      const query = {
        ...this.queryParams,
        deptId: undefined,
        pageNum: 1,
        pageSize: NO_DEPT_FETCH_SIZE
      };
      listUser(query).then(response => {
        this.noDeptRows = (response.rows || []).filter(row => !row.deptName);
        this.total = this.noDeptRows.length;
        this.applyNoDeptPage();
        this.loading = false;
      }).catch(() => {
        this.loading = false;
      });
    },
    /** “未分配部门”模式下本地分页 */
    applyNoDeptPage() {
      const { pageNum, pageSize } = this.queryParams;
      const totalPages = Math.max(1, Math.ceil(this.noDeptRows.length / pageSize));
      const current = Math.min(pageNum, totalPages);
      if (current !== pageNum) {
        this.queryParams.pageNum = current;
      }
      const start = (current - 1) * pageSize;
      this.userList = this.noDeptRows.slice(start, start + pageSize);
    },
    /** 分页切换：普通模式走接口，未分配模式只切本地缓存 */
    handlePagination() {
      if (this.noDeptMode) {
        this.applyNoDeptPage();
        return;
      }
      this.getList();
    },
    /** 查询部门下拉树结构 */
    getTreeselect() {
      treeselect().then(response => {
        this.deptOptions = response.data;
        // 树数据渲染后再设置高亮，否则 setCurrentKey 找不到节点
        this.$nextTick(() => this.syncTreeHighlight());
      });
    },
    // 节点单击事件（与右侧部门下拉共用 queryParams.deptId，天然同步）
    handleNodeClick(data) {
      if (data.isNoDept) {
        this.noDeptMode = true;
        this.queryParams.deptId = undefined;
      } else {
        this.noDeptMode = false;
        this.queryParams.deptId = data.id;
      }
      this.handleQuery();
    },
    // 右侧部门下拉选中/清空：同步左侧树高亮并查询用户
    handleDeptChange() {
      this.noDeptMode = false;
      this.syncTreeHighlight();
      this.handleQuery();
    },
    // 同步左侧树高亮到当前选中的部门
    syncTreeHighlight() {
      this.$nextTick(() => {
        if (this.$refs.tree) {
          const key = this.noDeptMode ? NO_DEPT_NODE_ID : (this.queryParams.deptId || undefined);
          this.$refs.tree.setCurrentKey(key);
        }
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
        deptId: undefined,
        userName: undefined,
        nickName: undefined,
        password: undefined,
        phonenumber: undefined,
        email: undefined,
        sex: undefined,
        status: "0",
        remark: undefined,
        postIds: [],
        roleIds: []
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
      this.noDeptMode = false;
      this.noDeptRows = [];
      this.syncTreeHighlight();
      this.handleQuery();
    },
    // 多选框选中数据
    handleSelectionChange(selection) {
      this.ids = selection.map(item => item.userId);
      this.multiple = !selection.length;
    },
    // 更多操作触发
    handleCommand(command, row) {
      switch (command) {
        case "handleResetPwd":
          this.handleResetPwd(row);
          break;
        case "handleAuthRole":
          this.handleAuthRole(row);
          break;
        default:
          break;
      }
    },
    /** 新增按钮操作 */
    handleAdd() {
      this.reset();
      this.getTreeselect();
      getUser().then(response => {
        this.postOptions = response.posts;
        this.roleOptions = response.roles;
        this.open = true;
        this.title = "添加用户";
        this.form.password = this.initPassword;
      });
    },
    /** 修改按钮操作 */
    handleUpdate(row) {
      this.reset();
      this.getTreeselect();
      const userId = row.userId || this.ids;
      getUser(userId).then(response => {
        // this.form = response.data;
        this.form.userId = response.data.userId;
        this.form.deptId = response.data.deptId;
        this.form.userName = response.data.userName;
        this.form.nickName = response.data.nickName;
        this.form.password = response.data.password;
        this.form.phonenumber = response.data.phonenumber;
        this.form.email = response.data.email;
        this.form.sex = response.data.sex;
        this.form.status = response.data.status;
        this.form.remark = response.data.remark;
        this.postOptions = response.posts;
        this.roleOptions = response.roles;
        this.form.postIds = response.postIds;
        this.form.roleIds = response.roleIds;
        this.open = true;
        this.title = "修改用户";
        this.form.password = "";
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
    /** 分配角色操作 */
    handleAuthRole(row) {
      this.authRoleForm = {};
      this.authRoleList = [];
      this.authRoleIds = [];
      this.authRoleLoading = true;
      this.authRoleOpen = true;
      getAuthRole(row.userId).then(response => {
        this.authRoleForm = response.user;
        this.authRoleList = response.roles;
        this.authRoleLoading = false;
        this.$nextTick(() => {
          response.roles.forEach(role => {
            if (role.flag) {
              this.$refs.authRoleTable.toggleRowSelection(role, true);
            }
          });
        });
      });
    },
    /** 分配角色关闭 */
    authRoleClose() {
      this.authRoleOpen = false;
      this.$refs.authRoleTable && this.$refs.authRoleTable.clearSelection();
    },
    /** 分配角色提交 */
    submitAuthRole() {
      updateAuthRole({
        userId: this.authRoleForm.userId,
        roleIds: this.authRoleIds.join(',')
      }).then(() => {
        this.$modal.msgSuccess("授权成功");
        this.authRoleClose();
        this.getList();
      });
    },
    /** 提交按钮 */
    submitForm: function() {
      this.$refs["form"].validate(valid => {
        if (valid) {
          if (this.form.userId != undefined) {
            updateUser(this.form).then(response => {
              this.$modal.msgSuccess("修改成功");
              this.open = false;
              this.getList();
            });
          } else {
            addUser(this.form).then(response => {
              this.$modal.msgSuccess("新增成功");
              this.open = false;
              this.getList();
            });
          }
        }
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
    /** 导出按钮操作 */
    handleExport() {
      if (this.noDeptMode) {
        this.exportNoDeptList();
        return;
      }
      this.download('system/export/user', {
        ...this.queryParams
      }, `user_${new Date().getTime()}.csv`)
    },
    /** “未分配部门”视图没有后端筛选参数，直接在本地导出当前筛选结果 */
    exportNoDeptList() {
      if (!this.noDeptRows.length) {
        this.$modal.msgWarning("没有可导出的数据");
        return;
      }
      const escapeCell = value => `"${String(value == null ? "" : value).replace(/"/g, '""')}"`;
      const headers = ["用户名称", "用户昵称", "部门", "手机号码", "状态", "创建时间"];
      const lines = this.noDeptRows.map(row => [
        row.userName,
        row.nickName,
        "未分配",
        row.phonenumber,
        row.status === "0" ? "正常" : "停用",
        this.parseTime(row.createTime)
      ].map(escapeCell).join(","));
      const content = "\uFEFF" + [headers.map(escapeCell).join(","), ...lines].join("\r\n");
      saveAs(new Blob([content], { type: "text/csv;charset=utf-8" }), `user_no_dept_${new Date().getTime()}.csv`);
    }
    // /** 导入按钮操作 */
    // handleImport() {
    //   this.upload.title = "用户导入";
    //   this.upload.open = true;
    // },
    // /** 下载模板操作 */
    // importTemplate() {
    //   this.download('system/user/importTemplate', {
    //   }, `user_template_${new Date().getTime()}.csv`)
    // },
    // // 文件上传中处理
    // handleFileUploadProgress(event, file, fileList) {
    //   this.upload.isUploading = true;
    // },
    // // 文件上传成功处理
    // handleFileSuccess(response, file, fileList) {
    //   this.upload.open = false;
    //   this.upload.isUploading = false;
    //   this.$refs.upload.clearFiles();
    //   this.$alert("<div style='overflow: auto;overflow-x: hidden;max-height: 70vh;padding: 10px 20px 0;'>" + response.msg + "</div>", "导入结果", { dangerouslyUseHTMLString: true });
    //   this.getList();
    // },
    // // 提交上传文件
    // submitFileForm() {
    //   this.$refs.upload.submit();
    // }
  }
};
</script>

<style scoped>
/* 左侧部门树面板：用边框围成卡片，与右侧内容区呼应 */
.user-layout {
  flex-wrap: wrap;
}
/* 左列与右列等高：列本身拉伸，树面板撑满整列 */
.dept-col {
  display: flex;
}
.dept-tree-panel {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--ui-border);
  border-radius: 8px;
  background: var(--ui-surface);
  padding: 8px;
  overflow-y: auto;
}
/* 深色主题里 .el-tree 被主题层单独铺了不透明底色，会和面板底色形成一圈明显色差；
   这里让树透出面板自身的表面色，整块容器保持统一 */
.dept-tree-panel ::v-deep .el-tree {
  background-color: transparent !important;
  background-image: none;
}

/* 虚拟的“未分配部门”节点：弱化显示，和真实部门区分开 */
.dept-tree-node {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.dept-tree-node.is-no-dept {
  color: var(--ui-text-secondary);
}
.dept-tree-node.is-no-dept i {
  color: var(--ui-warning-text);
}

/* 表格里没有部门的用户用灰色占位，避免整列留白 */
.dept-empty {
  color: var(--ui-text-tertiary);
}

/* 右栏被左侧部门树挤窄，压缩搜索字段宽度，让条件与按钮排布紧凑 */
.search-form ::v-deep .el-input,
.search-form ::v-deep .el-select {
  width: 175px;
}
.search-form ::v-deep .vue-treeselect {
  width: 175px;
}
</style>
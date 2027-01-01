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
          <el-col :span="1.5">
            <el-button
              type="primary"
              plain
              icon="el-icon-plus"
              size="mini"
              :title="selectedOwner ? '所属项目管理员：' + ownerLabel(selectedOwner) : '先在表格中勾选一个项目管理员'"
              @click="handleSubAdd"
              v-hasPermi="['system:user:add']"
            >新增子账号</el-button>
          </el-col>
          <right-toolbar table="user" :showSearch.sync="showSearch" @queryTable="getList" :columns="columns"></right-toolbar>
        </el-row>

                <el-table ref="userTable" v-loading="loading" :data="userList" class="single-select-table" @select="onRowSelect">
          <el-table-column type="selection" width="45" align="center" />
          <el-table-column label="用户名称" align="center" key="userName" prop="userName" v-if="columns[1].visible" min-width="110" :show-overflow-tooltip="true" />
          <el-table-column label="用户昵称" align="center" key="nickName" prop="nickName" v-if="columns[2].visible" min-width="100" :show-overflow-tooltip="true" />
          <el-table-column label="状态" align="center" key="status" v-if="columns[3].visible" width="80">
            <template slot-scope="scope">
              <el-tag v-if="scope.row.status === '0' || scope.row.status === '1'" size="small" :type="scope.row.status === '0' ? 'success' : 'danger'">{{ scope.row.status === '0' ? '正常' : '停用' }}</el-tag>
              <span v-else>--</span>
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
            width="150"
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
              <el-dropdown v-if="hasMoreActions" trigger="click" style="margin-left: 6px">
                <el-button size="mini" type="text" icon="el-icon-d-arrow-right">更多</el-button>
                <el-dropdown-menu slot="dropdown">
                  <el-dropdown-item v-if="checkPermi(['system:user:query'])" icon="el-icon-user" @click.native="handleSubUsers(scope.row)">子账号({{ scope.row.subCount || 0 }})</el-dropdown-item>
                  <el-dropdown-item v-if="checkPermi(['system:user:resetPwd'])" icon="el-icon-key" @click.native="handleResetPwd(scope.row)">重置密码</el-dropdown-item>
                  <el-dropdown-item v-if="canRemoveTenant" divided icon="el-icon-delete" class="remove-tenant-item" :disabled="removePreviewLoading" @click.native="handleRemoveTenant(scope.row)">删除</el-dropdown-item>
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
      <el-tooltip v-if="viewMode && open && canEdit" :content="editing ? '取消编辑' : '编辑'" placement="top">
        <el-button class="edit-icon-btn" :class="{ 'is-active': editing }" circle icon="el-icon-edit" @click="toggleEdit"></el-button>
      </el-tooltip>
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
          <el-button @click="viewMode ? exitEdit() : cancel()">取 消</el-button>
        </template>
        <el-button v-else @click="cancel">关 闭</el-button>
      </div>
    </el-dialog>

    <!-- 查看子账号（只读） -->
    <el-dialog :title="'子账号：' + subTenantName" :visible.sync="subOpen" width="1000px" custom-class="sub-account-dialog" append-to-body>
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
        <el-table-column v-if="canEdit" label="操作" align="center" width="70" fixed="right">
          <template slot-scope="scope">
            <el-tooltip content="编辑" placement="top">
              <el-button class="row-edit-btn" type="text" icon="el-icon-edit" @click="handleSubEdit(scope.row)"></el-button>
            </el-tooltip>
          </template>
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

    <!-- 新增子账号（系统管理员替项目管理员建，独立弹窗） -->
    <el-dialog title="新增子账号" :visible.sync="subAddOpen" width="520px" custom-class="sub-account-dialog" append-to-body :close-on-click-modal="false" @closed="resetSubAdd">
      <el-form ref="subAddForm" :model="subForm" :rules="subRules" label-width="110px">
        <el-form-item label="所属项目管理员">{{ ownerLabel(subOwner) }}</el-form-item>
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

    <!-- 删除项目管理员及其全部数据 -->
    <el-dialog title="删除项目管理员及其全部数据" :visible.sync="removeOpen" width="520px" custom-class="remove-tenant-dialog" append-to-body
      :close-on-click-modal="false" :close-on-press-escape="!removeSubmitting" :show-close="!removeSubmitting" @closed="onRemoveClosed">
      <el-alert type="error" show-icon :closable="false" title="此操作不可恢复，会连带删除该项目管理员名下的全部数据" />
      <div class="remove-target">账号：<b>{{ removeTarget.userName }}</b><span v-if="removeTarget.nickName && removeTarget.nickName !== removeTarget.userName">（{{ removeTarget.nickName }}）</span></div>
      <ul class="remove-counts">
        <li v-for="c in removeMainList" :key="c.key" :class="{ 'is-zero': c.value === 0 }">
          <span class="remove-count-label">{{ c.label }}</span><span class="remove-count-num">{{ c.value }}</span>
        </li>
      </ul>
      <div v-if="removeMinorList.length" class="remove-minor">
        <el-button type="text" size="mini" @click="removeMinorOpen = !removeMinorOpen">
          其它关联数据（{{ removeMinorTotal }} 条）<i :class="removeMinorOpen ? 'el-icon-arrow-up' : 'el-icon-arrow-down'"></i>
        </el-button>
        <ul v-show="removeMinorOpen" class="remove-counts remove-counts-minor">
          <li v-for="c in removeMinorList" :key="c.key" :class="{ 'is-zero': c.value === 0 }">
            <span class="remove-count-label">{{ c.label }}</span><span class="remove-count-num">{{ c.value }}</span>
          </li>
        </ul>
      </div>
      <div v-if="removeProductList.length" class="remove-retained">
        <div class="remove-retained-title">以下产品不删除，归属转给你</div>
        <div class="remove-retained-list">
          <span v-for="p in removeProductShown" :key="p.key" class="remove-product">{{ p.name }}<em v-if="p.isPublic" class="remove-product-tag">公共</em></span>
          <span v-if="removeProductTotal > removeProductShown.length" class="remove-product-more">等 {{ removeProductTotal }} 个</span>
        </div>
      </div>
      <div v-else-if="removeProductCount > 0" class="remove-retained">
        <div class="remove-retained-title">{{ removeProductCount }} 个产品保留</div>
      </div>
      <div class="remove-confirm-tip">请输入该账号用户名 <b>{{ removeTarget.userName }}</b> 以确认</div>
      <el-input v-model="removeConfirmName" autocomplete="off" :disabled="removeSubmitting" placeholder="请输入用户名" @keyup.enter.native="submitRemoveTenant" />
      <div slot="footer" class="dialog-footer">
        <el-button type="danger" :loading="removeSubmitting" :disabled="!removeMatched || removeSubmitting" @click="submitRemoveTenant">确认删除</el-button>
        <el-button :disabled="removeSubmitting" @click="removeOpen = false">取 消</el-button>
      </div>
    </el-dialog>

    <!-- 编辑子账号（从子账号列表行右侧编辑图标进入，打开即为编辑态） -->
    <el-dialog title="编辑子账号" :visible.sync="subEditOpen" width="520px" custom-class="sub-account-dialog" append-to-body :close-on-click-modal="false">
      <el-form ref="subEditForm" :model="subEditForm" :rules="subEditRules" label-width="90px" v-loading="subEditLoading">
        <el-form-item label="用户名">{{ subEditForm.userName }}</el-form-item>
        <el-form-item label="昵称" prop="nickName">
          <el-input v-model="subEditForm.nickName" placeholder="请输入昵称" maxlength="30" />
        </el-form-item>
        <el-form-item label="手机号" prop="phonenumber">
          <el-input v-model="subEditForm.phonenumber" placeholder="选填，手机号全局唯一" maxlength="11" />
        </el-form-item>
        <el-form-item label="角色" prop="roleId">
          <el-select v-model="subEditForm.roleId" placeholder="请选择角色" style="width:100%">
            <el-option v-for="r in subEditRoleChoices" :key="r.roleId" :label="r.label" :value="r.roleId" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-radio-group v-model="subEditForm.status">
            <el-radio label="0">正常</el-radio>
            <el-radio label="1">停用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="到期时间">
          <el-date-picker v-model="subEditForm.expireTime" type="datetime" value-format="yyyy-MM-dd HH:mm:ss"
            placeholder="不填为长期有效" style="width:100%" />
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button type="primary" :loading="subEditSubmitting" :disabled="subEditLoading" @click="submitSubEdit">保 存</el-button>
        <el-button @click="subEditOpen = false">取 消</el-button>
      </div>
    </el-dialog>

  </div>
</template>

<script>
import { checkPermi } from "@/utils/permission";
import { roleOptions } from "@/api/system/subuser";
import { listUser, getUser, addUser, updateUser, resetUserPwd, removeTenantPreview, removeTenant } from "@/api/system/user";
import { isAdmin } from "@/utils/account";

// 删除预览 counts 键 → 中文标签；未知键直接显示原键名
const REMOVE_COUNT_LABELS = {
  devices: '设备', subDevices: '子设备', deviceHistory: '设备历史数据',
  projects: '项目', subAccounts: '子账号', authRecords: '授权记录',
  scenes: '场景', apps: '应用', rules: '规则', alarms: '告警', groups: '设备分组',
  roleMenus: '角色菜单', roleDepts: '角色部门', userRoles: '用户角色', userPosts: '用户岗位',
  sceneViews: '场景视图', sceneDevices: '场景设备', projectMembers: '项目成员', projectMenus: '项目菜单',
  tenantInvites: '邀请链接', roles: '租户角色', posts: '岗位', depts: '部门'
};
// 主要数据的展示顺序（未知键排在其后）；其余为「其它关联数据」
const REMOVE_MAIN_KEYS = ['devices', 'subDevices', 'deviceHistory', 'projects', 'subAccounts', 'authRecords', 'scenes', 'apps', 'rules', 'alarms', 'groups'];
const REMOVE_MINOR_KEYS = ['roleMenus', 'roleDepts', 'userRoles', 'userPosts', 'sceneViews', 'sceneDevices', 'projectMembers', 'projectMenus', 'tenantInvites', 'roles', 'posts', 'depts'];
const REMOVE_PRODUCT_SHOW = 10;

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
      // 主列表勾选的项目管理员（单选），新增子账号的所属人
      selectedOwner: null,
      // 删除项目管理员
      removeOpen: false,
      removePreviewLoading: false,
      removeSubmitting: false,
      removeTarget: {},
      removeCounts: {},
      removeProducts: [],
      removeProductCount: 0,
      removeProductTotalRaw: null,
      removeMinorOpen: false,
      removeConfirmName: '',
      subOwner: {},
      // 编辑子账号
      subEditOpen: false,
      subEditLoading: false,
      subEditSubmitting: false,
      subEditForm: {},
      subEditRoleList: [],
      subEditRules: {
        nickName: [{ required: true, message: '昵称不能为空', trigger: 'blur' }],
        phonenumber: [{ pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号', trigger: 'blur' }],
        roleId: [{ required: true, message: '请选择角色', trigger: 'change' }]
      },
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
    // 「更多」下拉：有查看、重置密码或删除权限任一才显示
    hasMoreActions() {
      return checkPermi(['system:user:query']) || checkPermi(['system:user:resetPwd']) || checkPermi(['system:user:remove']);
    },
    // 删除项目管理员：仅平台账号且有 system:user:remove
    canRemoveTenant() {
      return isAdmin() && checkPermi(['system:user:remove']);
    },
    removeMainList() {
      const all = this.toCountList(this.removeCounts);
      const known = REMOVE_MAIN_KEYS.map(k => all.find(c => c.key === k)).filter(Boolean);
      const unknown = all.filter(c => !REMOVE_MAIN_KEYS.includes(c.key) && !REMOVE_MINOR_KEYS.includes(c.key));
      return known.concat(unknown);
    },
    removeMinorList() {
      const all = this.toCountList(this.removeCounts);
      return REMOVE_MINOR_KEYS.map(k => all.find(c => c.key === k)).filter(Boolean);
    },
    removeMinorTotal() {
      return this.removeMinorList.reduce((n, c) => n + c.value, 0);
    },
    // 保留产品（新结构：[{id,name,scope}]）；旧结构的数字/非列表不在这里处理
    removeProductList() {
      return (Array.isArray(this.removeProducts) ? this.removeProducts : []).map((p, i) => {
        if (p === null || p === undefined) return null;
        if (typeof p !== 'object') return { key: i, name: String(p), isPublic: false };
        const v = p.name || p.productName || p.id;
        if (v === undefined || v === null || v === '') return null;
        return { key: p.id !== undefined ? p.id + '_' + i : i, name: String(v), isPublic: p.scope === 'public' };
      }).filter(Boolean);
    },
    removeProductShown() {
      return this.removeProductList.slice(0, REMOVE_PRODUCT_SHOW);
    },
    removeProductTotal() {
      const t = this.removeProductTotalRaw;
      return typeof t === 'number' && t >= this.removeProductList.length ? t : this.removeProductList.length;
    },
    // 用户名完全一致（区分大小写，不去首尾空格）
    removeMatched() {
      const n = this.removeTarget.userName;
      return !!n && this.removeConfirmName === n;
    },
    // 角色下拉：不列已停用角色
    subRoleChoices() {
      return this.subRoleList.filter(r => r.status !== '1').map(r => ({ roleId: r.roleId, label: r.roleName }));
    },
    subRoleEmpty() {
      return this.subAddOpen && !!this.subForm.tenantId && !this.subRoleLoading && this.subRoleChoices.length === 0;
    },
    subEditRoleChoices() {
      const cur = this.subEditForm.roleId;
      const list = this.subEditRoleList.filter(r => r.status !== '1' || r.roleId === cur)
        .map(r => ({ roleId: r.roleId, label: r.status === '1' ? r.roleName + '（已停用）' : r.roleName }));
      if (cur !== undefined && cur !== null && !list.some(r => r.roleId === cur)) {
        list.push({ roleId: cur, label: this.subEditForm.roleName || ('#' + cur) });
      }
      return list;
    },
    canEdit() {
      return this.$auth.hasPermi('system:user:edit');
    }
  },
  created() {
    this.getList();
  },
  methods: {
    checkPermi,
    dictText(list, v) {
      const hit = (list || []).find(d => d.value === v);
      return hit ? hit.label : this.dash(v);
    },
    toggleEdit() {
      if (this.editing) {
        this.exitEdit();
      } else {
        this.editing = true;
      }
    },
    // 退出编辑：丢弃未保存修改，表单回到原值，回到只读
    exitEdit() {
      this.editing = false;
      this.fillForm(this.viewData);
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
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
      // 翻页 / 搜索 / 重置 / 刷新 / 新增成功后都会走这里：清空勾选
      this.selectedOwner = null;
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
    toCountList(obj) {
      return Object.keys(obj || {})
        .filter(k => typeof obj[k] === 'number')
        .map(k => ({ key: k, label: REMOVE_COUNT_LABELS[k] || k, value: obj[k] }));
    },
    /** 删除项目管理员：先预览将被删除的数据，成功后再弹确认框 */
    handleRemoveTenant(row) {
      if (this.removePreviewLoading || this.removeSubmitting) return;
      this.removePreviewLoading = true;
      removeTenantPreview(row.userId).then(res => {
        const d = (res && res.data) || {};
        // 结构：{ counts: {键: 数字}, retained: {键: 数字}, total }；counts 缺失时把 data 里的数字键当作条数
        let counts = d.counts;
        if (!counts || typeof counts !== 'object') {
          counts = {};
          Object.keys(d).forEach(k => { if (typeof d[k] === 'number' && k !== 'userId' && k !== 'total') counts[k] = d[k]; });
        }
        this.removeCounts = counts;
        // retained.products：新结构是列表（配 retained.productTotal），旧结构是数字
        const rp = d.retained && typeof d.retained === 'object' ? d.retained.products : undefined;
        this.removeProducts = Array.isArray(rp) ? rp : [];
        this.removeProductTotalRaw = d.retained && typeof d.retained.productTotal === 'number' ? d.retained.productTotal : null;
        this.removeProductCount = typeof rp === 'number' && rp > 0 ? rp : 0;
        this.removeMinorOpen = false;
        this.removeTarget = { userId: row.userId, userName: row.userName, nickName: row.nickName };
        this.removeConfirmName = '';
        this.removeOpen = true;
      }).catch(err => {
        // 404 / 无状态码（网络异常）视为后端未部署；403、500 等是后端明确拒绝，显示其原因
        const code = err && err.code;
        const msg = code && code !== 404 && err.message ? err.message : '当前后端不支持删除项目管理员';
        this.$modal.msgError(msg);
      }).finally(() => { this.removePreviewLoading = false; });
    },
    submitRemoveTenant() {
      if (!this.removeMatched || this.removeSubmitting) return;
      this.removeSubmitting = true;
      removeTenant(this.removeTarget.userId, this.removeConfirmName).then(res => {
        const d = (res && res.data) || {};
        let total = d.total;
        if (typeof total !== 'number') {
          total = Object.keys(d.deleted || {}).reduce((n, k) => n + (typeof d.deleted[k] === 'number' ? d.deleted[k] : 0), 0);
        }
        const tp = Array.isArray(d.transferredProducts) ? d.transferredProducts.length : 0;
        this.$modal.msgSuccess('已删除：共 ' + total + ' 条数据' + (tp > 0 ? '；' + tp + ' 个产品归属已转给你' : ''));
        this.removeOpen = false;
        // getList 会清空主列表勾选
        if (this.$refs.userTable) this.$refs.userTable.clearSelection();
        this.getList();
      }).catch(() => {
        // 失败提示已由 request.js 弹出，保持弹窗打开
      }).finally(() => { this.removeSubmitting = false; });
    },
    onRemoveClosed() {
      this.removeConfirmName = '';
      this.removeTarget = {};
      this.removeCounts = {};
      this.removeProducts = [];
      this.removeProductCount = 0;
      this.removeProductTotalRaw = null;
      this.removeMinorOpen = false;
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
    ownerLabel(o) {
      if (!o) return '';
      return o.nickName && o.nickName !== o.userName ? o.userName + '（' + o.nickName + '）' : o.userName;
    },
    // 主列表勾选：只允许单选，勾选新行时取消其它行
    onRowSelect(selection, row) {
      const checked = selection.includes(row);
      this.$refs.userTable.clearSelection();
      if (checked) this.$refs.userTable.toggleRowSelection(row, true);
      this.selectedOwner = checked ? row : null;
    },
    /** 新增子账号：所属项目管理员取自主列表勾选的那一行 */
    handleSubAdd() {
      const o = this.selectedOwner;
      if (!o) {
        this.$modal.msgWarning('请先在表格中勾选一个项目管理员');
        return;
      }
      this.resetSubAdd();
      this.subOwner = o;
      this.subForm.tenantId = o.userId;
      this.subAddOpen = true;
      this.subRoleLoading = true;
      roleOptions({ tenantId: o.userId }).then(res => {
        if (this.subForm.tenantId !== o.userId) return;
        this.subRoleList = res.data || [];
      }).catch(() => { this.subRoleList = []; }).finally(() => { this.subRoleLoading = false; });
    },
    resetSubAdd() {
      this.subForm = { tenantId: undefined, userName: undefined, nickName: undefined, phonenumber: undefined, password: undefined, roleId: undefined, status: '0', expireTime: undefined };
      this.subRoleList = [];
      this.subRoleLoading = false;
      this.subOwner = {};
      this.$nextTick(() => { this.$refs.subAddForm && this.$refs.subAddForm.clearValidate(); });
    },
    /** 编辑子账号：字段与子账号管理页修改一致（昵称、手机号、角色、状态、到期时间），其余字段原样带回 */
    handleSubEdit(row) {
      this.subEditForm = { userId: row.userId, userName: row.userName, roleName: row.roleName };
      this.subEditRoleList = [];
      this.subEditOpen = true;
      this.subEditLoading = true;
      this.$nextTick(() => { this.$refs.subEditForm && this.$refs.subEditForm.clearValidate(); });
      const tenantId = row.tenantId || this.subQuery.tenantId;
      Promise.all([
        getUser(row.userId),
        roleOptions({ tenantId }).catch(() => ({ data: [] }))
      ]).then(([res, roles]) => {
        const u = res.data || {};
        const pick = k => (u[k] !== undefined && u[k] !== null ? u[k] : row[k]);
        this.subEditRoleList = roles.data || [];
        this.subEditForm = {
          userId: row.userId,
          userName: pick('userName'),
          nickName: pick('nickName'),
          phonenumber: pick('phonenumber'),
          email: pick('email'),
          remark: pick('remark'),
          roleId: u.roleId !== undefined ? u.roleId : row.roleId,
          roleName: row.roleName,
          status: pick('status'),
          expireTime: pick('expireTime') || undefined
        };
      }).catch(() => { this.subEditOpen = false; }).finally(() => { this.subEditLoading = false; });
    },
    submitSubEdit() {
      this.$refs.subEditForm.validate(valid => {
        if (!valid) return;
        const f = this.subEditForm;
        const body = {
          userId: f.userId,
          userName: f.userName,
          nickName: f.nickName,
          phonenumber: f.phonenumber,
          email: f.email,
          roleId: f.roleId,
          status: f.status,
          remark: f.remark,
          expireTime: f.expireTime || null
        };
        this.subEditSubmitting = true;
        updateUser(body).then(() => {
          this.$modal.msgSuccess('修改成功');
          this.subEditOpen = false;
          this.getSubList();
        }).catch(() => {}).finally(() => { this.subEditSubmitting = false; });
      });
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
          tenantId: f.tenantId
        };
        this.subSubmitting = true;
        // 失败 msg（含 403）由请求拦截器弹出，这里不重复提示
        addUser(body).then(() => {
          this.$modal.msgSuccess('新增成功');
          this.subAddOpen = false;
          this.getList();
          if (this.subOpen) {
            this.subQuery.pageNum = 1;
            this.getSubList();
          }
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
/* 主列表勾选为单选：隐藏表头全选框 */
.single-select-table ::v-deep .el-table__header .el-checkbox { display: none; }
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
/* 更多菜单里的「删除」：全局深色主题对下拉项颜色用了 !important，这里用更高特异性压过 */
body .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item,
body .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):hover,
body .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):focus { color: #f56c6c !important; }
body .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):hover,
body .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):focus { background-color: rgba(245, 108, 108, 0.14) !important; }
body.theme-dark .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item,
body.theme-dark-blue .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item,
body.theme-green .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item,
body.theme-dark .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):hover,
body.theme-dark-blue .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):hover,
body.theme-green .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):hover { color: #ff7875 !important; }
body.theme-dark .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):hover,
body.theme-dark-blue .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):hover,
body.theme-green .el-dropdown-menu .el-dropdown-menu__item.remove-tenant-item:not(.is-disabled):hover { background-color: rgba(255, 120, 117, 0.2) !important; }
.remove-tenant-dialog { max-width: 95%; }
.remove-tenant-dialog .remove-target { margin: 12px 0 8px; word-break: break-all; }
.remove-tenant-dialog .remove-counts {
  list-style: none; margin: 0 0 10px; padding: 0;
  display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px 16px;
}
.remove-tenant-dialog .remove-counts li {
  display: flex; justify-content: space-between; padding: 4px 8px;
  background: rgba(245, 108, 108, 0.12); color: inherit; border-radius: 4px; font-size: 13px;
}
.remove-tenant-dialog .remove-counts li .remove-count-num { color: #c45656; }
body.theme-dark .remove-tenant-dialog .remove-counts li .remove-count-num,
body.theme-dark-blue .remove-tenant-dialog .remove-counts li .remove-count-num,
body.theme-green .remove-tenant-dialog .remove-counts li .remove-count-num { color: #ff8c8a; }
.remove-tenant-dialog .remove-counts li.is-zero { background: rgba(144, 147, 153, 0.12); color: #909399; }
.remove-tenant-dialog .remove-counts li.is-zero .remove-count-num { color: #909399 !important; }
.remove-tenant-dialog .remove-minor { margin-bottom: 8px; }
.remove-tenant-dialog .remove-counts-minor { margin: 4px 0 0; }
.remove-tenant-dialog .remove-counts-minor li { background: rgba(144, 147, 153, 0.12); color: #909399; font-size: 12px; }
.remove-tenant-dialog .remove-counts-minor li .remove-count-num { color: inherit !important; }
.remove-tenant-dialog .remove-retained { margin: 8px 0; padding: 8px 10px; background: rgba(103, 194, 58, 0.12); border-radius: 4px; font-size: 13px; word-break: break-all; }
.remove-tenant-dialog .remove-retained-title { color: #529b2e; margin-bottom: 4px; }
body.theme-dark .remove-tenant-dialog .remove-retained-title,
body.theme-dark-blue .remove-tenant-dialog .remove-retained-title,
body.theme-green .remove-tenant-dialog .remove-retained-title { color: #95d475; }
.remove-tenant-dialog .remove-retained-list { color: inherit; line-height: 1.8; }
.remove-tenant-dialog .remove-product { display: inline-block; margin-right: 12px; }
.remove-tenant-dialog .remove-product-tag { font-style: normal; font-size: 11px; margin-left: 4px; padding: 0 5px; border-radius: 3px; background: rgba(64, 158, 255, 0.16); color: #337ecc; }
body.theme-dark .remove-tenant-dialog .remove-product-tag,
body.theme-dark-blue .remove-tenant-dialog .remove-product-tag,
body.theme-green .remove-tenant-dialog .remove-product-tag { color: #79bbff; }
.remove-tenant-dialog .remove-product-more { opacity: 0.85; }
.remove-tenant-dialog .remove-count-num { font-weight: 600; margin-left: 8px; }
.remove-tenant-dialog .remove-confirm-tip { margin: 14px 0 8px; word-break: break-all; }
@media (max-width: 480px) {
  .remove-tenant-dialog .remove-counts { gap: 4px 8px; }
  .remove-tenant-dialog .el-dialog__body { padding: 12px 16px; }
}
/* 子账号弹窗：窄屏不超出视口 */
.sub-account-dialog {
  max-width: 95%;
}
.user-info-dialog {
  max-width: 95%;
}
.user-info-dialog .edit-icon-btn {
  position: absolute;
  top: 12px;
  right: 52px;
  width: 32px;
  height: 32px;
  padding: 0;
  z-index: 1;
}
.user-info-dialog .edit-icon-btn.is-active {
  color: var(--current-color, #0071e3);
  border-color: var(--current-color, #0071e3);
}
.sub-account-dialog .row-edit-btn {
  min-width: 32px;
  min-height: 32px;
  font-size: 16px;
}
.readonly-form .el-form-item {
  margin-bottom: 8px;
  word-break: break-all;
}
</style>

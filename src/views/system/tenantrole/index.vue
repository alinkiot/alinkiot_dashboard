<template>
  <div class="app-container tenantrole-page">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" class="search-form">
      <el-form-item v-if="admin" label="所属租户" prop="tenantId">
        <el-select v-model="queryParams.tenantId" placeholder="全部租户" :clearable="!sysadminOnly" filterable @change="handleQuery">
          <el-option v-for="t in tenantOptions" :key="t.userId" :label="tenantLabel(t)" :value="t.userId" />
        </el-select>
      </el-form-item>
      <el-form-item label="角色名称" prop="roleName">
        <el-input v-model="queryParams.roleName" placeholder="请输入角色名称" clearable @keyup.enter.native="handleQuery" />
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="queryParams.status" placeholder="角色状态" clearable>
          <el-option label="正常" value="0" />
          <el-option label="停用" value="1" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
        <el-button icon="el-icon-refresh" size="mini" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button type="primary" icon="el-icon-plus" size="mini" @click="handleAdd" v-hasPermi="['system:role:add']">新增</el-button>
      </el-col>
    </el-row>

    <div class="table-scroll">
      <el-table v-loading="loading" :data="roleList" style="min-width: 920px">
        <el-table-column v-if="admin" label="所属租户" min-width="110" show-overflow-tooltip>
          <template slot-scope="scope">{{ tenantNameOf(scope.row.tenantId) }}</template>
        </el-table-column>
        <el-table-column label="角色名称" prop="roleName" min-width="130" show-overflow-tooltip />
        <el-table-column label="数据范围" width="120">
          <template slot-scope="scope">{{ scopeText(scope.row.dataScope) }}</template>
        </el-table-column>
        <el-table-column label="状态" width="80" align="center">
          <template slot-scope="scope">
            <el-switch v-model="scope.row.status" active-value="0" inactive-value="1"
              :loading="scope.row.statusLoading" @change="handleStatusChange(scope.row)" />
          </template>
        </el-table-column>
        <el-table-column label="人数" width="80" align="center">
          <template slot-scope="scope">{{ scope.row.userCount || 0 }}</template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createTime" width="160">
          <template slot-scope="scope">{{ parseTime(scope.row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="170" class-name="small-padding fixed-width">
          <template slot-scope="scope">
            <el-button size="mini" type="text" icon="el-icon-edit" @click="handleUpdate(scope.row)" v-hasPermi="['system:role:edit']">修改</el-button>
            <el-tooltip :disabled="!hasUsers(scope.row)" content="该角色下还有账号" placement="top">
              <span>
                <el-button size="mini" type="text" icon="el-icon-delete" :disabled="hasUsers(scope.row)"
                  @click="handleDelete(scope.row)" v-hasPermi="['system:role:remove']">删除</el-button>
              </span>
            </el-tooltip>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <pagination v-show="total>0" :total="total" :page.sync="queryParams.pageNum" :limit.sync="queryParams.pageSize" @pagination="getList" />

    <el-dialog :title="title" :visible.sync="open" width="560px" append-to-body>
      <el-form ref="form" :model="form" :rules="rules" label-width="90px">
        <el-form-item v-if="admin && !form.roleId" label="所属租户" prop="tenantId">
          <el-select v-model="form.tenantId" placeholder="请选择所属租户" filterable style="width:100%">
            <el-option v-for="t in tenantOptions" :key="t.userId" :label="tenantLabel(t)" :value="t.userId" />
          </el-select>
        </el-form-item>
        <el-form-item label="角色名称" prop="roleName">
          <el-input v-model="form.roleName" placeholder="请输入角色名称" maxlength="30" />
        </el-form-item>
        <el-form-item label="数据范围" prop="dataScope">
          <el-radio-group v-model="form.dataScope">
            <el-radio v-for="o in scopeOptions" :key="o.value" :label="o.value">{{ o.label }}</el-radio>
          </el-radio-group>
          <div v-if="form.dataScope === '2'" class="form-tip warn">该角色的账号只能看到被授权的项目，需要到项目详情里授权</div>
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio label="0">正常</el-radio>
            <el-radio label="1">停用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="菜单权限">
          <el-tree v-loading="treeLoading" class="tree-border" :data="menuOptions" show-checkbox ref="menu"
            node-key="id" :props="{ children: 'children', label: 'label' }" empty-text="暂无可分配菜单" />
          <div class="form-tip">只能勾选可分配的菜单；管理类菜单（子账号管理、租户角色）不可授予。</div>
        </el-form-item>
        <el-form-item label="备注" prop="remark">
          <el-input v-model="form.remark" type="textarea" placeholder="请输入备注" />
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button type="primary" :loading="submitting" @click="submitForm">确 定</el-button>
        <el-button @click="open = false">取 消</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import { listRole, getRole, addRole, updateRole, delRole, changeRoleStatus } from '@/api/system/role';
import { treeselect, roleMenuTreeselect } from '@/api/system/menu';
import { listTenantOwners } from '@/api/system/subuser';
import { isAdmin } from '@/utils/account';

// 数据范围取值（规格 2.5、3.3）：'1' 全租户、'5' 仅本人、'2' 仅授权项目
const SCOPE_OPTIONS = [
  { value: '1', label: '全租户' },
  { value: '5', label: '仅本人' },
  { value: '2', label: '仅授权项目' }
];

export default {
  name: 'TenantRole',
  data() {
    return {
      loading: false,
      submitting: false,
      treeLoading: false,
      total: 0,
      roleList: [],
      tenantOptions: [],
      menuOptions: [],
      scopeOptions: SCOPE_OPTIONS,
      title: '',
      open: false,
      form: {},
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        roleName: undefined,
        status: undefined,
        tenantId: undefined
      },
      rules: {
        tenantId: [{ required: true, message: '请选择所属租户', trigger: 'change' }],
        roleName: [{ required: true, message: '角色名称不能为空', trigger: 'blur' }],
        dataScope: [{ required: true, message: '请选择数据范围', trigger: 'change' }]
      }
    };
  },
  computed: {
    admin() {
      return isAdmin();
    },
    // 系统管理员（roles 含 sysadmin 且不含 admin）：后端要求必须带 tenantId，否则 403
    sysadminOnly() {
      const roles = this.$store.getters.roles || [];
      return roles.includes('sysadmin') && !roles.includes('admin');
    }
  },
  created() {
    if (this.admin) {
      listTenantOwners().then(res => {
        this.tenantOptions = res.rows || [];
        if (this.sysadminOnly) this.selectFirstTenant();
      }).catch(() => { this.loading = false; });
      // 系统管理员要等租户列表加载完、选好租户再请求
      if (this.sysadminOnly) return;
    }
    this.getList();
  },
  methods: {
    selectFirstTenant() {
      if (!this.queryParams.tenantId && this.tenantOptions.length) {
        this.queryParams.tenantId = this.tenantOptions[0].userId;
      }
      if (this.queryParams.tenantId) this.getList();
    },
    tenantLabel(t) {
      const name = t.nickName && t.nickName !== t.userName ? t.nickName + '（' + t.userName + '）' : t.userName;
      return t.isDefaultTenant === true ? name + ' · 默认项目管理员' : name;
    },
    tenantNameOf(id) {
      const t = this.tenantOptions.find(o => String(o.userId) === String(id));
      return t ? this.tenantLabel(t) : (id === undefined || id === null ? '-' : '#' + id);
    },
    scopeText(v) {
      const o = SCOPE_OPTIONS.find(s => s.value === String(v));
      return o ? o.label : '-';
    },
    hasUsers(row) {
      return Number(row.userCount) > 0;
    },
    getList() {
      this.loading = true;
      const params = { ...this.queryParams };
      Object.keys(params).forEach(k => { if (params[k] === undefined || params[k] === '') delete params[k]; });
      listRole(params).then(res => {
        this.roleList = res.rows || [];
        this.total = res.total || 0;
        this.loading = false;
      }).catch(() => { this.loading = false; });
    },
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    resetQuery() {
      this.resetForm('queryForm');
      this.queryParams.tenantId = undefined;
      if (this.sysadminOnly) this.selectFirstTenant();
      else this.handleQuery();
    },
    reset() {
      this.form = {
        roleId: undefined,
        tenantId: undefined,
        roleName: undefined,
        dataScope: '1',
        status: '0',
        remark: undefined
      };
      this.menuOptions = [];
      this.resetForm('form');
    },
    // 菜单树（后端已按身份过滤可分配菜单）：
    // 新增（无 roleId）：GET /system/menu/list?show=treeselect，返回 data（树）；
    // 编辑：带 queryFun=roleMenuTreeselect 和 roleId，返回 menus（树）和 checkedKeys
    loadMenuTree(roleId) {
      this.treeLoading = true;
      const req = roleId ? roleMenuTreeselect(roleId) : treeselect();
      return req.then(res => {
        this.menuOptions = (roleId ? res.menus : res.data) || [];
        return roleId ? (res.checkedKeys || []) : [];
      }).finally(() => { this.treeLoading = false; });
    },
    handleAdd() {
      this.reset();
      this.title = '新增租户角色';
      this.open = true;
      this.loadMenuTree(undefined).catch(() => {});
    },
    handleUpdate(row) {
      this.reset();
      this.title = '修改租户角色';
      Promise.all([getRole(row.roleId), this.loadMenuTree(row.roleId)]).then(([roleRes, keys]) => {
        const r = roleRes.data || {};
        this.form = {
          roleId: r.roleId,
          tenantId: r.tenantId,
          roleName: r.roleName,
          dataScope: r.dataScope !== undefined && r.dataScope !== null ? String(r.dataScope) : '1',
          status: r.status,
          remark: r.remark
        };
        this.open = true;
        this.$nextTick(() => {
          // 只设置叶子节点为选中，父节点由树自动算出半选，避免勾满所有子级
          keys.forEach(k => {
            const node = this.$refs.menu && this.$refs.menu.getNode(k);
            if (node && node.isLeaf) this.$refs.menu.setChecked(k, true, false);
          });
        });
      }).catch(() => {});
    },
    submitForm() {
      this.$refs.form.validate(valid => {
        if (!valid) return;
        const f = this.form;
        const tree = this.$refs.menu;
        const menuIds = tree.getCheckedKeys().concat(tree.getHalfCheckedKeys());
        const body = {
          roleName: f.roleName,
          dataScope: f.dataScope,
          status: f.status,
          remark: f.remark,
          menuIds,
          menuCheckStrictly: true
        };
        // 主账号的 tenantId 由会话决定；管理员新增必须选租户（不带 tenantId 为系统角色）；roleKey 由服务端生成
        const doSave = () => {
          let req;
          if (f.roleId) {
            body.roleId = f.roleId;
            req = updateRole(body);
          } else {
            if (this.admin) body.tenantId = f.tenantId;
            req = addRole(body);
          }
          this.submitting = true;
          // 失败时（如菜单超出可分配范围，后端整体拒绝）后端 msg 由请求拦截器弹出
          return req.then(() => {
            this.$modal.msgSuccess(f.roleId ? '修改成功' : '新增成功');
            this.open = false;
            this.getList();
          }).catch(() => {}).finally(() => { this.submitting = false; });
        };
        // 修改角色会清掉该角色下账号的会话
        if (f.roleId) {
          this.$modal.confirm('保存后该角色下的账号需要重新登录，确认保存吗？').then(doSave).catch(() => {});
        } else {
          doSave();
        }
      });
    },
    handleStatusChange(row) {
      const text = row.status === '0' ? '启用' : '停用';
      const tip = row.status === '0' ? '' : '，该角色下的账号需要重新登录';
      this.$modal.confirm('确认要' + text + '角色“' + row.roleName + '”吗' + tip + '？').then(() => {
        this.$set(row, 'statusLoading', true);
        return changeRoleStatus(row.roleId, row.status);
      }).then(() => {
        this.$modal.msgSuccess(text + '成功');
      }).catch(() => {
        row.status = row.status === '0' ? '1' : '0';
      }).finally(() => {
        this.$set(row, 'statusLoading', false);
      });
    },
    handleDelete(row) {
      this.$modal.confirm('确认删除角色“' + row.roleName + '”吗？该角色下的账号需要重新登录。').then(() => delRole(row.roleId)).then(() => {
        this.getList();
        this.$modal.msgSuccess('删除成功');
      }).catch(() => {});
    }
  }
};
</script>

<style scoped>
.table-scroll {
  width: 100%;
  overflow-x: auto;
}
.search-form ::v-deep .el-input,
.search-form ::v-deep .el-select {
  width: 200px;
}
.tree-border {
  width: 100%;
  max-height: 320px;
  overflow: auto;
  border: 1px solid var(--ui-border, #e5e6eb);
  border-radius: 4px;
  padding: 4px 0;
}
.form-tip {
  font-size: 12px;
  line-height: 1.5;
  margin-top: 4px;
  color: var(--ui-text-tertiary, #909399);
}
.form-tip.warn {
  color: #e6a23c;
}
</style>

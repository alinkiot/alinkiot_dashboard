<template>
  <div class="app-container subuser-page">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" class="search-form">
      <el-form-item v-if="admin" label="所属租户" prop="tenantId">
        <el-select v-model="queryParams.tenantId" placeholder="全部租户" clearable filterable @change="handleQuery">
          <el-option v-for="t in tenantOptions" :key="t.userId" :label="tenantLabel(t)" :value="t.userId" />
        </el-select>
      </el-form-item>
      <el-form-item label="账号" prop="userName">
        <el-input v-model="queryParams.userName" placeholder="请输入账号" clearable @keyup.enter.native="handleQuery" />
      </el-form-item>
      <el-form-item label="手机号" prop="phonenumber">
        <el-input v-model="queryParams.phonenumber" placeholder="请输入手机号" clearable @keyup.enter.native="handleQuery" />
      </el-form-item>
      <el-form-item v-if="!sysAdmin" label="部门" prop="deptId">
        <treeselect v-model="queryParams.deptId" :options="deptOptions" :normalizer="deptNormalizer" :show-count="false"
          placeholder="全部部门" style="width:200px" @input="handleQuery" />
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="queryParams.status" placeholder="账号状态" clearable>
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
        <el-button type="primary" icon="el-icon-plus" size="mini" @click="handleAdd" v-hasPermi="['system:user:add']">新增</el-button>
      </el-col>
      <el-col v-if="isOwner" :span="1.5">
        <el-button plain type="success" icon="el-icon-link" size="mini" @click="openInvite" v-hasPermi="['system:user:add']">邀请注册</el-button>
      </el-col>
    </el-row>

    <!-- 不要再包一层 overflow 容器：固定列只有在 el-table 自己滚动时才能正确定位，外层滚动会让固定列盖住前面的列 -->
    <div>
      <el-table v-loading="loading" :data="userList">
        <el-table-column v-if="admin" label="所属租户" min-width="110" show-overflow-tooltip>
          <template slot-scope="scope">{{ tenantNameOf(scope.row.tenantId) }}</template>
        </el-table-column>
        <el-table-column label="账号" prop="userName" min-width="110" show-overflow-tooltip />
        <el-table-column label="昵称" prop="nickName" min-width="100" show-overflow-tooltip />
        <el-table-column label="手机号" prop="phonenumber" width="125" />
        <el-table-column label="角色" prop="roleName" min-width="110" show-overflow-tooltip />
        <el-table-column v-if="!sysAdmin" label="部门" min-width="100" show-overflow-tooltip>
          <template slot-scope="scope">{{ scope.row.deptName || '--' }}</template>
        </el-table-column>
        <el-table-column v-if="!sysAdmin" label="岗位" min-width="110" show-overflow-tooltip>
          <template slot-scope="scope">{{ scope.row.postNames || '--' }}</template>
        </el-table-column>
        <el-table-column label="数据范围" width="110">
          <template slot-scope="scope">{{ scopeText(scope.row) }}</template>
        </el-table-column>
        <el-table-column label="授权项目" width="90" align="center">
          <template slot-scope="scope">
            <el-button v-if="scope.row.projectCount > 0" type="text" size="mini" @click="showProjects(scope.row)" v-hasPermi="['system:user:query']">
              {{ scope.row.projectCount }}
            </el-button>
            <span v-else>{{ scope.row.projectCount || 0 }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="80" align="center">
          <template slot-scope="scope">
            <el-switch v-model="scope.row.status" active-value="0" inactive-value="1"
              :loading="scope.row.statusLoading" @change="handleStatusChange(scope.row)" />
          </template>
        </el-table-column>
        <el-table-column label="有效期" width="160">
          <template slot-scope="scope">
            <span v-if="scope.row.expireTime">{{ scope.row.expireTime }}</span>
            <span v-else class="muted">长期有效</span>
          </template>
        </el-table-column>
        <el-table-column label="创建时间" prop="createTime" min-width="170">
          <template slot-scope="scope">{{ parseTime(scope.row.createTime) }}</template>
        </el-table-column>
        <el-table-column label="操作" width="250" fixed="right" class-name="small-padding fixed-width">
          <template slot-scope="scope">
            <el-button size="mini" type="text" icon="el-icon-edit" @click="handleUpdate(scope.row)" v-hasPermi="['system:user:edit']">修改</el-button>
            <el-button size="mini" type="text" icon="el-icon-key" @click="handleResetPwd(scope.row)" v-hasPermi="['system:user:resetPwd']">重置密码</el-button>
            <el-button size="mini" type="text" icon="el-icon-delete" @click="handleDelete(scope.row)" v-hasPermi="['system:user:remove']">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <pagination v-show="total>0" :total="total" :page.sync="queryParams.pageNum" :limit.sync="queryParams.pageSize" @pagination="getList" />

    <el-dialog :title="title" :visible.sync="open" width="560px" append-to-body>
      <el-form ref="form" :model="form" :rules="rules" label-width="90px">
        <el-form-item v-if="admin && !form.userId" label="所属租户" prop="tenantId">
          <el-select v-model="form.tenantId" placeholder="请选择所属租户" filterable style="width:100%" @change="loadRoles">
            <el-option v-for="t in tenantOptions" :key="t.userId" :label="tenantLabel(t)" :value="t.userId" />
          </el-select>
          <div class="form-tip">体验账号请选“默认项目管理员”。</div>
        </el-form-item>
        <el-form-item label="账号" prop="userName">
          <el-input v-model="form.userName" placeholder="请输入账号" maxlength="30" :disabled="!!form.userId" />
          <div class="form-tip">用户名全局唯一，建议加公司前缀。</div>
        </el-form-item>
        <el-form-item label="昵称" prop="nickName">
          <el-input v-model="form.nickName" placeholder="请输入昵称" maxlength="30" />
        </el-form-item>
        <el-form-item label="手机号" prop="phonenumber">
          <el-input v-model="form.phonenumber" placeholder="选填，手机号全局唯一" maxlength="11" />
        </el-form-item>
        <el-form-item label="邮箱" prop="email">
          <el-input v-model="form.email" placeholder="选填" maxlength="50" />
        </el-form-item>
        <el-form-item v-if="!form.userId" label="密码" prop="password">
          <el-input v-model="form.password" type="password" placeholder="请输入密码" maxlength="20" show-password />
        </el-form-item>
        <el-form-item label="角色" prop="roleId">
          <el-select v-model="form.roleId" placeholder="请选择角色" style="width:100%" :disabled="admin && !form.userId && !form.tenantId">
            <el-option v-for="r in roleChoices" :key="r.roleId" :label="r.label" :value="r.roleId" />
          </el-select>
          <div class="form-tip">数据范围由角色决定：全租户、仅本人、仅授权项目（需在项目详情里授权）。</div>
        </el-form-item>
        <el-form-item v-if="!sysAdmin" label="部门" prop="deptId">
          <treeselect v-model="form.deptId" :options="deptOptions" :normalizer="deptNormalizer" placeholder="选填，仅作标签"
            @input="deptTouched = true" />
        </el-form-item>
        <el-form-item v-if="!sysAdmin" label="岗位" prop="postIds">
          <el-select v-model="form.postIds" multiple placeholder="选填，仅作标签" style="width:100%" @change="postTouched = true">
            <el-option v-for="p in postOptions" :key="p.postId" :label="p.postName" :value="p.postId"
              :disabled="p.status === '1'" />
          </el-select>
          <div v-if="!sysAdmin" class="form-tip">部门、岗位只是给账号打标签，不影响权限和数据范围。</div>
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-radio-group v-model="form.status">
            <el-radio label="0">正常</el-radio>
            <el-radio label="1">停用</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="admin" label="有效期" prop="expireTime">
          <el-date-picker v-model="form.expireTime" type="datetime" value-format="yyyy-MM-dd HH:mm:ss"
            placeholder="不填为长期有效" style="width:100%" />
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

    <el-dialog title="邀请注册" :visible.sync="inviteOpen" width="520px" append-to-body>
      <div v-loading="inviteLoading" style="min-height: 90px">
        <template v-if="invite">
          <el-input :value="inviteUrl" readonly size="small">
            <el-button slot="append" icon="el-icon-document-copy" @click="copyInvite">复制</el-button>
          </el-input>
          <div class="form-tip">有效期至 {{ invite.expireTime }}（生成后 7 天有效）。通过该链接注册的账号是你名下的「只看」角色子账号。</div>
          <div style="margin-top: 12px">
            <el-button size="small" type="primary" plain @click="regenInvite">重新生成</el-button>
            <el-button size="small" type="danger" plain @click="revokeInviteLink">作废</el-button>
          </div>
        </template>
        <template v-else-if="!inviteLoading">
          <div class="form-tip" style="margin-top: 0">当前没有有效的邀请链接。</div>
          <el-button size="small" type="primary" style="margin-top: 10px" @click="createInviteLink">生成链接</el-button>
        </template>
      </div>
    </el-dialog>

    <el-dialog :title="'授权项目：' + projectUser" :visible.sync="projectOpen" width="480px" append-to-body>
      <el-table :data="projectList" v-loading="projectLoading" size="small" max-height="320">
        <el-table-column label="项目" min-width="140" show-overflow-tooltip>
          <template slot-scope="scope">{{ scope.row.projectName || ('#' + scope.row.projectId) }}</template>
        </el-table-column>
        <el-table-column label="权限" width="80">
          <template slot-scope="scope">{{ scope.row.access === 'w' ? '可写' : (scope.row.access === 'r' ? '只读' : '-') }}</template>
        </el-table-column>
        <el-table-column label="授权时间" prop="grantTime" width="160" />
      </el-table>
      <div class="form-tip">授权在“项目详情 → 授权成员”里调整。</div>
    </el-dialog>
  </div>
</template>

<script>
import { listUser, getUser, delUser, addUser, updateUser, resetUserPwd, changeUserStatus } from '@/api/system/user';
import { roleOptions, listTenantOwners, listUserProjects, getInvite, createInvite, revokeInvite } from '@/api/system/subuser';
import { treeselect as deptTreeselect } from '@/api/system/dept';
import Treeselect from '@riophae/vue-treeselect';
import '@riophae/vue-treeselect/dist/vue-treeselect.css';
import { isAdmin, isTenantOwner, isSysAdmin } from '@/utils/account';

// 角色数据范围取值（规格 2.5）：'1' 全租户、'5' 仅本人、'2' 仅授权项目
const SCOPE_TEXT = { '1': '全租户', '5': '仅本人', '2': '仅授权项目' };

export default {
  name: 'SubUser',
  components: { Treeselect },
  data() {
    return {
      inviteOpen: false,
      inviteLoading: false,
      invite: null,
      loading: false,
      submitting: false,
      total: 0,
      userList: [],
      tenantOptions: [],
      deptOptions: [],
      postOptions: [],
      deptTouched: false,
      postTouched: false,
      roleList: [],
      title: '',
      open: false,
      form: {},
      projectOpen: false,
      projectLoading: false,
      projectUser: '',
      projectList: [],
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        userName: undefined,
        phonenumber: undefined,
        status: undefined,
        tenantId: undefined,
        deptId: undefined
      },
      rules: {
        tenantId: [{ required: true, message: '请选择所属租户', trigger: 'change' }],
        userName: [
          { required: true, message: '账号不能为空', trigger: 'blur' },
          { min: 2, max: 30, message: '账号长度必须介于 2 和 30 之间', trigger: 'blur' }
        ],
        nickName: [{ required: true, message: '昵称不能为空', trigger: 'blur' }],
        password: [
          { required: true, message: '密码不能为空', trigger: 'blur' },
          { min: 5, max: 20, message: '密码长度必须介于 5 和 20 之间', trigger: 'blur' }
        ],
        roleId: [{ required: true, message: '请选择角色', trigger: 'change' }],
        email: [{ type: 'email', message: '请输入正确的邮箱地址', trigger: ['blur', 'change'] }],
        phonenumber: [{ pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号', trigger: 'blur' }]
      }
    };
  },
  computed: {
    // 角色下拉：不列已停用的角色；编辑时该账号当前绑定的角色即使已停用也保留并标注“已停用”，避免回显成数字
    roleChoices() {
      const cur = this.form.roleId;
      const list = this.roleList.filter(r => r.status !== '1' || r.roleId === cur)
        .map(r => ({ roleId: r.roleId, label: r.status === '1' ? r.roleName + '（已停用）' : r.roleName }));
      if (cur !== undefined && cur !== null && !list.some(r => r.roleId === cur)) {
        list.push({ roleId: cur, label: this.form.roleName || ('#' + cur) });
      }
      return list;
    },
    admin() {
      return isAdmin();
    },
    sysAdmin() {
      return isSysAdmin();
    },
    isOwner() {
      return isTenantOwner();
    },
    // 项目为 history 路由模式，链接直接用 origin + 路径
    inviteUrl() {
      return this.invite ? window.location.origin + '/register?invite=' + this.invite.code : '';
    }
  },
  created() {
    if (this.admin) {
      listTenantOwners().then(res => { this.tenantOptions = res.rows || []; }).catch(() => {});
    } else {
      this.loadRoles();
    }
    if (!this.sysAdmin) this.loadDepts();
    this.getList();
  },
  methods: {
    // 部门树：show=treeselect 返回 [{id,label,children}]；兼容返回平铺 deptId/parentId 行的情况
    loadDepts() {
      deptTreeselect().then(res => {
        const d = res.data || [];
        this.deptOptions = d.length && d[0].deptId !== undefined ? this.handleTree(d, 'deptId') : d;
      }).catch(() => { this.deptOptions = []; });
    },
    deptNormalizer(node) {
      if (node.children && !node.children.length) delete node.children;
      return {
        id: node.id !== undefined ? node.id : node.deptId,
        label: node.label !== undefined ? node.label : node.deptName,
        children: node.children
      };
    },
    loadPosts(res) {
      this.postOptions = (res && res.posts) || [];
    },
    openInvite() {
      this.inviteOpen = true;
      this.invite = null;
      this.inviteLoading = true;
      getInvite().then(res => { this.invite = res.data || null; })
        .catch(() => {}).then(() => { this.inviteLoading = false; });
    },
    inviteCall(fn, okMsg) {
      this.inviteLoading = true;
      return fn().then(res => {
        this.invite = res.data || null;
        if (okMsg) this.$modal.msgSuccess(okMsg);
      }).catch(() => {}).then(() => { this.inviteLoading = false; });
    },
    createInviteLink() {
      this.inviteCall(createInvite, '已生成');
    },
    regenInvite() {
      this.$confirm('重新生成后，旧链接会立即失效，确定继续？', '提示', { type: 'warning' })
        .then(() => this.inviteCall(createInvite, '已重新生成')).catch(() => {});
    },
    revokeInviteLink() {
      this.$confirm('作废后该链接将无法再用于注册，确定继续？', '提示', { type: 'warning' })
        .then(() => this.inviteCall(revokeInvite, '已作废')).catch(() => {});
    },
    copyInvite() {
      const text = this.inviteUrl;
      const done = () => this.$modal.msgSuccess('已复制');
      const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { this.$modal.msgError('复制失败，请手动复制'); }
        document.body.removeChild(ta);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(fallback);
      } else fallback();
    },
    tenantLabel(t) {
      const name = t.nickName && t.nickName !== t.userName ? t.nickName + '（' + t.userName + '）' : t.userName;
      return t.isDefaultTenant === true ? name + ' · 默认项目管理员' : name;
    },
    tenantNameOf(id) {
      const t = this.tenantOptions.find(o => String(o.userId) === String(id));
      return t ? this.tenantLabel(t) : (id === undefined || id === null ? '-' : '#' + id);
    },
    roleDataScope(row) {
      return row.dataScope === undefined || row.dataScope === null ? '' : String(row.dataScope);
    },
    scopeText(row) {
      return SCOPE_TEXT[this.roleDataScope(row)] || '-';
    },
    getList() {
      this.loading = true;
      // 只看子账号：显式限定 accountType=2（管理员列表默认含全部类型）
      const params = { ...this.queryParams, accountType: '2', 'orderBy[desc]': 'createTime' };
      Object.keys(params).forEach(k => { if (params[k] === undefined || params[k] === null || params[k] === '') delete params[k]; });
      listUser(params).then(res => {
        this.userList = res.rows || [];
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
      this.handleQuery();
    },
    // 角色下拉：主账号直接取本租户角色；管理员需带 tenantId
    loadRoles(tenantId) {
      const q = this.admin ? { tenantId: tenantId || this.form.tenantId } : {};
      if (this.admin && !q.tenantId) { this.roleList = []; return Promise.resolve(); }
      if (this.admin) this.$set(this.form, 'roleId', undefined);
      return roleOptions(q).then(res => { this.roleList = res.data || []; }).catch(() => { this.roleList = []; });
    },
    reset() {
      this.form = {
        userId: undefined,
        tenantId: undefined,
        userName: undefined,
        nickName: undefined,
        phonenumber: undefined,
        email: undefined,
        password: undefined,
        roleId: undefined,
        status: '0',
        remark: undefined,
        expireTime: undefined,
        deptId: undefined,
        postIds: []
      };
      this.deptTouched = false;
      this.postTouched = false;
      this.resetForm('form');
    },
    handleAdd() {
      this.reset();
      this.title = '新增子账号';
      this.open = true;
      this.postOptions = [];
      if (!this.sysAdmin) getUser().then(res => this.loadPosts(res)).catch(() => {});
      if (!this.admin) this.loadRoles();
    },
    handleUpdate(row) {
      this.reset();
      getUser(row.userId).then(res => {
        const u = res.data || {};
        this.form = {
          userId: u.userId,
          tenantId: u.tenantId,
          userName: u.userName,
          nickName: u.nickName,
          phonenumber: u.phonenumber,
          email: u.email,
          roleId: u.roleId,
          roleName: row.roleName,
          status: u.status,
          remark: u.remark,
          expireTime: u.expireTime,
          deptId: u.deptId ? u.deptId : undefined,
          postIds: res.postIds || u.postIds || []
        };
        this.deptTouched = false;
        this.postTouched = false;
        if (!this.sysAdmin) this.loadPosts(res);
        this.title = '修改子账号';
        this.open = true;
        if (this.admin) {
          roleOptions({ tenantId: u.tenantId || row.tenantId }).then(r => { this.roleList = r.data || []; }).catch(() => {});
        }
      });
    },
    submitForm() {
      this.$refs.form.validate(valid => {
        if (!valid) return;
        const f = this.form;
        const body = {
          userName: f.userName,
          nickName: f.nickName,
          phonenumber: f.phonenumber,
          email: f.email,
          roleId: f.roleId,
          status: f.status,
          remark: f.remark
        };
        // 部门、岗位：新增时有选择才带；修改时动过才带，清空传 0 / []，没动过不带（表示不变）
        if (f.userId ? this.deptTouched : f.deptId) body.deptId = f.deptId || 0;
        if (f.userId ? this.postTouched : (f.postIds && f.postIds.length)) body.postIds = f.postIds || [];
        // 有效期：清空传 null（长期），仅管理员可编辑
        if (this.admin) body.expireTime = f.expireTime || null;
        this.submitting = true;
        let req;
        if (f.userId) {
          body.userId = f.userId;
          req = updateUser(body);
        } else {
          body.password = f.password;
          // 主账号不传 accountType 和 tenantId（后端自动设置）；管理员建子账号必须传 accountType='2' 和 tenantId
          if (this.admin) {
            body.accountType = '2';
            body.tenantId = f.tenantId;
          }
          req = addUser(body);
        }
        // 后端 msg（如用户名、手机号重复）由请求拦截器弹出
        req.then(() => {
          this.$modal.msgSuccess(f.userId ? '修改成功' : '新增成功');
          this.open = false;
          this.getList();
        }).catch(() => {}).finally(() => { this.submitting = false; });
      });
    },
    handleStatusChange(row) {
      const text = row.status === '0' ? '启用' : '停用';
      this.$modal.confirm('确认要' + text + '“' + row.userName + '”吗？').then(() => {
        this.$set(row, 'statusLoading', true);
        return changeUserStatus(row.userId, row.status);
      }).then(() => {
        this.$modal.msgSuccess(text + '成功');
      }).catch(() => {
        row.status = row.status === '0' ? '1' : '0';
      }).finally(() => {
        this.$set(row, 'statusLoading', false);
      });
    },
    handleResetPwd(row) {
      this.$prompt('请输入“' + row.userName + '”的新密码', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        closeOnClickModal: false,
        inputPattern: /^.{5,20}$/,
        inputErrorMessage: '密码长度必须介于 5 和 20 之间'
      }).then(({ value }) => {
        resetUserPwd(row.userId, value).then(() => { this.$modal.msgSuccess('密码重置成功'); });
      }).catch(() => {});
    },
    handleDelete(row) {
      this.$modal.confirm('确认删除子账号“' + row.userName + '”吗？').then(() => delUser(row.userId)).then(() => {
        this.getList();
        this.$modal.msgSuccess('删除成功');
      }).catch(() => {});
    },
    showProjects(row) {
      this.projectUser = row.userName;
      this.projectList = [];
      this.projectOpen = true;
      this.projectLoading = true;
      listUserProjects(row.userId).then(res => {
        this.projectList = res.data || [];
      }).catch(() => {}).finally(() => { this.projectLoading = false; });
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
.muted {
  color: var(--ui-text-tertiary, #909399);
}
.form-tip {
  font-size: 12px;
  line-height: 1.5;
  margin-top: 4px;
  color: var(--ui-text-tertiary, #909399);
}
</style>

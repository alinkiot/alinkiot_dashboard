<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
      <el-form-item v-for="item in column" v-if="item.isSearch" :key="item.key" :label="item.label" :prop="item.key">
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
            v-hasPermi="['system:group:add']"
        >新增</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button
            type="danger"
            icon="el-icon-delete"
            size="mini"
            :disabled="multiple"
            @click="handleDelete"
            v-hasPermi="['system:group:remove']"
        >删除</el-button>
      </el-col>
      <right-toolbar :table="table" :showSearch.sync="showSearch" @queryTable="getList" @download="handleExport"></right-toolbar>
    </el-row>

    <el-table v-loading="loading" :data="tableList" @selection-change="handleSelectionChange">
      <el-table-column type="selection" width="55" align="center" fixed="left" />
      <el-table-column v-for="item in column" :key="item.key" align="center" :label="item.label" :prop="item.key" :width="item.width" :min-width="item.minWidth" show-overflow-tooltip />
      <el-table-column label="成员数" align="center" min-width="90">
        <template slot-scope="scope">
          <el-tag size="small" type="info">{{ getMemberCount(scope.row) }} 人</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="启用状态" align="center" prop="status" min-width="100">
        <template slot-scope="scope">
          <dict-tag :options="dict.type.sys_normal_disable" :value="scope.row.status"/>
        </template>
      </el-table-column>
      <el-table-column label="创建时间" align="center" prop="createTime" min-width="170">
        <template slot-scope="scope">
          <span>{{ parseTime(scope.row.createTime) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" width="140" fixed="right" class-name="small-padding fixed-width table-op-col">
        <template slot-scope="scope">
          <el-button size="mini" type="text" icon="el-icon-edit" @click="handleUpdate(scope.row)">编辑</el-button>
          <el-button size="mini" type="text" icon="el-icon-delete" @click="handleDelete(scope.row)" v-hasPermi="['system:group:remove']">删除</el-button>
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

    <!-- 新增/编辑对话框（带 Tab） -->
    <el-dialog :title="title" :visible.sync="openDialog" width="560px" @close="cancel">
      <el-tabs v-model="activeTab">
        <!-- 基本信息 -->
        <el-tab-pane label="基本信息" name="info">
          <el-form ref="createForm" :model="form" :rules="rules" label-width="80px" style="margin-top:12px" :disabled="!canSaveGroup">
            <el-form-item label="群组名称" prop="name">
              <el-input v-model="form.name" placeholder="请输入群组名称" />
            </el-form-item>
            <el-form-item label="启用状态" prop="status">
              <el-radio-group v-model="form.status">
                <el-radio
                    v-for="dict in dict.type.sys_normal_disable"
                    :key="dict.value"
                    :label="dict.value"
                >{{dict.label}}</el-radio>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="备注" prop="remark">
              <el-input v-model="form.remark" type="textarea" placeholder="备注" />
            </el-form-item>
          </el-form>
        </el-tab-pane>

        <!-- 成员管理（编辑时才显示） -->
        <el-tab-pane label="成员管理" name="members" :disabled="!form.id">
          <div style="margin-top:12px">
            <el-button v-if="canSaveGroup" type="primary" size="small" icon="el-icon-plus" @click="openMemberDialog">添加成员</el-button>
            <el-divider v-if="users.length > 0" content-position="left">已添加成员（{{ users.length }} 人）</el-divider>
            <el-empty v-if="users.length === 0" description="暂无成员，点击上方添加" :image-size="80" style="margin-top:12px" />
            <div v-else class="member-list">
              <div v-for="user in users" :key="user.userId" class="member-item">
                <i class="el-icon-user-solid member-avatar"></i>
                <span class="member-name">{{ memberName(user) }}</span>
                <el-button v-if="canSaveGroup" type="text" size="mini" icon="el-icon-close" class="member-remove" @click="removeUser(user)">移除</el-button>
              </div>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>

      <div slot="footer" class="dialog-footer">
        <el-button v-if="canSaveGroup" type="primary" @click="submitForm">确 定</el-button>
        <el-button @click="cancel">取 消</el-button>
      </div>
    </el-dialog>

    <!-- 成员选择弹窗 -->
    <el-dialog title="选择成员" :visible.sync="openMemberSelector" width="600px" append-to-body>
      <el-input v-model="memberKeyword" size="small" clearable placeholder="按用户名称或昵称搜索" style="width:260px;margin-bottom:10px" />
      <el-table v-loading="memberLoading" :data="filteredMembers" size="small" max-height="360" stripe
                @selection-change="sel => memberSelection = sel">
        <el-table-column type="selection" width="48" align="center" />
        <el-table-column label="用户名称" prop="userName" show-overflow-tooltip />
        <el-table-column label="昵称" prop="nickName" show-overflow-tooltip />
        <el-table-column label="账号类型" width="100">
          <template slot-scope="scope">{{ typeText(scope.row.accountType) }}</template>
        </el-table-column>
      </el-table>
      <div class="member-tip">只能选择本租户的账号。</div>
      <div slot="footer">
        <el-button type="primary" size="small" :disabled="!memberSelection.length" @click="selectDone(memberSelection)">确定({{ memberSelection.length }})</el-button>
        <el-button size="small" @click="openMemberSelector = false">取消</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import { listUser } from "@/api/system/user";
import { isAdmin } from "@/utils/account";
import { checkPermi } from "@/utils/permission";
import { queryObject, getObject, delObject, createObject, updateObject } from "@/api/iot/table";

export default {
  name: "Group",
  dicts: ['sys_normal_disable'],
  data() {
    return {
      table: 'group',
      desc: '群组',
      loading: true,
      currentRow: undefined,
      users: [],
      ids: [],
      single: true,
      multiple: true,
      showSearch: true,
      total: 0,
      tableList: [],
      title: "",
      openDialog: false,
      openMemberSelector: false,
      activeTab: 'info',
      column: [],
      // 成员候选：本租户账号 + 管理员
      memberLoading: false,
      memberKeyword: '',
      memberCandidates: [],
      memberSelection: [],
      queryParams: {
        pageNum: 1,
        pageSize: 10
      },
      form: {},
      rules: {
        name: [{ required: true, message: "群组名称不能为空", trigger: "blur" }]
      }
    };
  },
  created() {
    this.column = [
      { label: 'ID', key: 'id', width: 80 },
      { label: '群组名称', key: 'name', isSearch: true, minWidth: 180 },
      { label: '备注', key: 'remark', minWidth: 240 }
    ];
    this.getList();
  },
  computed: {
    // 新增需要 system:group:add，修改需要 system:group:edit；没有时表单只读，不能增删成员、不显示确定
    canSaveGroup() {
      return checkPermi([this.form && this.form.id ? 'system:group:edit' : 'system:group:add']);
    },
    filteredMembers() {
      const k = (this.memberKeyword || '').trim().toLowerCase();
      if (!k) return this.memberCandidates;
      return this.memberCandidates.filter(u => String(u.userName || '').toLowerCase().includes(k) || String(u.nickName || '').toLowerCase().includes(k));
    }
  },
  methods: {
    // 群组 users：库里是 JSON 数组字符串 [{userId,userName}]，也可能已是数组，历史数据可能只是 id（"183" 或 "1,2"）。
    // 统一解析成 [{userId,userName}]，解析失败返回空数组，不报错
    parseUsers(raw) {
      if (raw === undefined || raw === null || raw === '') return [];
      let v = raw;
      if (typeof v === 'string') {
        try { v = JSON.parse(v); } catch (e) { v = v.split(','); }
      }
      if (!Array.isArray(v)) v = [v];
      const out = [];
      v.forEach(item => {
        if (item === null || item === undefined || item === '') return;
        if (typeof item === 'object') {
          if (item.userId === undefined || item.userId === null) return;
          out.push({ userId: item.userId, userName: item.userName || '' });
        } else {
          const n = Number(String(item).trim());
          if (!isNaN(n) && String(item).trim() !== '') out.push({ userId: n, userName: '' });
        }
      });
      return out;
    },
    getMemberCount(row) {
      return this.parseUsers(row.users).length;
    },
    candidateOf(user) {
      return this.memberCandidates.find(u => String(u.userId) === String(user.userId));
    },
    // 成员账号名：保存的 userName，缺失时用候选账号补
    accountOf(user) {
      if (user.userName) return user.userName;
      const c = this.candidateOf(user);
      return c ? c.userName : '';
    },
    // 显示名：账号，候选里有昵称且不同时追加“（昵称）”；都没有显示 #id
    memberName(user) {
      const account = this.accountOf(user);
      const c = this.candidateOf(user);
      if (!account) return '#' + user.userId;
      return c && c.nickName && c.nickName !== account ? account + '（' + c.nickName + '）' : account;
    },
    getList() {
      this.loading = true;
      queryObject(this.table, this.queryParams).then(response => {
        this.tableList = response.rows;
        this.total = response.total;
        this.loading = false;
      }).catch(() => {
        this.loading = false;
      });
    },
    cancel() {
      this.openDialog = false;
      this.activeTab = 'info';
      this.users = [];
      this.form = {};
      this.$nextTick(() => {
        this.$refs.createForm && this.$refs.createForm.clearValidate();
      });
    },
    handleQuery() {
      this.column.filter(item => {
        if (item.isSearch) {
          this.queryParams[item.key] = (item.value && item.value !== '') ? item.value : undefined;
        }
      });
      this.queryParams.pageNum = 1;
      this.getList();
    },
    resetQuery() {
      this.resetForm("queryForm");
      this.handleQuery();
    },
    handleSelectionChange(selection) {
      this.ids = selection.map(item => item.id);
      this.single = selection.length !== 1;
      this.multiple = !selection.length;
    },
    handleAdd() {
      this.form = {};
      this.users = [];
      this.activeTab = 'info';
      this.openDialog = true;
      this.title = "新增" + this.desc;
    },
    handleUpdate(row) {
      this.form = {};
      this.users = [];
      this.activeTab = 'info';
      getObject(this.table, row.id).then(response => {
        this.form = response.data;
        this.users = this.parseUsers(response.data.users);
        this.openDialog = true;
        // 候选账号用来给只有 id 的历史成员补名字
        this.loadMemberCandidates();
        this.title = "编辑" + this.desc;
      });
    },
    typeText(t) {
      return { '0': '管理员', '1': '租户主账号', '2': '子账号' }[String(t)] || '-';
    },
    // 打开成员选择：候选 = 租户主账号本人 + 本租户子账号（不放管理员）。
    // 租户主账号调 /system/user/list 只返回子账号，所以自己从 store 补上；管理员视角按群组 owner（租户主账号 id）传 tenantId 查子账号，并查出该租户主账号本人
    openMemberDialog() {
      this.openMemberSelector = true;
      this.memberKeyword = '';
      this.memberSelection = [];
      this.loadMemberCandidates();
    },
    loadMemberCandidates() {
      this.memberLoading = true;
      const admin = isAdmin();
      const params = { pageNum: 1, pageSize: 1000 };
      if (admin && this.form.owner) params.tenantId = this.form.owner;
      const ownerReq = admin && this.form.owner
        ? listUser({ pageNum: 1, pageSize: 10, accountType: '1', tenantId: this.form.owner }).then(r => r.rows || []).catch(() => [])
        : Promise.resolve([]);
      return Promise.all([listUser(params), ownerReq]).then(([res, owners]) => {
        const list = (res.rows || []).filter(u => u.status !== '1');
        const store = this.$store.state.user;
        const self = !admin && store.id !== undefined ? [{ userId: store.id, userName: store.name, nickName: '', accountType: store.accountType || '1' }] : [];
        const map = new Map();
        owners.concat(self, list).forEach(u => { if (!map.has(u.userId)) map.set(u.userId, u); });
        this.memberCandidates = Array.from(map.values());
      }).catch(() => {
        this.memberCandidates = [];
      }).finally(() => { this.memberLoading = false; });
    },
    selectDone(users) {
      const selected = Array.isArray(users) ? users : (users ? [users] : []);
      selected.forEach(user => {
        if (user && !this.users.some(item => item.userId === user.userId)) {
          this.users.push({ userId: user.userId, userName: user.userName });
        }
      });
      this.openMemberSelector = false;
    },
    removeUser(user) {
      this.users = this.users.filter(item => item.userId !== user.userId);
    },
    submitForm() {
      this.$refs.createForm.validate(valid => {
        if (!valid) {
          this.activeTab = 'info';
          return;
        }
        // 按库里的格式写回：[{userId,userName}]，userName 缺失时用候选账号补上
        const data = { ...this.form, users: JSON.stringify(this.users.map(u => ({ userId: u.userId, userName: this.accountOf(u) }))) };
        if (data.id) {
          updateObject(this.table, data).then(() => {
            this.$modal.msgSuccess("修改成功");
            this.openDialog = false;
            this.cancel();
            this.getList();
          });
        } else {
          createObject(this.table, data).then(() => {
            this.$modal.msgSuccess("新增成功");
            this.openDialog = false;
            this.cancel();
            this.getList();
          });
        }
      });
    },
    handleDelete(row) {
      const ids = row.id || this.ids;
      const name = row.name || '所选群组';
      const table = this.table;
      this.$modal.confirm('是否确认删除群组"' + name + '"？').then(function() {
        return delObject(table, ids);
      }).then(() => {
        this.getList();
        this.$modal.msgSuccess("删除成功");
      }).catch(() => {});
    },
    handleExport() {
      this.download('system/export/' + this.table, { ...this.queryParams }, this.desc + `_${new Date().getTime()}.xlsx`);
    }
  }
};
</script>

<style lang="scss" scoped>
.member-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 220px;
  overflow-y: auto;
}
.member-item {
  display: flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: 6px;
  background: var(--el-fill-color, #f5f7fa);
  &:hover { background: #edf2ff; }
}
.member-avatar {
  font-size: 16px;
  color: #86868b;
  margin-right: 8px;
}
.member-name {
  flex: 1;
  font-size: 13px;
}
.member-remove {
  color: #ff3b30 !important;
  padding: 0 !important;
}
.member-tip {
  margin-top: 8px;
  font-size: 12px;
  color: var(--ui-text-tertiary, #909399);
}
</style>

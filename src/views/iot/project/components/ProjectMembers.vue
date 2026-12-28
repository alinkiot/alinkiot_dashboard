<template>
  <div class="project-members">
    <div v-if="canEdit" class="member-add">
      <el-select v-model="addUserId" placeholder="选择子账号" filterable clearable size="small" class="member-select">
        <el-option v-for="u in candidates" :key="u.userId" :label="userLabel(u)" :value="u.userId" />
      </el-select>
      <el-select v-model="addAccess" size="small" class="member-access">
        <el-option label="只读" value="r" />
        <el-option label="可写" value="w" />
      </el-select>
      <el-button type="primary" size="small" icon="el-icon-plus" :disabled="!addUserId" :loading="saving" @click="handleAdd">添加成员</el-button>
    </div>
    <div class="member-scroll">
      <el-table v-loading="loading" :data="members" size="small" style="min-width: 760px" empty-text="暂无授权成员">
        <el-table-column label="账号" min-width="170" show-overflow-tooltip>
          <template slot-scope="scope">
            <span>{{ scope.row.userName }}</span>
            <el-tag v-if="inactiveText(scope.row)" size="mini" type="info" effect="plain" class="inactive-tag">{{ inactiveText(scope.row) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="昵称" prop="nickName" min-width="110" show-overflow-tooltip />
        <el-table-column label="角色" prop="roleName" min-width="100" show-overflow-tooltip />
        <el-table-column label="数据范围" min-width="110">
          <template slot-scope="scope">{{ SCOPE_TEXT[scope.row.dataScope] || '-' }}</template>
        </el-table-column>
        <el-table-column label="权限" min-width="130">
          <template slot-scope="scope">
            <el-select v-if="canEdit" :value="scope.row.access" size="mini" style="width:100%" :disabled="saving" @change="v => changeAccess(scope.row, v)">
              <el-option label="只读" value="r" />
              <el-option label="可写" value="w" />
            </el-select>
            <span v-else>{{ scope.row.access === 'w' ? '可写' : '只读' }}</span>
          </template>
        </el-table-column>
        <el-table-column v-if="canEdit" label="操作" width="90">
          <template slot-scope="scope">
            <el-button type="text" size="mini" icon="el-icon-delete" :disabled="saving" @click="handleRemove(scope.row)">移除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </div>
    <div class="member-tip">只读成员只能查看项目及其设备；可写成员可修改。需先给子账号分配“仅授权项目”范围的角色，授权才有意义。</div>
  </div>
</template>

<script>
import { listProjectMembers, saveProjectMembers, listSubAccounts } from '@/api/iot/project';
import { checkPermi } from '@/utils/permission';

const SCOPE_TEXT = { '1': '全租户', '5': '仅本人', '2': '仅授权项目' };

export default {
  name: 'ProjectMembers',
  props: {
    projectId: { type: [Number, String], required: true },
    // 项目所属租户（项目 owner）：管理员查候选子账号时作为 tenantId
    tenantId: { type: [Number, String], default: undefined },
    admin: { type: Boolean, default: false }
  },
  data() {
    return {
      loading: false,
      saving: false,
      members: [],
      subAccounts: [],
      addUserId: undefined,
      addAccess: 'r',
      version: undefined,
      SCOPE_TEXT
    };
  },
  computed: {
    canEdit() {
      return checkPermi(['system:project:edit']);
    },
    candidates() {
      const used = new Set(this.members.map(m => String(m.userId)));
      return this.subAccounts.filter(u => !used.has(String(u.userId)) && this.isCandidate(u));
    }
  },
  watch: {
    projectId() { this.load(); }
  },
  created() {
    this.load();
    this.loadSubAccounts();
  },
  methods: {
    userLabel(u) {
      return u.nickName && u.nickName !== u.userName ? u.nickName + '（' + u.userName + '）' : u.userName;
    },
    isExpired(u) {
      if (!u.expireTime) return false;
      const t = new Date(String(u.expireTime).replace(/-/g, '/')).getTime();
      return !isNaN(t) && t <= Date.now();
    },
    // 已停用或已过期的成员照常显示，标注为不生效
    inactiveText(row) {
      if (row.status === '1') return '已停用';
      if (this.isExpired(row)) return '已过期，不生效';
      return '';
    },
    applyList(res) {
      this.members = res.data || [];
      if (res.version !== undefined && res.version !== null) this.version = String(res.version);
    },
    load() {
      this.loading = true;
      // 重新拉取前清掉旧 version，避免用别的项目或过期的 version 提交
      this.version = undefined;
      return listProjectMembers(this.projectId).then(res => {
        this.applyList(res);
      }).catch(() => { this.members = []; }).finally(() => { this.loading = false; });
    },
    loadSubAccounts() {
      const q = this.admin && this.tenantId ? { tenantId: this.tenantId } : {};
      listSubAccounts(q).then(res => { this.subAccounts = res.rows || []; }).catch(() => {});
    },
    // 候选：status 为 0 且未过期，并排除已在成员里的
    isCandidate(u) {
      return u.status === '0' && !this.isExpired(u);
    },
    // 接口是整体覆盖：每次提交完整成员列表和最近一次 GET 的 version。
    // 成功返回新成员列表（可能带新 version），没有 version 就再 GET 一次；失败也重新拉取以回到服务端状态
    save(list, okMsg) {
      // PUT 必须带最近一次 GET 的 version；没拿到（列表没加载成功）就先刷新，不提交
      if (this.version === undefined || this.version === null) {
        this.$message.warning('成员列表还没有加载完成，请稍后再试');
        return this.load();
      }
      this.saving = true;
      const body = list.map(m => ({ userId: m.userId, access: m.access }));
      return saveProjectMembers(this.projectId, body, this.version).then(res => {
        this.$modal.msgSuccess(okMsg);
        if (res && Array.isArray(res.data) && res.version !== undefined && res.version !== null) {
          this.applyList(res);
          return null;
        }
        return this.load();
      }).catch(e => {
        // rawError：409 提示固定文案，其余失败显示后端 msg（如具体哪个账号不合法）；网络错误已由拦截器提示
        if (e && !e.isAxiosError) {
          this.$message.error(e.code === 409 ? '成员已被修改，请刷新后再试' : (e.message || '保存失败'));
        }
        return this.load();
      }).finally(() => {
        this.saving = false;
      });
    },
    handleAdd() {
      if (!this.addUserId) return;
      const list = this.members.concat([{ userId: this.addUserId, access: this.addAccess }]);
      this.save(list, '添加成功').then(() => { this.addUserId = undefined; });
    },
    changeAccess(row, access) {
      const list = this.members.map(m => m.userId === row.userId ? { userId: m.userId, access } : m);
      this.save(list, '修改成功');
    },
    handleRemove(row) {
      this.$modal.confirm('确认移除成员“' + row.userName + '”的项目授权吗？').then(() => {
        return this.save(this.members.filter(m => m.userId !== row.userId), '已移除');
      }).catch(() => {});
    }
  }
};
</script>

<style scoped>
.member-add {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.member-select { width: 220px; }
.member-access { width: 100px; }
.member-scroll {
  width: 100%;
  overflow-x: auto;
}
.inactive-tag {
  margin-left: 6px;
}
.member-tip {
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--ui-text-tertiary, #909399);
}
</style>

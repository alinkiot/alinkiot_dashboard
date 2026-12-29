<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
      <InputTableSelect style="display: inline-block;" showColumn="title" label="项目" table="project"
                        @selectDone="selectQueryProject"/>
      <el-form-item label="菜单名称" prop="menuName">
        <el-input v-model="queryParams.menuName" placeholder="请输入菜单名称" clearable
                  @keyup.enter.native="handleQuery"/>
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="queryParams.status" placeholder="菜单状态" clearable>
          <el-option v-for="dict in dict.type.sys_normal_disable" :key="dict.value" :label="dict.label"
                     :value="dict.value"/>
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
        <el-button icon="el-icon-refresh" size="mini" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button type="primary" icon="el-icon-plus" size="mini" @click="handleAdd()"
                   v-hasPermi="['system:project_menu:add']">新增</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button type="info" icon="el-icon-sort" size="mini" @click="toggleExpandAll">展开/折叠</el-button>
      </el-col>
      <right-toolbar :showSearch.sync="showSearch" @queryTable="getList"></right-toolbar>
    </el-row>

    <el-alert type="info" show-icon :closable="false" style="margin-bottom: 12px;"
              title="项目菜单只在进入对应项目后才会显示在侧边栏中。" />

    <el-table v-if="refreshTable" v-loading="loading" :data="treeList" row-key="id"
              :default-expand-all="isExpandAll" :tree-props="{children: 'children', hasChildren: 'hasChildren'}"
              v-hasPermi="['system:project_menu:list']">
      <el-table-column prop="menuName" label="菜单名称" :show-overflow-tooltip="true" width="200">
        <template slot-scope="scope">
          <svg-icon :icon-class="scope.row.icon" /> {{ scope.row.menuName }}
        </template>
      </el-table-column>
      <el-table-column prop="project" label="项目" align="center" :show-overflow-tooltip="true"/>
      <el-table-column prop="orderNum" label="排序" width="60" align="center"/>
      <el-table-column prop="path" label="路由地址" align="center"/>
      <el-table-column prop="component" label="组件路径" :show-overflow-tooltip="true"/>
      <el-table-column prop="status" label="状态" width="80">
        <template slot-scope="scope">
          <dict-tag :options="dict.type.sys_normal_disable" :value="scope.row.status"/>
        </template>
      </el-table-column>
      <el-table-column prop="createTime" label="创建时间" align="center" width="160"/>
      <el-table-column label="操作" align="center" class-name="small-padding fixed-width">
        <template slot-scope="scope">
          <el-button size="mini" type="text" icon="el-icon-edit" @click="handleUpdate(scope.row)"
                     v-hasPermi="['system:project_menu:edit']">修改</el-button>
          <el-button size="mini" type="text" icon="el-icon-plus" @click="handleAdd(scope.row)"
                     v-hasPermi="['system:project_menu:add']">新增</el-button>
          <el-button size="mini" type="text" icon="el-icon-delete" @click="handleDelete(scope.row)"
                     v-hasPermi="['system:project_menu:remove']">删除</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-alert v-if="total > list.length" type="warning" show-icon :closable="false"
              :title="'菜单共 ' + total + ' 条，仅显示前 ' + list.length + ' 条，请选择项目或输入菜单名称缩小范围'"/>

    <el-dialog :title="title" :visible.sync="open" width="680px" :lock-scroll="false">
      <el-form :inline="true" style="margin-left: 45px;">
        <el-form-item label="项目" v-if="menu || lockProject">
          <el-tag>{{ menu ? menu.project : lockProject }}</el-tag>
        </el-form-item>
        <InputTableSelect style="display: inline-block;" v-else showColumn="title" label="项目" table="project"
                          @selectDone="selectFormProject"/>
      </el-form>
      <MenuForm :menu="menu" :parentId="menuParentId" :parentOptions="parentOptions" :hidePerms="true" v-loading="routerLoading" @submit="submit" />
    </el-dialog>
  </div>
</template>

<script>
import { listProjectMenu, addProjectMenu, updateProjectMenu, delProjectMenu } from "@/api/system/projectMenu";
import { getRouters } from "@/api/menu";
import MenuForm from "@/views/system/menu/components/menuForm.vue";
import InputTableSelect from "@/components/InputTableSelect/index.vue";

export default {
  name: "ProjectMenu",
  dicts: ['sys_normal_disable'],
  components: { MenuForm, InputTableSelect },
  data() {
    return {
      loading: false,
      showSearch: true,
      list: [],
      total: 0,
      title: "",
      open: false,
      isExpandAll: false,
      refreshTable: true,
      queryParams: {
        pageNum: 1,
        pageSize: 500,
        project: undefined,
        menuName: undefined,
        status: undefined
      },
      menuParentId: 0,
      menu: undefined,
      formProject: undefined,
      routers: [],
      projectMenuIds: [],
      routerLoading: false,
      lockProject: undefined
    };
  },
  computed: {
    // 同一页内 parentId 为 p<id> 的行挂到对应行下，其余作为根节点
    treeList() {
      const map = {};
      this.list.forEach(r => { map['p' + r.id] = { ...r, children: [] }; });
      const roots = [];
      this.list.forEach(r => {
        const node = map['p' + r.id];
        const parent = map[String(r.parentId)];
        if (parent) parent.children.push(node); else roots.push(node);
      });
      return roots;
    },
    // 上级菜单：主类目 > getRouters 路由树中的目录（系统菜单 menuId 为数字，项目菜单为 p<id>，仅限所选项目）
    parentOptions() {
      const selfId = this.menu ? 'p' + this.menu.id : undefined;
      const allowed = new Set(this.projectMenuIds.map(id => 'p' + id));
      const isDir = n => n.component === 'Layout' || n.component === 'ParentView';
      const build = nodes => {
        const res = [];
        (nodes || []).forEach(n => {
          const id = n.menuId;
          const sub = build(n.children);
          if (id === undefined || id === null) {
            // 没有 menuId 的包装节点不可选，子节点上提
            res.push(...sub);
            return;
          }
          if (String(id).startsWith('p') && !allowed.has(String(id))) return;
          if (selfId !== undefined && String(id) === selfId) return;
          if (!isDir(n)) return;
          res.push({
            menuId: id,
            menuName: (n.meta && n.meta.title) || n.name || String(id),
            children: sub
          });
        });
        return res;
      };
      return [{ menuId: 0, menuName: '主类目', children: build(this.routers) }];
    }
  },
  created() {
    this.getList();
  },
  methods: {
    selectQueryProject(project) {
      this.queryParams.project = project ? project.name : undefined;
    },
    selectFormProject(project) {
      this.formProject = project;
      this.loadParentOptions(project ? project.name : undefined);
    },
    // 按项目加载父级候选：路由树 + 该项目的项目菜单 id
    loadParentOptions(project) {
      this.routers = [];
      this.projectMenuIds = [];
      if (!project) return;
      this.routerLoading = true;
      Promise.all([
        getRouters(project),
        listProjectMenu({ project: project, pageNum: 1, pageSize: 500 })
      ]).then(([r, l]) => {
        this.routers = r.data || [];
        this.projectMenuIds = (l.rows || []).map(i => i.id);
      }).catch(() => {}).finally(() => { this.routerLoading = false; });
    },
    getList() {
      this.loading = true;
      listProjectMenu(this.queryParams).then(response => {
        this.list = response.rows || [];
        this.total = response.total || 0;
        this.loading = false;
      }).catch(() => {
        this.loading = false;
      });
    },
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    resetQuery() {
      this.resetForm("queryForm");
      this.handleQuery();
    },
    handleAdd(row) {
      this.menu = undefined;
      this.formProject = row ? { name: row.project } : undefined;
      this.lockProject = row ? row.project : undefined;
      this.menuParentId = row && row.id ? 'p' + row.id : 0;
      this.loadParentOptions(row ? row.project : undefined);
      this.title = "添加项目菜单";
      this.open = true;
    },
    handleUpdate(row) {
      this.title = "修改项目菜单";
      this.menu = row;
      this.loadParentOptions(row.project);
      this.open = true;
    },
    submit(form) {
      // menuForm 提交的 query 已是对象，直接提交，不做 JSON.stringify
      if (this.menu) {
        const data = { ...form, id: this.menu.id };
        delete data.menuId;
        delete data.perms;
        updateProjectMenu(data).then(() => {
          this.open = false;
          this.$modal.msgSuccess("修改成功");
          this.getList();
        });
      } else {
        if (!this.formProject) {
          this.$modal.msgError("选择项目");
          return;
        }
        const data = { ...form, project: this.formProject.name };
        delete data.menuId;
        delete data.id;
        delete data.perms;
        addProjectMenu(data).then(() => {
          this.open = false;
          this.$modal.msgSuccess("新增成功");
          this.getList();
        });
      }
    },
    toggleExpandAll() {
      this.refreshTable = false;
      this.isExpandAll = !this.isExpandAll;
      this.$nextTick(() => { this.refreshTable = true; });
    },
    handleDelete(row) {
      this.$modal.confirm('是否确认删除名称为"' + row.menuName + '"的数据项？').then(() => {
        return delProjectMenu(row.id);
      }).then(() => {
        this.getList();
        this.$modal.msgSuccess("删除成功");
      }).catch(() => {});
    }
  }
};
</script>

<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
      <el-form-item label="所属项目">
        <el-select v-model="projectId" placeholder="全部项目" clearable filterable
                   :disabled="isRead('project')" @change="selectProjectChange">
          <el-option v-for="item in projectOptions" :key="item.id" :label="item.title" :value="item.id"/>
        </el-select>
      </el-form-item>
      <InputTableSelect showColumn="name" label="所属产品"
                        :queryId="product.id"  table="product"
                        @selectDone="selectProductDone"/>
      <el-form-item>
        <el-input placeholder="请输入" v-model="queryParams.device" clearable class="device-search-input">
          <el-select v-model="select" slot="prepend" class="device-search-prepend">
            <el-option label="设备地址" value="addr"></el-option>
            <el-option label="设备名称" value="name"></el-option>
          </el-select>
        </el-input>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
        <el-button icon="el-icon-refresh" size="mini" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <div v-if="authFilter.id" class="auth-filter-hint">
      <el-tag closable size="small" @close="clearAuthFilter">按设备授权「{{ authFilter.label || ('#' + authFilter.id) }}」过滤</el-tag>
    </div>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button
            type="primary"
            icon="el-icon-plus"
            size="mini"
            @click="handleAdd"
            v-hasPermi="['system:device:add']"
        >新增</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button
            type="danger"
            icon="el-icon-delete"
            size="mini"
            :disabled="selectionMode && multiple"
            @click="handleDeleteClick"
            v-hasPermi="['system:device:remove']"
        >{{ selectionMode ? '删除' + (ids.length > 0 ? '(' + ids.length + ')' : '') : '删除' }}</el-button>
      </el-col>
      <el-col :span="1.5" v-if="selectionMode">
        <el-button
            size="mini"
            @click="cancelSelection"
        >取消</el-button>
      </el-col>
      <right-toolbar
        :component="componentPath"
        :menuQuery="menuQuery"
        :table="table"
        :showSearch.sync="showSearch"
        :showType.sync="showType"
        @queryTable="getList"
        :showImport="true"
        :showDownload="true"
        @download="handleExport"/>
    </el-row>
    <DeviceTable
      :queryParams="deviceQuery"
      :buttons="buttons"
      :showType="showType"
      :selectionMode="selectionMode"
      @handleEvent="handleEvent"
      @handleSelectionChange="handleSelectionChange"
    />
    <el-drawer
      title="创建设备"
      :visible.sync="open"
      direction="rtl" size="40%">
      <DeviceForm @onCreate="onCreate" style="padding: 10px;"/>
    </el-drawer>
  </div>
</template>

<script>
import {  delObject, createObject, updateObject, queryObject } from "@/api/iot/table";
import InputTableSelect from "@/components/InputTableSelect";
import DeviceForm from "./components/deviceForm.vue";
import DeviceTable from "./components/deviceTable.vue"

export default {
  name: "Device",
  dicts: ['sys_normal_disable', 'iot_node_type'],
  components: {
    InputTableSelect,
    DeviceTable,
    DeviceForm
  },
  data() {
    return {
      table: 'device',
      desc: '设备',
      // 选中数组
      ids: [],
      nodeType: [],
      // 非单个禁用
      single: true,
      // 非多个禁用
      multiple: true,
      project: {},
      // 所属项目下拉框
      projectId: undefined,
      projectOptions: [],
      product:{},
      tableList: [],
      // 显示搜索条件
      showSearch: true,
      showType: 'card',
      selectionMode: false,
      // 弹出层标题
      title: "",
      // 是否显示弹出层
      open: false,
      // 查询参数
      select: 'name',
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        status:""
      },
      // 表单参数
      form: {},
      // 首次查询前保持 undefined，DeviceTable 不会用空条件（无排序）先查一次
      deviceQuery: undefined,
      menuQuery: {},
      componentPath:'iot/device/index',
      buttons: [
        {
          text: '详情',
          event: 'goEdit',
          icon: 'el-icon-info',
          permission: "['system:device:edit']"
        }
      ],

      // 从设备授权页「查看设备」带来的过滤条件（sys_device.auth_id → authId）
      authFilter: {},
      fixParams: [] // 初始参数

    };
  },
  async created() {
    // 记下本实例对应的路由路径，见 watch 中 $route.query.product 的说明
    this.ownPath = this.$route.path;
    const projectId = this.$route.query.project;
    const productId = this.$route.query.product;
    const status = this.$route.query.status;
    const nodeType = this.$route.query.nodeType;
    if(projectId){
      this.project = { id: projectId };
      this.fixParams.push({key:'project', 'value': projectId});
    }
    if(productId){
      this.product = { id: productId };
    }
    this.applyAuthQuery();
    if(status){
      this.queryParams.status = status;
      this.fixParams.push({key:'status', 'value': status});
    }
    if(nodeType){
      this.nodeType = nodeType.split(',');
      this.fixParams.push({key:'nodeType', 'value': this.nodeType});
    }
    // 从项目进入且没有显式指定项目时，默认只看当前项目的设备
    if(!projectId){
      const current = await this.$store.dispatch('settings/ResolveProject');
      if(current){
        this.project = current;
        this.fixParams.push({key:'project', 'value': current.id});
      }
    }
    this.projectId = this.project.id;
    this.loadProjectOptions();
    this.getList();
  },
  watch: {
    '$route.query.authId'() {
      if (this.$route.path !== this.ownPath) return;
      this.applyAuthQuery();
      this.queryParams.pageNum = 1;
      this.getList();
    },
    // 设备列表标签页被缓存复用，从产品详情带不同产品跳转过来时需重新过滤。
    // 只处理指向本实例自己路由的跳转：快捷菜单（如 /p-xxx/device/xxx?product=85）
    // 也渲染这个组件、meta.component 相同，但它是另一个缓存实例。
    // 如果只比 meta.component，缓存里的设备列表会被快捷菜单的 product 参数改掉，
    // 回到设备列表时就变成已选了那个产品。
    '$route.query.product'(id) {
      if (!id || this.$route.path !== this.ownPath) return;
      this.product = { id };
      this.queryParams.pageNum = 1;
      this.getList();
    }
  },
  methods: {
    applyAuthQuery() {
      const q = this.$route.query;
      this.authFilter = q.authId ? { id: q.authId, label: q.authLabel || '' } : {};
    },
    clearAuthFilter() {
      this.authFilter = {};
      const query = { ...this.$route.query };
      delete query.authId; delete query.authLabel; delete query.productId;
      this.$router.replace({ path: this.$route.path, query }).catch(() => {});
      this.queryParams.pageNum = 1;
      this.getList();
    },
    reset() {
      this.nodeType = [];
      this.queryParams = {
        pageNum: 1,
        pageSize: 10,
        status:"",
        device: undefined
      }
    },
    onCreate(form){
      this.open = false;
      this.reset();
      this.select = 'addr';
      this.queryParams.device = form.addr;
      this.getList();
    },
    isRead(key) {
      const arr = this.fixParams.filter(item => { return item.key === key });
      return arr.length > 0;
    },
    /** 查询列表 */
    getList() {
      const query = JSON.parse(JSON.stringify(this.queryParams));
      delete query['device'];
      // 设备按创建时间倒序：新设备排在最前
      query['orderBy[desc]'] = 'createTime';
      if(this.select === 'addr'){
        if(this.queryParams.device) query['addr[like]'] = this.queryParams.device;
      }else{
        if(this.queryParams.device) query['name[like]'] = this.queryParams.device;
      }
      if(this.nodeType.length > 0){
        query['nodeType'] = this.nodeType.join(',');
      }
      if(this.project.id){
        query['project'] = this.project.id;
      }
      if(this.product.id){
        query['product'] = this.product.id;
      }
      if(this.authFilter.id){
        query['authId'] = this.authFilter.id;
      }
      this.deviceQuery = query;
      this.menuQuery = query;
      this.componentPath = 'iot/device/index';
    },
    selectProductDone(product) {
      this.product = product || {};
      // 列表已查询过，且所选产品与当前查询不一致时（手动选择、清空、带入产品后补全信息），立即重新查询
      const queried = this.deviceQuery && Object.keys(this.deviceQuery).length > 0;
      const current = this.deviceQuery ? this.deviceQuery.product : undefined;
      if(queried && String(current || '') !== String(this.product.id || '')){
        this.handleQuery();
      }
    },
    selectProjectChange(projectId) {
      const target = this.projectOptions.find(item => String(item.id) === String(projectId));
      this.project = target || (projectId ? { id: projectId } : {});
    },
    // 加载所属项目下拉列表；路由里的项目 ID 是字符串，加载后换成选项里的原始值以便显示名称
    loadProjectOptions() {
      const pageSize = 100;
      const options = [];
      const ids = new Set();
      const loadPage = pageNum => queryObject('project', { pageNum, pageSize }).then(response => {
        const rows = Array.isArray(response.rows) ? response.rows : [];
        rows.forEach(item => {
          if (!ids.has(String(item.id))) {
            ids.add(String(item.id));
            options.push(item);
          }
        });
        const total = Number(response.total);
        if ((total > 0 && options.length < total) && rows.length === pageSize) {
          return loadPage(pageNum + 1);
        }
        this.projectOptions = options;
        if (this.projectId !== undefined && this.projectId !== '') {
          const matched = options.find(item => String(item.id) === String(this.projectId));
          if (matched) this.projectId = matched.id;
        }
      });
      loadPage(1).catch(() => {});
    },
    /** 搜索按钮操作 */
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    /** 重置按钮操作 */
    resetQuery() {
      this.resetForm("queryForm");
      if (this.authFilter.id) this.clearAuthFilter();
      this.queryParams = {
        pageNum: 1,
        pageSize: 10,
        status:""
      };
      this.dateRange = [];
      this.handleQuery();
    },
    // 多选框选中数据
    handleSelectionChange(obj) {
      const selection = obj.selection;
      this.ids = selection.map(item => item.id);
      this.single = selection.length!==1;
      this.multiple = !selection.length;
      this.tableList = obj.tableList;
      this.menuQuery = { id : this.ids.join(',')};
      this.componentPath = 'iot/device/edit';
    },
    /** 新增按钮操作 */
    handleAdd() {
      this.open = true;
    },
    handleEvent(event, row) {
      if(event === 'goEdit'){
        // 跳转设备编辑页
        const project = this.$route.params.project;
        if(project){
          this.$router.push({
            path: '/'  + project + '/device/deviceEdit',
            query: {id: row.id}
          });
        }else{
          this.$router.push({
            path: '/device/deviceEdit',
            query: {id: row.id}
          });
        }
      }
    },
    handleDeleteClick() {
      if (!this.selectionMode) {
        this.selectionMode = true;
        this.ids = [];
      } else if (this.ids.length > 0) {
        this.handleDelete({});
      }
    },
    cancelSelection() {
      this.selectionMode = false;
      this.ids = [];
      this.multiple = true;
    },
    /** 删除按钮操作 */
    handleDelete(row) {
      const ids = row.id || this.ids;
      const table = this.table;
      this.$modal.confirm('是否确认删除'+this.desc+'ID为"' + ids + '"的数据项？').then(function() {
        return delObject(table, ids);
      }).then(() => {
        this.selectionMode = false;
        this.ids = [];
        this.multiple = true;
        this.getList();
        this.$modal.msgSuccess("删除成功");
      }).catch(() => {});
    },
    /** 导出按钮操作 */
    handleExport() {
      this.download('system/export/'+ this.table, {
        ...this.queryParams
      }, this.desc+`_${new Date().getTime()}.xlsx`)
    }
  }
};
</script>

<style lang="scss" scoped>
.auth-filter-hint { margin-bottom: 8px; }
// 「设备地址/设备名称」前置下拉：箭头必须留在左侧下拉框内，
// 不能因定位参照错误跑到右侧输入框里
.device-search-input {
  border-radius: 8px;
  transition: box-shadow 0.2s ease;

  // 聚焦态：去掉下拉框、输入框各自的描边光晕，改为整个组合框一起高亮
  ::v-deep .el-input__inner,
  ::v-deep .el-input__inner:focus,
  ::v-deep .el-select .el-input.is-focus .el-input__inner {
    box-shadow: none !important;
  }

  ::v-deep .el-input-group__prepend .el-select .el-input__inner {
    border-color: transparent !important;
  }

  // 悬停：左右两部分作为一个整体变色，中间分隔线保持不变
  &:hover {
    ::v-deep .el-input-group__prepend,
    ::v-deep .el-input__inner {
      border-color: #c0c4cc !important;
    }
  }

  &:focus-within {
    // 深色主题的边框画在组合框外层
    border-color: var(--current-color-focus, var(--current-color, #0071e3)) !important;
    box-shadow: 0 0 0 3px var(--current-color-ring, rgba(0, 113, 227, 0.16));

    // 浅色主题的边框画在左侧下拉区和右侧输入框上
    ::v-deep .el-input-group__prepend,
    ::v-deep .el-input__inner {
      border-color: var(--current-color-focus, var(--current-color, #0071e3)) !important;
    }
  }

  // 中间分隔线 = 右侧输入框的左边框，任何状态下都保持默认颜色
  &,
  &:hover,
  &:focus-within {
    ::v-deep > .el-input__inner {
      border-left-color: rgba(0, 0, 0, 0.1) !important;
    }
  }

  ::v-deep .el-input-group__prepend .el-select {
    // 手机端 _ui-polish.scss 有 `#app .app-container .el-form--inline .el-select { width: 100% }`，
    // 优先级(含 id)高于本规则；prepend 是 table-cell，100% 会解析成 0，下拉框和箭头被挤出可视区。
    // 这里用 !important 固定宽度，仅作用于本搜索框
    width: 100px !important;
    min-width: 100px;

    // 全局 .search-form .el-input { width: 200px } 也会作用到下拉框内部的
    // .el-input，使它比 100px 的下拉框还宽，箭头就溢出到了右侧输入框
    .el-input {
      position: relative;
      width: 100%;
    }

    .el-input__inner {
      padding-left: 10px;
      padding-right: 24px;
    }

    .el-input__suffix {
      position: absolute;
      top: 0;
      right: 4px;
      left: auto;
      height: 100%;
      display: flex;
      align-items: center;
    }
  }
}
</style>

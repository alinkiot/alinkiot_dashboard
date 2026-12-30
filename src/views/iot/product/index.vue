<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
      <el-form-item label="查看范围" prop="scope">
        <el-select v-model="queryParams.scope" @change="handleQuery">
          <el-option label="只看我建的" value="mine" />
          <el-option label="所有的" value="all" />
        </el-select>
      </el-form-item>
      <el-form-item label="产品名称" prop="name">
        <el-input
            v-model="queryParams.name"
            placeholder="请输入产品名称"
            clearable
            @keyup.enter.native="handleQuery"
        />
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
            @click="open = true"
            v-hasPermi="['system:product:add']"
        >新增</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button
            type="danger"
            plain
            icon="el-icon-delete"
            size="mini"
            :disabled="!selectedIds.length"
            @click="handleBatchDelete"
            v-hasPermi="['system:product:remove']"
        >删除</el-button>
      </el-col>
      <right-toolbar
        :table="table"
        :showSearch.sync="showSearch"
        @queryTable="getList"
        :showDownload="true"
        downloadPerm="system:product:export"
        @download="handleExport"/>
    </el-row>

    <div v-loading="loading">
      <el-row :gutter="16" class="product-grid" v-if="tableList.length > 0">
        <el-col :xs="24" :sm="12" :md="8" :lg="6" :xl="6" v-for="item in tableList" :key="item.id" style="margin-bottom: 16px;">
          <div class="product-card" :class="{'product-card--disabled': item.status === '1', 'product-card--clickable': canDetail, 'product-card--selected': isSelected(item)}" @click="canDetail && handleUpdate(item)">
            <div class="product-card__cover">
              <div class="product-card__cover-img" @click.stop>
                <ImagePreview :src="item.img" v-if="item.img" class="product-card__img"/>
                <i v-else class="el-icon-box product-card__cover-icon"></i>
              </div>
              <span v-if="item.scope === 'public'" class="product-card__badge product-card__badge--public">
                <i class="el-icon-share"></i>公共<template v-if="isForeignPublic(item)"> · 只读</template>
              </span>
              <span v-else-if="scopeSupported" class="product-card__badge"><i class="el-icon-lock"></i>私有<template v-if="isForeignPublic(item)"> · 只读</template></span>
              <div v-if="canSelect(item)" class="product-card__check" @click.stop>
                <el-checkbox :value="isSelected(item)" @change="toggleSelect(item, $event)"/>
              </div>
            </div>
            <div class="product-card__main">
              <div class="product-card__title">
                <span class="product-card__name" :title="item.name">{{ item.name }}</span>
                <el-tag v-if="item.status === '1'" type="danger" size="mini">禁用</el-tag>
              </div>
              <div class="product-card__tags">
                <el-tag size="mini" effect="plain" class="product-card__tag product-card__tag--type" v-if="dictLabel('iot_node_type', item.nodeType)">{{ dictLabel('iot_node_type', item.nodeType) }}</el-tag>
              </div>
              <div class="product-card__owner" :title="creatorText(item)"><i class="el-icon-user"></i>创建者：<span class="product-card__owner-text">{{ creatorText(item) }}</span></div>
            </div>
            <div class="product-card__stat" v-if="deviceCount(item) !== null || item.createTime">
              <span v-if="deviceCount(item) !== null"><i class="el-icon-s-platform"></i>{{ deviceCount(item) }} 台设备</span>
              <span v-if="item.createTime"><i class="el-icon-time"></i>{{ parseTime(item.createTime, '{y}-{m}-{d}') }}</span>
            </div>
            <div class="product-card__actions" @click.stop>
              <button v-if="canShowClone(item)" type="button" class="product-card__op product-card__op--clone" :disabled="cloning" @click.stop="handleClone(item)">克隆</button>
              <button v-if="canShowPublic(item)" type="button" class="product-card__op product-card__op--public" @click.stop="handleTogglePublic(item)">{{ item.scope === 'public' ? '取消公开' : '公开' }}</button>
              <button v-if="canDetail" type="button" class="product-card__op product-card__op--detail" @click.stop="handleUpdate(item)">详情</button>
            </div>
          </div>
        </el-col>
      </el-row>
      <el-empty v-else-if="!loading" description="暂无产品"/>
    </div>

    <pagination
        v-show="total>0"
        :total="total"
        :page.sync="queryParams.pageNum"
        :limit.sync="queryParams.pageSize"
        @pagination="getList"
    />
    <el-drawer
      title="创建产品"
      :visible.sync="open"
      direction="rtl" size="45%">
      <ProductForm @onCreate="onCreate" @onCancel="open = false" style="padding: 10px;"/>
    </el-drawer>
  </div>
</template>

<script>
import { queryObject, delObject, createObject, updateObject } from "@/api/iot/table";
import InputTableSelect from "@/components/InputTableSelect";
import DeviceForm from "@/views/iot/device/components/deviceForm.vue";
import { cloneProduct } from "@/api/iot/product";
import { isForeignPublic, hasScopeKey } from "@/views/iot/product/components/productShare";
import ProductForm from "@/views/iot/product/components/productForm.vue";

export default {
  name: "Product",
  dicts: ['sys_normal_disable','iot_node_type', 'iot_product_type'],
  components: {
    DeviceForm,
    InputTableSelect,
    ProductForm
  },
  data() {
    return {
      table: 'product',
      desc: '产品',
      // 遮罩层
      loading: true,
      // 显示搜索条件
      showSearch: true,
      // 总条数
      total: 0,
      // 表格数据
      tableList: [],
      // 批量删除：当前页勾选的产品 id
      selectedIds: [],
      cloning: false,
      toggling: false,
      // 弹出层标题
      title: "",
      // 是否显示弹出层
      open: false,
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        // 查看范围：all 所有的，mine 只看我建的（按创建者 creator 过滤）
        scope: "all"
      },
      // 表单参数
      form: {}
    };
  },
  computed: {
    // 点击卡片进入详情：与「详情」按钮同一权限
    canRemove() {
      return this.$auth.hasPermi('system:product:remove');
    },
    // 查看详情：有 system:product:query 即可（编辑权限不够的角色进入的是只读详情）
    canDetail() {
      return this.$auth.hasPermi('system:product:query') || this.$auth.hasPermi('system:product:edit');
    },
    canClone() {
      return this.$auth.hasPermi('system:product:add');
    },
    // 后端有 scope 列时，列表行带 scope 键；没有（青云、青云2）则不显示克隆
    scopeSupported() {
      return this.tableList.some(r => Object.prototype.hasOwnProperty.call(r, 'scope'));
    }
  },
  created() {
    this.getList();
  },
  methods: {
    onCreate(form){
      this.open = false;
      this.reset();
      this.queryParams['name'] = form.name;
      this.getList();
    },
    /** 查询列表 */
    getList() {
      this.loading = true;
      // 翻页 / 搜索 / 重置都会走这里：清空批量删除的勾选
      this.selectedIds = [];
      const queryParams = {
        pageNum: this.queryParams.pageNum,
        pageSize: this.queryParams.pageSize,
        'orderBy[desc]': 'createTime'
      }
      if(this.queryParams.name) {
        queryParams['name[like]'] = this.queryParams.name;
      }
      // 只看我建的：按创建者（sys_product.creator 存创建者 user_id）过滤；取不到当前用户 id 时按 all 处理
      if(this.queryParams.scope === 'mine') {
        const user = this.$store.state.user;
        const uid = user ? user.id : undefined;
        if(uid !== undefined && uid !== null && uid !== '') {
          queryParams.creator = uid;
        }
      }
      queryObject(this.table, queryParams).then(response => {
        const rows = response.rows;
        const total = response.total;
        this.tableList = rows;
        this.total = total;
        this.loading = false;
      }).catch(() => {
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
        name: undefined,
        status: "0"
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
    /** 修改按钮操作 */
    handleUpdate(row) {
      this.reset();
      const project = this.$route.params.project
      if(project){
        this.$router.push({
          path: '/' + project + '/device/productEdit',
          query: {id: row.id}
        })
      }else{
        this.$router.push({
          path: '/device/productEdit',
          query: {id: row.id}
        })
      }
    },
    isForeignPublic,
    // 底部按钮显隐：权限串 + 他人的公共产品规则（管理员不受限；isForeignPublic 内已排除管理员与无 scope 字段的旧后端）
    // 可勾选（批量删除）：有删除权限，且不是别人的公共产品
    canSelect(row) {
      return this.canRemove && !isForeignPublic(row);
    },
    isSelected(row) {
      return this.selectedIds.includes(row.id);
    },
    toggleSelect(row, checked) {
      const rest = this.selectedIds.filter(id => id !== row.id);
      this.selectedIds = checked ? rest.concat(row.id) : rest;
    },
    canShowClone(row) {
      return this.scopeSupported && this.canClone;
    },
    canShowPublic(row) {
      // 需要 system:product:public 权限且后端 canSetScope 为 true；旧后端没有该字段时不显示
      return hasScopeKey(row) && row.canSetScope === true && this.$auth.hasPermi('system:product:public') && this.$auth.hasPermi('system:product:edit') && !isForeignPublic(row);
    },
    // 创建者显示：无创建者的他人公共产品显示「公共产品」，其它为空显示「--」
    creatorText(row) {
      if (row.creatorName) return row.creatorName;
      return isForeignPublic(row) && row.scope === 'public' ? '公共产品' : '--';
    },
    handleTogglePublic(row) {
      if (this.toggling) return;
      const toPublic = row.scope !== 'public';
      const msg = toPublic
        ? '是否确认公开产品"' + row.name + '"？公开后所有账号都能看到并克隆这个产品；只有创建者、所属项目管理员和超级管理员可以再修改公开状态。'
        : '是否确认取消公开产品"' + row.name + '"？取消公开后，其他项目管理员将看不到这个产品，已克隆的产品不受影响。';
      this.$modal.confirm(msg).then(() => {
        this.toggling = true;
        return updateObject(this.table, {
          id: row.id, name: row.name, nodeType: row.nodeType, category: row.category,
          status: row.status, img: row.img, scope: toPublic ? 'public' : 'private'
        });
      }).then(() => {
        this.$modal.msgSuccess(toPublic ? '已公开' : '已取消公开');
        this.getList();
      }).catch(() => {}).finally(() => { this.toggling = false; });
    },
    dictLabel(type, value) {
      if (value === undefined || value === null || value === '') return '';
      return this.selectDictLabel(this.dict.type[type], value) || '';
    },
    // 产品下设备数：只在列表行带了数量字段时显示，不额外请求
    deviceCount(row) {
      const v = [row.deviceCount, row.deviceNum, row.device_count].find(x => x !== undefined && x !== null && x !== '');
      return v === undefined ? null : v;
    },
    /** 克隆按钮操作：成功后进入新产品详情 */
    handleClone(row) {
      if (this.cloning) return;
      this.$modal.confirm('是否确认克隆产品"' + row.name + '"？克隆后的产品归你所有，为私有产品。').then(() => {
        this.cloning = true;
        return cloneProduct(row.id);
      }).then(newId => {
        this.$modal.msgSuccess("克隆成功");
        this.handleUpdate({ id: newId });
      }).catch(err => {
        // 取消确认框时 err 是 'cancel'；服务端报错已由请求拦截器提示，这里只处理前端自己的错误
        if (err instanceof Error && err.message === '克隆成功但未返回新产品ID') this.$modal.msgError(err.message);
      }).finally(() => { this.cloning = false; });
    },
    /** 批量删除：一次请求 DELETE /system/product/{id1,id2,...} */
    handleBatchDelete() {
      const rows = this.tableList.filter(r => this.selectedIds.includes(r.id));
      if (!rows.length) return;
      const shown = rows.slice(0, 5).map(r => '「' + (r.name || r.id) + '」').join('、');
      const more = rows.length > 5 ? ' 等 ' + rows.length + ' 个' : '';
      this.$modal.confirm('是否确认删除选中的 ' + rows.length + ' 个' + this.desc + '：' + shown + more + '？删除后不可恢复。').then(() => {
        return delObject(this.table, rows.map(r => r.id).join(','));
      }).then(() => {
        this.$modal.msgSuccess("删除成功");
        this.getList();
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
// 产品卡片：型号/模板感（封面图居上、标签展示属性），与设备卡片（实例、在线状态）区分
// 只作用于卡片网格；不能写成裸 .el-row，否则工具栏行（含右侧 float 的 right-toolbar）也会变 flex，按钮被挤到左边
.product-grid.el-row {
  display: flex;
  flex-wrap: wrap;
}
.product-card {
  position: relative;
  background: var(--ui-surface-raised, #fff);
  border-radius: 12px;
  border: 1px solid var(--ui-border, #ebeef5);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  overflow: hidden;
  height: 100%;
  display: flex;
  flex-direction: column;
  transition: box-shadow .2s, border-color .2s;

  &--clickable { cursor: pointer; }
  &--clickable:hover {
    border-color: var(--current-color, #409eff);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.08);
  }
  &--disabled .product-card__cover { filter: grayscale(1); opacity: .7; }
  &--selected, &--selected.product-card--clickable:hover {
    border-color: var(--current-color, #409eff);
    box-shadow: 0 0 0 1px var(--current-color, #409eff);
  }
}
.product-card__check {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: var(--ui-surface-raised, #fff);
  border: 1px solid var(--ui-border, #dcdfe6);
  cursor: pointer;
  ::v-deep .el-checkbox { margin: 0; }
}
.product-card__cover {
  position: relative;
  height: 92px;
  background: var(--ui-surface-2, #f3f5f8);
  display: flex;
  align-items: center;
  justify-content: center;
}
.product-card__cover-img {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: default;
  ::v-deep .el-image { width: 100%; height: 100%; }
  ::v-deep .el-image__inner { object-fit: contain; }
}
.product-card__img { width: 100%; height: 100%; }
.product-card__cover-icon { font-size: 38px; color: var(--current-color, #409eff); opacity: .45; }
.product-card__badge {
  position: absolute;
  top: 8px;
  left: 8px;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 20px;
  padding: 0 7px;
  border-radius: 10px;
  font-size: 11px;
  color: var(--ui-text-secondary, #606266);
  background: var(--ui-surface-raised, #fff);
  border: 1px solid var(--ui-border, #dcdfe6);
  &--public { color: var(--ui-success-text, #1e8e3e); border-color: var(--ui-success-bg, #b7e1c1); background: var(--ui-success-bg, #f0f9eb); }
}
.product-card__main { padding: 14px 16px 8px; flex: 1; }
.product-card__title { display: flex; align-items: center; gap: 8px; min-width: 0; }
.product-card__name {
  min-width: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--ui-text-primary, #1d2129);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.product-card__tags { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 6px; }
.product-card__owner { margin-top: 6px; font-size: 12px; color: var(--ui-text-tertiary, #909399); display: flex; align-items: center; min-width: 0; i { margin-right: 4px; } }
.product-card__owner-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.product-card__stat {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 16px;
  font-size: 12px;
  color: var(--ui-text-tertiary, #86868b);
  border-top: 1px dashed var(--ui-border, #ebeef5);
  i { margin-right: 4px; }
}
.product-card__actions {
  display: flex;
  align-items: stretch;
  gap: 4px;
  height: 42px;
  padding: 7px 8px;
  border-top: 1px solid var(--ui-border, rgba(0, 0, 0, 0.06));
  cursor: default;
}
.product-card__op {
  flex: 1 1 0;
  min-width: 0;
  height: 28px;
  padding: 0 2px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ui-text-secondary, #606266);
  font-size: 13px;
  line-height: 28px;
  text-align: center;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: color .15s, background-color .15s;
  &:hover { background: var(--ui-surface-2, #f4f5f7); }
  &--clone:hover, &--public:hover { color: var(--current-color, #409eff); }
  &--detail { color: var(--current-color, #409eff); font-weight: 500; }
  &:disabled, &:disabled:hover { color: var(--ui-text-tertiary, #c0c4cc); cursor: not-allowed; background: transparent; }
}
@media (max-width: 768px) {
  .product-card__op { font-size: 12px; }
}
.product-card__tags ::v-deep .product-card__tag {
  background: var(--ui-surface-2, #f4f4f5);
  border-color: transparent;
  color: var(--ui-text-secondary, #909399);
}
.product-card__tags ::v-deep .product-card__tag--type {
  background: var(--ui-info-bg, #ecf5ff);
  color: var(--current-color, #409eff);
}
::v-deep .el-tag {
  border-radius: 4px;
  font-size: 12px;
  padding: 0 6px;
  height: 22px;
  line-height: 20px;
}
</style>

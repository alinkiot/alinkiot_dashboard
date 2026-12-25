<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
      <el-form-item label="查看范围" prop="scope">
        <el-select v-model="queryParams.scope" @change="handleQuery">
          <el-option label="只看我的" value="mine" />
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
      <el-form-item label="协议标识" prop="protocol">
        <el-select v-model="queryParams.protocol" placeholder="请选择协议" clearable filterable>
          <el-option
              v-for="dict in dict.type.iot_protocol_id"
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
            @click="open = true"
            v-hasPermi="['system:product:add']"
        >新增</el-button>
      </el-col>
      <right-toolbar
        :table="table"
        :showSearch.sync="showSearch"
        @queryTable="getList"
        :showDownload="true"
        @download="handleExport"/>
    </el-row>

    <div v-loading="loading">
      <el-row :gutter="16" v-if="tableList.length > 0">
        <el-col :xs="24" :sm="12" :md="8" :lg="6" :xl="6" v-for="item in tableList" :key="item.id" style="margin-bottom: 16px;">
          <div class="product-card" :class="{'product-card--disabled': item.status === '1', 'product-card--clickable': canDetail}" @click="canDetail && handleUpdate(item)">
            <div class="product-card__cover">
              <div class="product-card__cover-img" @click.stop>
                <ImagePreview :src="item.img" v-if="item.img" class="product-card__img"/>
                <i v-else class="el-icon-box product-card__cover-icon"></i>
              </div>
              <span v-if="item.scope === 'public'" class="product-card__badge product-card__badge--public">
                <i class="el-icon-share"></i>公共<template v-if="isForeignPublic(item)"> · 只读</template>
              </span>
              <span v-else-if="scopeSupported" class="product-card__badge"><i class="el-icon-lock"></i>私有<template v-if="isForeignPublic(item)"> · 只读</template></span>
            </div>
            <div class="product-card__main">
              <div class="product-card__title">
                <span class="product-card__name" :title="item.name">{{ item.name }}</span>
                <el-tag v-if="item.status === '1'" type="danger" size="mini">禁用</el-tag>
              </div>
              <div class="product-card__tags">
                <el-tag size="mini" effect="plain" class="product-card__tag product-card__tag--type" v-if="dictLabel('iot_node_type', item.nodeType)">{{ dictLabel('iot_node_type', item.nodeType) }}</el-tag>
                <el-tag size="mini" effect="plain" type="info" class="product-card__tag" v-if="dictLabel('iot_net_type', item.netType)">{{ dictLabel('iot_net_type', item.netType) }}</el-tag>
                <el-tag size="mini" effect="plain" type="info" class="product-card__tag" v-if="dictLabel('iot_protocol_id', item.protocol)">{{ dictLabel('iot_protocol_id', item.protocol) }}</el-tag>
                <el-tag size="mini" effect="plain" type="info" class="product-card__tag" v-if="authLabel(item)">{{ authLabel(item) }}</el-tag>
              </div>
              <div v-if="isOthersPublic(item) && item.ownerName" class="product-card__owner"><i class="el-icon-user"></i>{{ item.ownerName }}</div>
            </div>
            <div class="product-card__stat" v-if="deviceCount(item) !== null || item.createTime">
              <span v-if="deviceCount(item) !== null"><i class="el-icon-s-platform"></i>{{ deviceCount(item) }} 台设备</span>
              <span v-if="item.createTime"><i class="el-icon-time"></i>{{ parseTime(item.createTime, '{y}-{m}-{d}') }}</span>
            </div>
            <div class="product-card__actions" @click.stop>
              <a v-if="canDetail" class="product-card__more" @click.stop="handleUpdate(item)">查看详情 →</a>
              <span v-else></span>
              <div class="product-card__ops">
                <button v-if="scopeSupported" type="button" class="product-card__op product-card__op--clone" @click.stop="handleClone(item)">克隆</button>
                <el-tooltip :disabled="canDelete(item)" :content="deleteTip(item)" placement="top">
                  <span>
                    <button type="button" class="product-card__op product-card__op--del" :disabled="!canDelete(item)" @click.stop="handleDelete(item)">删除</button>
                  </span>
                </el-tooltip>
              </div>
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
import { isForeignPublic } from "@/views/iot/product/components/productShare";
import { AUTH_OPTIONS } from "@/views/iot/product/components/authModes";
import ProductForm from "@/views/iot/product/components/productForm.vue";

export default {
  name: "Product",
  dicts: ['sys_normal_disable','iot_node_type', 'iot_net_type', 'iot_auto_register', 'iot_product_type', 'iot_protocol_id'],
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
      cloning: false,
      // 弹出层标题
      title: "",
      // 是否显示弹出层
      open: false,
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        protocol: undefined,
        // 查看范围：all 所有的，mine 只看我的（按产品 owner 过滤）
        scope: "mine"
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
    canDetail() {
      return this.$auth.hasPermi('system:product:edit');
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
      const queryParams = {
        pageNum: this.queryParams.pageNum,
        pageSize: this.queryParams.pageSize,
        'orderBy[desc]': 'createTime'
      }
      if(this.queryParams.name) {
        queryParams['name[like]'] = this.queryParams.name;
      }
      if(this.queryParams.protocol) {
        queryParams.protocol = this.queryParams.protocol;
      }
      if(this.queryParams.scope === 'mine' && this.$store.state.user.id !== undefined) {
        queryParams.owner = this.$store.state.user.id;
      }
      queryObject(this.table, queryParams).then(response => {
        const rows = response.rows;
        const total = response.total;
        this.tableList = rows;
        this.total = total;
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
    canDelete(row) {
      return this.canRemove && !isForeignPublic(row);
    },
    deleteTip(row) {
      if (!this.canRemove) return '无删除权限';
      return isForeignPublic(row) ? '仅产品创建者可删除' : '';
    },
    dictLabel(type, value) {
      if (value === undefined || value === null || value === '') return '';
      return this.selectDictLabel(this.dict.type[type], value) || '';
    },
    // 认证方式：后端有 authMode 列才显示
    authLabel(row) {
      const m = row.authMode ?? row.auth_mode;
      const o = AUTH_OPTIONS.find(i => i.value === m);
      return o ? o.label : '';
    },
    // 产品下设备数：只在列表行带了数量字段时显示，不额外请求
    deviceCount(row) {
      const v = [row.deviceCount, row.deviceNum, row.device_count].find(x => x !== undefined && x !== null && x !== '');
      return v === undefined ? null : v;
    },
    // 他人的公共产品（管理员也能看到所有者名称）
    isOthersPublic(row) {
      const uid = this.$store.state.user.id;
      return row.scope === 'public' && row.owner !== undefined && row.owner !== null && String(row.owner) !== String(uid);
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
    /** 删除按钮操作 */
    handleDelete(row) {
      const ids = row.id;
      const table = this.table;
      this.$modal.confirm('是否确认删除'+this.desc+'"' + (row.name || ids) + '"？').then(function() {
        return delObject(table, ids);
      }).then(() => {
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
// 产品卡片：型号/模板感（封面图居上、标签展示属性），与设备卡片（实例、在线状态）区分
.el-row {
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
.product-card__owner { margin-top: 8px; font-size: 12px; color: var(--ui-text-tertiary, #909399); i { margin-right: 4px; } }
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
  justify-content: space-between;
  align-items: center;
  height: 42px;
  padding: 0 16px;
  border-top: 1px solid var(--ui-border, rgba(0, 0, 0, 0.06));
  cursor: default;
}
.product-card__more {
  font-size: 13px;
  font-weight: 500;
  color: var(--current-color, #409eff);
  cursor: pointer;
  white-space: nowrap;
}
.product-card__ops {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
  opacity: 1;
  transition: opacity .15s;
}
.product-card__op {
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ui-text-secondary, #909399);
  font-size: 13px;
  line-height: 28px;
  cursor: pointer;
  white-space: nowrap;
  transition: color .15s, background-color .15s;
  &:hover { background: var(--ui-surface-2, #f4f5f7); }
  &--clone:hover { color: var(--current-color, #409eff); }
  &--del { margin-left: 4px; color: var(--ui-danger-text, #f56c6c); opacity: .7; }
  &--del:hover { opacity: 1; background: var(--ui-danger-bg, #fef0f0); }
  &:disabled, &:disabled:hover { color: var(--ui-text-tertiary, #c0c4cc); opacity: .6; cursor: not-allowed; background: transparent; }
}
@media (min-width: 769px) {
  .product-card .product-card__ops { opacity: .65; }
  .product-card:hover .product-card__ops { opacity: 1; }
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

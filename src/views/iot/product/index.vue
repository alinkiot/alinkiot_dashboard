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
      <el-col :span="1.5">
        <el-button
            type="danger"

            icon="el-icon-delete"
            size="mini"
            :disabled="multiple"
            @click="handleDelete"
            v-hasPermi="['system:product:remove']"
        >删除</el-button>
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
        <el-col :xs="24" :sm="12" :md="8" :lg="8" :xl="6" v-for="item in tableList" :key="item.id" style="margin-bottom: 16px;">
          <div class="product-card" :class="{'product-card--disabled': item.status === '1', 'product-card--clickable': canDetail}" @click="canDetail && handleUpdate(item)">
            <div class="product-card__header">
              <div class="product-card__header-left">
                <el-checkbox v-if="!isForeignPublic(item)" v-hasPermi="['system:product:remove']" :value="ids.includes(item.id)"
                             @change="checked => toggleSelect(item, checked)" @click.native.stop />
                <span class="product-card__name" :title="item.name">{{ item.name }}</span>
                <el-tag v-if="item.scope === 'public'" size="mini" type="success" effect="plain">公共</el-tag>
                <el-tag v-else-if="scopeSupported" size="mini" type="info" effect="plain">私有</el-tag>
                <el-tag type="danger" size="mini" v-if="item.status === '1'">禁用</el-tag>
              </div>
              <span class="product-card__id">#{{ item.id }}</span>
            </div>
            <div class="product-card__body">
              <div class="product-card__image-column" @click.stop>
                <div class="product-card__image">
                  <ImagePreview :src="item.img" v-if="item.img" class="product-card__img"/>
                  <div class="product-card__img-placeholder" v-else><i class="el-icon-box"></i></div>
                </div>
                <dict-tag class="product-card__node-type" :options="dict.type.iot_node_type" :value="item.nodeType"
                          show-label :show-tooltip="false" />
              </div>
              <div class="product-card__meta">
                <div class="product-card__meta-item">
                  <i class="el-icon-connection"></i>
                  <span>{{ selectDictLabel(dict.type.iot_net_type, item.netType) || '--' }}</span>
                </div>
                <div class="product-card__meta-item">
                  <i class="el-icon-s-operation"></i>
                  <span>{{ selectDictLabel(dict.type.iot_protocol_id, item.protocol) || item.protocol || '--' }}</span>
                </div>
                <div class="product-card__meta-item">
                  <i class="el-icon-edit-outline"></i>
                  <span>注册：{{ selectDictLabel(dict.type.iot_auto_register, item.autoRegister) || '--' }}</span>
                </div>
                <div class="product-card__meta-item" v-if="isOthersPublic(item) && item.ownerName">
                  <i class="el-icon-user"></i>
                  <span>{{ item.ownerName }}</span>
                </div>
                <div class="product-card__meta-item">
                  <i class="el-icon-time"></i>
                  <span>{{ parseTime(item.createTime) }}</span>
                </div>
              </div>
            </div>
            <div class="product-card__footer" @click.stop>
              <el-button size="mini" type="text" icon="el-icon-info" @click="handleUpdate(item)" v-hasPermi="['system:product:edit']">详情</el-button>
              <el-button v-if="scopeSupported" size="mini" type="text" icon="el-icon-copy-document" @click="handleClone(item)">克隆</el-button>
              <el-button v-if="!isForeignPublic(item)" size="mini" type="text" style="color:red;" icon="el-icon-delete"
                         @click="handleDelete(item)" v-hasPermi="['system:product:remove']">删除</el-button>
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
      // 选中数组
      ids: [],
      // 非单个禁用
      single: true,
      // 非多个禁用
      multiple: true,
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
        pageSize: this.queryParams.pageSize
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
        this.ids = [];
        this.single = true;
        this.multiple = true;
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
    // 卡片勾选：维护选中的产品 id（顶部「删除」按钮批量删除）
    toggleSelect(item, checked) {
      this.ids = checked ? this.ids.concat(item.id) : this.ids.filter(id => id !== item.id);
      this.single = this.ids.length !== 1;
      this.multiple = !this.ids.length;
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
      const ids = row.id || this.ids;
      const table = this.table;
      this.$modal.confirm('是否确认删除'+this.desc+'ID为"' + ids + '"的数据项？').then(function() {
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
// 卡片样式沿用设备列表卡片（deviceTable.vue 的 .device-card）
.el-row {
  display: flex;
  flex-wrap: wrap;
}
.product-card {
  background: #fff;
  border-radius: 8px;
  border: 1px solid #e8ecf0;
  overflow: hidden;
  height: 100%;
  display: flex;
  flex-direction: column;

  &--clickable { cursor: pointer; }
  &--clickable:hover { border-color: #c6d4ee; }
  &--disabled { border-color: #fde2e2; background: #fef0f0; }
}
.product-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px 8px;
  gap: 8px;
}
.product-card__header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}
.product-card__name {
  min-width: 0;
  font-size: 15px;
  font-weight: 500;
  color: #303133;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.product-card__id { flex-shrink: 0; font-size: 12px; color: #909399; }
.product-card__body {
  display: flex;
  padding: 8px 16px 12px;
  gap: 12px;
  flex: 1;
}
.product-card__image-column {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: default;
}
.product-card__image {
  width: 64px;
  height: 64px;
  border-radius: 8px;
  overflow: hidden;
  background: #f5f7fa;
  display: flex;
  align-items: center;
  justify-content: center;
  ::v-deep .el-image { width: 100%; height: 100%; }
}
.product-card__img { width: 100%; height: 100%; object-fit: cover; }
.product-card__img-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #c0c4cc;
  font-size: 28px;
}
.product-card__node-type {
  display: inline-flex !important;
  align-items: center;
  overflow: visible !important;
  line-height: 1;
  ::v-deep .dict-tag-icon-label { display: inline-flex; align-items: center; gap: 4px; }
  ::v-deep .dict-tag-label { font-size: 11px; line-height: 14px; white-space: nowrap; }
  ::v-deep .el-button { display: flex; align-items: center; justify-content: center; width: 14px; height: 14px; margin: 0; padding: 0; }
  ::v-deep .tag-icon { display: flex; align-items: center; justify-content: center; padding: 0; font-size: 14px; line-height: 1; }
  ::v-deep .svg-icon { width: 14px; height: 14px; }
}
.product-card__meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.product-card__meta-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #6e6e73;
  line-height: 1.6;
  i { color: #86868b; font-size: 13px; width: 14px; text-align: center; flex-shrink: 0; }
  span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
}
.product-card__footer {
  padding: 8px 16px;
  border-top: 1px solid #f2f3f5;
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  background: #fafbfc;
  cursor: default;
}
::v-deep .el-tag {
  border-radius: 4px;
  font-size: 12px;
  padding: 0 6px;
  height: 22px;
  line-height: 20px;
}
</style>

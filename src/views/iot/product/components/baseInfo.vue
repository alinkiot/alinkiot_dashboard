<template>
  <div>
    <el-row class="product-detail-info">
      <el-col :span="product ? 18 : 24" :xs="24" :sm="product ? 18 : 24" class="product-detail-fields">
        <TableShow
          title = '基本信息'
          v-if="product"
          :columns="product_columns"
          :item="product"
          @click="onClick"
          :buttons="readonly ? [] : buttons"
        />
        <!-- 扩展字段等后续区块放进同一左栏，右侧产品图片不会把它们顶到图片下方 -->
        <slot />
      </el-col>
      <el-col :span="6" :xs="24" :sm="6" v-if="product" class="product-image-col" :class="{'is-empty': !product.img}">
        <ImagePreview class="product-detail-image" :src="product.img" :empty-text="readonly ? '暂无产品图片' : '编辑产品图片'" @empty-click="!readonly && (openEditDialog = true)"/>
      </el-col>
    </el-row>
    <el-drawer
      title="编辑产品"
      :visible.sync="openEditDialog"
      direction="rtl" size="45%">
      <ProductForm style="padding: 10px;" :product="product" @onUpdate="onUpdate" @onCancel="openEditDialog = false"/>
    </el-drawer>
  </div>
</template>
<script>

import TableShow from "@/components/TableShow/index.vue";
import {getObject} from "@/api/iot/table";
import ProductForm from "@/views/iot/product/components/productForm.vue";
import path from "path";

export default {
  components: {
    ProductForm,
    TableShow
  },
  dicts: [
    'sys_normal_disable',
    'iot_node_type',
    'iot_product_mgr'
  ],
  props: {
    id: {
      type: [String, Number],
      default: undefined
    },
    // 他人共享的公共产品：只读，隐藏所有编辑入口
    readonly: {
      type: Boolean,
      default: false
    }
  },
  data() {
    return {
      product_columns: [],
      product: undefined,
      openEditDialog: false,
      buttons: [
        {icon: 'el-icon-edit-outline', key: 'editProduct', title:'编辑' }
        // 「查看设备」已移到产品详情页的「设备列表」标签，goDeviceList 仍由它调用
      ],
    };
  },
  created() {
      this.product_columns = [
        {key: 'name', title: '产品名称', type: 'text'},
        {key: 'nodeType', title: '设备类型', type: 'dict', options: this.dict.type.iot_node_type, showLabel: true},
        {key: 'category', title: '产品面板', type: 'dict', options: this.dict.type.iot_product_mgr},
        {key: 'status', title: '是否禁用', type: 'dict', options: this.dict.type.sys_normal_disable},
        {key: 'doc', title: '帮助文档', type: 'href'}
      ];
    this.load();
  },
  watch: {
    id() {
      this.load();
    }
  },
  methods: {
    onClick(column) {
      console.log(column);
      if (this.readonly) return;
      if(column.key === 'editProduct'){
        this.openEditDialog = true;
      }else if(column.key === 'goDevices'){
        this.goDeviceList();
      }
    },
    // 在侧边栏菜单里找设备列表（组件 iot/device/index，优先不带固定查询条件的），带上产品过滤条件跳转
    goDeviceList() {
      const hits = [];
      const walk = (routes, base) => {
        (routes || []).forEach(r => {
          const full = path.resolve(base, r.path || '');
          if (r.meta && r.meta.component === 'iot/device/index') hits.push({ path: full, hasQuery: !!r.query });
          if (r.children) walk(r.children, full);
        });
      };
      walk(this.$store.getters.sidebarRouters, '/');
      const hit = hits.find(i => !i.hasQuery) || hits[0];
      const project = this.$route.params.project;
      const target = hit ? hit.path : (project ? '/' + project : '') + '/device/deviceIndex';
      this.$router.push({ path: target, query: { product: this.product.id } });
    },
    load() {
      getObject('product', this.id).then(response => {
        this.product = response.data;
        this.$emit('onload', this.product);
      })
    },
    onUpdate(form) {
      this.load();
      this.openEditDialog = false;
    }
  }
};
</script>

<style lang="scss" scoped>
.product-image-col {
  text-align: center;
}

.product-detail-image {
  width: 80%;
}

@media (max-width: 767px) {
  .product-detail-info {
    display: flex;
    flex-wrap: wrap;
  }

  .product-detail-fields,
  .product-image-col {
    width: 100%;
  }

  .product-image-col {
    order: -1;
    padding-bottom: 12px;
  }

  .product-image-col.is-empty {
    display: none;
  }

  .product-detail-image {
    width: 70%;
    max-width: 240px;
  }
}
</style>

<template>
  <div>
    <el-row class="product-detail-info">
      <el-col :span="product ? 18 : 24" :xs="24" :sm="product ? 18 : 24" class="product-detail-fields">
        <TableShow
          title = '基本信息'
          v-if="product"
          :columns="shownColumns"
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
    <el-dialog title="设置产品密钥" :visible.sync="openSecretSelector" >
      <el-form ref="keyForm" status-icon :rules="keyFormRule" :model="secret" label-width="80px" prop="keyForm">
        <el-form-item label="产品Key" prop="key">
          <el-input v-model="secret.key" placeholder="请输入产品Key">
            <el-button @click="createKey" slot="append" type="text" icon="el-icon-refresh" circle></el-button>
          </el-input>
        </el-form-item>
        <el-form-item label="产品密钥" prop="secret">
          <el-input v-model="secret.value" placeholder="请输入产品密钥">
            <el-button @click="createSecret" slot="append" type="text" icon="el-icon-refresh" circle></el-button>
          </el-input>
        </el-form-item>
        <el-alert title="警告:更新密钥会导致旧设备无法连接!" type="warning" :closable="false" style="margin-bottom:10px;"/>
        <el-form-item>
          <el-button  type="primary" @click="addSecretDone">更新</el-button>
        </el-form-item>
      </el-form>
    </el-dialog>
  </div>
</template>
<script>

import TableShow from "@/components/TableShow/index.vue";
import {getObject, updateObject} from "@/api/iot/table";
import ProductForm from "@/views/iot/product/components/productForm.vue";
import {checkRegx, randomString} from "@/assets/js/iot";

import {detectAuthRecords, AUTH_TABLE_LIVE} from "./authSupport";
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
      // 后端有 auth_device 且 AUTH_TABLE_LIVE 为 true（后端已改读新表）时为 true：认证/协议相关设置移到登录方式块，这里隐藏
      recordMode: false,
      openSecretSelector: false,
      secret: { key : '', value : '' },
      product: undefined,
      openEditDialog: false,
      buttons: [
        {icon: 'el-icon-edit-outline', key: 'editProduct', title:'编辑' }
        // 「查看设备」已移到产品详情页的「设备列表」标签，goDeviceList 仍由它调用
      ],
      keyFormRule:{
        key: [
          {required: true, len: 8, validator: checkRegx, message: "只能大小写字母，数字组成的8位字符串", trigger: "blur"}
        ],
        value: [
          {required: true, len: 16, validator: checkRegx, message: "只能大小写字母，数字组成的16位字符串", trigger: "blur"}
        ]
      }
    };
  },
  created() {
      this.product_columns = [
        {key: 'name', title: '产品名称', type: 'text'},
        {key: 'nodeType', title: '设备类型', type: 'dict', options: this.dict.type.iot_node_type, showLabel: true},
        {key: 'pk', title: '产品Key', type: 'text', click: { icon:'el-icon-refresh' }},
        {key: 'category', title: '产品面板', type: 'dict', options: this.dict.type.iot_product_mgr},
        {key: 'status', title: '是否禁用', type: 'dict', options: this.dict.type.sys_normal_disable},
        {key: 'doc', title: '帮助文档', type: 'href'}
      ];
    detectAuthRecords().then(ok => { this.recordMode = ok && AUTH_TABLE_LIVE; });
    this.load();
  },
  computed: {
    shownColumns() {
      let cols = this.product_columns.filter(c => !(this.recordMode && c.key === 'pk'));
      if (this.readonly) cols = cols.map(c => c.click ? {...c, click: undefined} : c);
      return cols;
    }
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
      }else if(column.key === 'ps' || column.key === 'pk'){
        this.secret = {
          key: this.product.pk,
          value:this.product.ps
        }
        this.openSecretSelector = true;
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
    createSecret: function(){
      this.secret.value = randomString(16);
    },
    createKey: function(){
      this.secret.key = randomString(8);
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
    },
    addSecretDone(){
      this.$refs["keyForm"].validate((valid) => {
        if(valid){
          const data = {
            id: this.product.id,
            pk: this.secret.key,
            ps: this.secret.value
          };
          updateObject('product', data).then(response => {
            if(response.code === 200){
              this.product.pk = this.secret.key;
              this.product.ps = this.secret.value;
              this.$modal.msgSuccess('保存成功');
              this.openSecretSelector =  false;
            }else{
              this.$modal.msgError("保存失败");
            }
          });
        }
      })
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

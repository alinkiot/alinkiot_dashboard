<template>
  <div class="app-container">
    <div class="product-title">{{product.name}}</div>
    <el-tabs v-model="activeName" class="detail-tabs" :before-leave="beforeTabLeave" @tab-click="handleTabClick">
      <el-tab-pane label="产品详情" name="baseInfo">
        <BaseInfo ref="baseInfo" :id="productId" @onload="onload" @protocol-saved="$refs.extendEditor && $refs.extendEditor.getExtend()"></BaseInfo>
        <ExtendEditor ref="extendEditor" table="product" :id="productId" />
      </el-tab-pane>
      <el-tab-pane label="功能定义" name="thingTab">
        <ThingEditor :product="product" :tabThing="tabThing" @updateThing="updateThing" />
      </el-tab-pane>
      <el-tab-pane label="控制指令" name="controlTab">
        <ControlEditor table="product" :id="productId" :thing-list="tabThing" />
      </el-tab-pane>
      <el-tab-pane label="Topic 列表" name="topicTab">
        <TopicEditor table="product" :id="productId" />
      </el-tab-pane>
      <!-- 不是真正的标签页：点击后跳到设备列表，并按当前产品过滤 -->
      <el-tab-pane name="deviceList">
        <span slot="label" class="tab-link">设备列表<i class="el-icon-top-right" /></span>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>
<script>
import { updateDetailTag } from "@/utils/detailTag";
import ImageUpload from "@/components/ImageUpload/index.vue";
import InputTableSelect from "@/components/InputTableSelect";
import ThingEditor from "./components/thingEditor";
import ExtendEditor from "./components/extendEditor";
import ControlEditor from "./components/controlEditor";
import TopicEditor from "./components/topicEditor";
import {updateObject} from "@/api/iot/table";
import BaseInfo from "@/views/iot/product/components/baseInfo.vue";

export default {
  name: "ProductEdit",
  dicts: [
    'sys_normal_disable',
    'iot_protocol_id',
    'iot_net_type',
    'iot_auto_register',
    'iot_node_type',
    'iot_product_mgr'
  ],
  components: {
    BaseInfo,
    InputTableSelect,
    ThingEditor,
    ExtendEditor,
    ControlEditor,
    TopicEditor,
    ImageUpload
  },
  data() {
    return {
      table: 'product',
      title: '产品新增',
      loading: true,
      productId: undefined,

      // 选中数组
      ids: [],
      product: { pk : '', ps : '', status : "0"},
      tabThing: [],
      activeName: 'baseInfo', // 当前页的名称,查询页面
      // 表单校验
      rules: {
        name: [
          {required: true, message: "产品名称不能为空", trigger: "blur"}
        ],
        protocol: [
          {required: true, message: "协议标识不能为空", trigger: "blur"}
        ],
        category: [
          {required: true, message: "产品面板不能为空", trigger: "blur"}
        ],
        nodeType: [
          {required: true, message: "设备类型不能为空", trigger: "blur"}
        ]
      }
    };
  },
  created() {
    this.productId = this.$route.query.id;
    // 支持从其他页面跳转时直接定位到指定 tab，如一型一密未设置时跳转到基本信息页
    if (this.$route.query.tab) {
      this.activeName = this.$route.query.tab;
    }
  },
  watch: {
    // 同一路径标签页被复用（keep-alive），切换产品时 query.id 变化需同步刷新
    '$route.query.id'(id) {
      if (id && this.$route.name === 'ProductEdit') this.productId = id;
    }
  },
  methods: {
    onload(product) {
      this.loading = false;
      this.product = product;
      this.updateTagTitle();
      this.tabThing = this.product.thing ? JSON.parse(this.product.thing) : [];
    },
    // 标签栏标题显示具体的产品名称，而不是统一的「产品详情」
    updateTagTitle() {
      if (!this.product || !this.product.name || this.$route.name !== 'ProductEdit') return;
      // 详情页固定使用「文档」图标，与产品列表菜单的图标区分
      updateDetailTag(this, this.product.name, 'iot/product/index', 'documentation');
    },
    handleTabClick(tab, event) {
    },
    // 「设备列表」只做跳转：拦下标签切换，留在原标签上，直接打开设备列表
    beforeTabLeave(name) {
      if (name !== 'deviceList') return true;
      if (this.$refs.baseInfo && this.$refs.baseInfo.goDeviceList && this.product && this.product.id) {
        this.$refs.baseInfo.goDeviceList();
      }
      return false;
    },
    updateThing: function(tabThing){
      if(this.product.id){
        const thing = JSON.stringify(tabThing);
        const data = {id: this.product.id, thing : thing};
        updateObject(this.table, data).then(response => {
          this.product.thing = thing;
          this.tabThing = tabThing;
          this.$modal.msgSuccess("物模型保存成功");
        })
      }else{
        this.$modal.msgError("请先保存产品");
      }
    }
  }
};
</script>
<style lang="scss" scoped>

::v-deep {
  .el-button--small.is-circle{
    padding : 4px;
  }
}

.tab-link i {
  margin-left: 2px;
  font-size: 12px;
}

.product-title {
  font-weight: 500;
  font-size: 21px;
  padding: 4px 0px 4px 0px;
}

@media (max-width: 767px) {
  .detail-tabs ::v-deep .el-tabs__nav-wrap {
    overflow-x: auto;
    overflow-y: hidden;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
  }

  .detail-tabs ::v-deep .el-tabs__nav-scroll {
    overflow: visible;
  }

  .detail-tabs ::v-deep .el-tabs__nav {
    display: flex;
    float: none;
    width: max-content;
  }

  .detail-tabs ::v-deep .el-tabs__item {
    flex: 0 0 auto;
    padding: 0 12px;
  }
}
</style>

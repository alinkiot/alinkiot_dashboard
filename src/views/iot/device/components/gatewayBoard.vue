<template>
  <div v-loading="loading">
    <el-card class="gateway-card" shadow="hover" v-if="gateway">
      <div slot="header" class="gateway-card__header">
        <span class="gateway-card__title">
          <svg-icon icon-class="gateway" class="gateway-card__icon" />
          {{ gateway.name }}
        </span>
        <el-button @click="goDevice" type="text" class="gateway-card__detail">详情<i class="icon-open-in-box"></i></el-button>
      </div>
      <el-descriptions :column="1" size="small" border>
        <el-descriptions-item label="从站地址">{{ gateway.subAddr || '-' }}</el-descriptions-item>
        <el-descriptions-item label="设备地址">{{ gateway.addr || '-' }}</el-descriptions-item>
        <el-descriptions-item label="所属产品">{{ productName || '-' }}</el-descriptions-item>
      </el-descriptions>
    </el-card>
    <el-empty description="未找到网关" v-else/>
  </div>
</template>
<script>
import { getGateway, getObject } from '@/api/iot/table'
import InputTableSelect from "@/components/InputTableSelect/index.vue";
import DeviceTable from "./deviceTable.vue"

export default {
  components: {
    DeviceTable,
    InputTableSelect
  },
  props: {
    device: {
      type: Object,
      default: function(){
        return undefined;
      }
    }
  },
  data() {
    return {
      loading: false,
      gateway: undefined,
      productName: ''
    };
  },
  created() {
    this.loading = true;
    getGateway(this.device.addr).then(device => {
      this.loading = false;
      this.gateway = device
      this.loadProductName(device);
    });
  },
  methods: {
    // 网关设备只有产品 id，另查产品名称
    loadProductName(device) {
      if (!device || !device.product) return;
      getObject('product', device.product).then(response => {
        const product = response && response.data;
        this.productName = product && !Array.isArray(product) ? product.name : '';
      }).catch(() => {});
    },
    goDevice() {
      let backURL = '/device/deviceEdit?id=' + this.device.id;
      let path = '/device/deviceEdit';
      const project = this.$route.params.project;
      if(project){
        path = '/' + project + path;
        backURL = '/'+ project + backURL;
      }
      this.$router.push({
        path: path,
        query: {id: this.gateway.id, redirect: backURL}
      });
    }
  }
};
</script>
<style lang="scss" scoped>

.gateway-card {
  width: 360px;
  border-radius: 8px;
  transition: box-shadow .2s ease;

  ::v-deep .el-card__header {
    padding: 12px 16px;
  }

  ::v-deep .el-card__body {
    padding: 16px;
  }
}

.gateway-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.gateway-card__title {
  font-weight: 500;
  font-size: 15px;
  display: flex;
  align-items: center;
}

.gateway-card__detail i {
  margin-left: 4px;
}

.gateway-card__icon {
  margin-right: 6px;
  color: #0071e3;
  font-size: 17px;
}

// 标签列固定为 4 个字宽：单元格是 border-box，左右内边距各 10px、边框各 1px
.gateway-card ::v-deep .el-descriptions-item__label.is-bordered-label {
  width: calc(4em + 22px);
  white-space: nowrap;
}

</style>

<style lang="scss">
.theme-dark,
.theme-dark-blue,
.theme-green {
  .gateway-card {
    .el-descriptions__body {
      background-color: transparent !important;
      color: rgba(255, 255, 255, 0.75) !important;
    }
    .el-descriptions-item__label.is-bordered-label {
      background: rgba(255, 255, 255, 0.05) !important;
      color: rgba(255, 255, 255, 0.5) !important;
    }
    .is-bordered .el-descriptions-item__cell {
      border-color: rgba(255, 255, 255, 0.08) !important;
    }
  }
}
</style>

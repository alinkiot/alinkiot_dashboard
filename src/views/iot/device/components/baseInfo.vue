<template>
  <div v-loading="loading">
    <el-row v-if="device" class="device-detail-info">
      <el-col :span="product ? 18 : 24" :xs="24" :sm="product ? 18 : 24" class="device-detail-fields">
        <TableShow
          title="基本信息"
          :columns="shownDeviceColumns"
          :item="device"
          :buttons="buttons"
          @click="onClick"
        />
        <TableShow
          title="产品信息"
          v-if="product"
          :columns="shownProductColumns"
          :item="productInfo"
          @click="onProductClick"
        />
        <ExtendEditor table="device" :id="id" :readonly="!canEditDevice" />
      </el-col>
      <el-col :span="6" :xs="24" :sm="6" class="device-product-image-col" :class="{'is-empty': !product.img}" v-if="product">
        <ImagePreview class="device-product-image" :src="product.img" :empty-text="canEditProduct ? '编辑产品图片' : '暂无产品图片'" @empty-click="canEditProduct && goProductEdit()"/>
      </el-col>
    </el-row>
    <el-empty description="找不到该设备" v-else/>
    <el-drawer
      title="编辑设备"
      :visible.sync="openEditDialog"
      direction="rtl" size="40%">
      <DeviceForm
        style="padding: 10px;"
        :device="device" @onUpdate="onUpdate"/>
    </el-drawer>
    <el-dialog title="设置设备密钥" :visible.sync="openSecretSelector" >
      <el-form ref="keyForm" status-icon :rules="keyFormRule" :model="secret" label-width="80px" prop="keyForm">
        <el-form-item label="设备Key" prop="key">
          <el-input v-model="secret.key" placeholder="请输入设备Key">
            <el-button @click="createKey" slot="append" type="text" icon="el-icon-refresh" circle></el-button>
          </el-input>
        </el-form-item>
        <el-form-item label="设备密钥" prop="secret">
          <el-input v-model="secret.value" placeholder="请输入设备密钥" :readonly="secretHidden">
            <el-button v-if="!secretHidden" @click="createSecret" slot="append" type="text" icon="el-icon-refresh" circle></el-button>
          </el-input>
        </el-form-item>
        <el-alert v-if="!secretHidden" title="警告:更新密钥会导致旧设备无法连接!" type="warning" :closable="false" style="margin-bottom:10px;"/>
        <el-form-item>
          <el-button  type="primary" @click="addDevSecretDone">更新</el-button>
        </el-form-item>
      </el-form>
    </el-dialog>
  </div>
</template>
<script>

import TableShow from "@/components/TableShow/index.vue";
import {getObject, queryDevStatus, updateObject} from "@/api/iot/table";
import DeviceForm from "@/views/iot/device/components/deviceForm.vue";
import {checkRegx, randomString} from "@/assets/js/iot";
import ExtendEditor from "@/views/iot/product/components/extendEditor.vue";
import {kickDevice} from "@/api/iot/system";
import {loadDeviceAuthRecord, isDeviceSecretHidden} from "@/views/iot/product/components/authSupport";
import {checkPermi} from "@/utils/permission";

export default {
  components: {
    ExtendEditor,
    DeviceForm,
    TableShow
  },
  dicts: [
    'sys_normal_disable',
    'iot_node_type',
    'iot_device_status',
    'iot_auto_register',
    'iot_product_mgr',
    'iot_protocol_id',
    'iot_auth_transport'
  ],
  props: {
    id: {
      type: [String, Number],
      default: undefined
    }
  },
  data() {
    return {
      loading: false,
      kicking: false,
      device_columns: [],
      product_columns: [],
      openSecretSelector: false,
      secretHidden: false,
      secret: { key : '', value : '' },
      device: undefined,
      product: undefined,
      authRecord: null,
      online: undefined,
      openEditDialog: false,
      buttons: [],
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
    this.device_columns = [
      {key: 'name', title: '设备名称', type: 'text'},
      {key: 'addr', title: '设备地址', type: 'text'},
      {key: 'online', title: '在线状态', type: 'dict', options: this.dict.type.iot_device_status},
      {key: 'lastOnline', title: '上线时间', type: 'datetime'},
      {key: 'status', title: '是否禁用', type: 'dict', options: this.dict.type.sys_normal_disable},
      {key: 'dk', title: '设备Key', type: 'text', click: { icon:'el-icon-refresh' }},
      {key: 'createTime', title: '创建时间', type: 'text'},
    ];
    this.product_columns = [
      {key: 'name', title: '产品名称', type: 'text', click: { icon:'icon-open-in-box' }},
      {key: 'autoRegister', title: '注册类型', type: 'dict', options: this.dict.type.iot_auto_register},
      {key: 'nodeType', title: '设备类型', type: 'dict', options: this.dict.type.iot_node_type, showLabel: true},
      {key: 'category', title: '产品面板', type: 'dict', options: this.dict.type.iot_product_mgr},
      {key: 'protocol', title: '协议标识', type: 'dict', options: this.dict.type.iot_protocol_id, showLabel: true}
    ];
    this.load();
  },
  computed: {
    authMode() {
      const m = this.authRecord && this.authRecord.authMode;
      return ['product_secret', 'device_secret', 'addr_only'].includes(m) ? m : '';
    },
    // 产品信息：协议标识、注册类型、通讯协议优先取设备行（设备实际用的授权记录），其次授权记录，最后回退产品上的旧值；都没有显示 --
    productInfo() {
      if (!this.product) return this.product;
      const dev = this.device || {};
      const rec = this.authRecord || {};
      const pick = key => [dev[key], rec[key], this.product[key]].find(v => v !== undefined && v !== null && v !== '');
      return {
        ...this.product,
        protocol: pick('protocol'),
        autoRegister: pick('autoRegister'),
        transport: pick('transport')
      };
    },
    shownProductColumns() {
      const cols = [];
      // 值为空（含无授权记录）时显示 --：dict 类型空值不显示 --，改为 text
      const fromRecord = ['protocol', 'autoRegister'];
      this.product_columns.forEach(raw => {
        const v = this.productInfo && this.productInfo[raw.key];
        const empty = v === undefined || v === null || v === '';
        const c = empty && fromRecord.includes(raw.key) ? {...raw, type: 'text'} : raw;
        cols.push(c);
        if (c.key === 'protocol') {
          cols.push({key: 'transport', title: '通讯协议', type: this.productInfo && this.productInfo.transport ? 'dict' : 'text',
            options: this.dict.type.iot_auth_transport, showLabel: true});
        }
      });
      return cols;
    },
    // 空图片占位只有在能编辑产品时才可点
    canEditDevice() {
      return checkPermi(['system:device:edit']);
    },
    canEditProduct() {
      return checkPermi(['system:product:edit']);
    },
    shownDeviceColumns() {
      const hide = this.authMode === 'addr_only' || this.authMode === 'product_secret';
      const canEdit = checkPermi(["system:device:edit"]);
      // 没有编辑权限时，设备 Key 后面的“重置密钥”入口也去掉
      return this.device_columns.filter(c => !(hide && c.key === 'dk')).map(c => (!canEdit && c.click ? { ...c, click: undefined } : c));
    }
  },
  methods: {
    onClick(column) {
      if(column.key === 'kickDevice'){
        this.handleKick(this.device);
      }else if(column.key === 'editDevice'){
        if (!checkPermi(["system:device:edit"])) return;
        this.openEditDialog = true;
      }else if(column.key === 'ds' || column.key === 'dk'){
        if (!checkPermi(["system:device:edit"])) return;
        // ds 被隐藏（缺失或 ***）时显示 *** 只读，保存不提交 ds
        this.secretHidden = isDeviceSecretHidden(this.device);
        this.secret = {
          key: this.device.dk,
          value: this.secretHidden ? '***' : this.device.ds
        }
        this.openSecretSelector = true;
      }
    },
    onProductClick(column) {
      if(column.key === 'name'){
        this.goProductEdit();
      }
    },
    // 跳转产品编辑页
    goProductEdit() {
      const project = this.$route.params.project;
      if(project){
        this.$router.push({
          path: '/'  + project + '/device/productEdit',
          query: {id: this.product.id}
        });
      }else{
        this.$router.push({
          path: '/device/productEdit',
          query: {id: this.product.id}
        });
      }
    },
    async handleKick(device) {
      if (this.kicking || !checkPermi(["system:device:kick"])) return;
      this.kicking = true;
      const kickBtn = this.buttons.find(btn => btn.key === 'kickDevice');
      try {
        try {
          await this.$modal.confirm('确认将设备“' + (device.name || device.addr) + '”下线吗？此操作将断开设备当前连接。');
        } catch (error) {
          if (error === "cancel" || error === "close") return;
          throw error;
        }
        if (kickBtn) kickBtn.loading = true;
        await kickDevice({addr: device.addr});
        this.$modal.msgSuccess("设备下线请求已发送");
        await this.getDeviceStatus();
      } catch (error) {
        this.$modal.msgError(error && error.message ? error.message : "设备下线或状态刷新失败");
      } finally {
        this.kicking = false;
        if (kickBtn) kickBtn.loading = false;
      }
    },
    createSecret: function(){
      this.secret.value = randomString(16);
    },
    createKey: function(){
      this.secret.key = randomString(8);
    },
    async getDeviceStatus() {
      const res = await queryDevStatus(this.device.addr);
      const data = res.data;
      if(data[0]){
        this.device.online = data[0].online;
        this.device.lastOnline = data[0].connectTime;
      }else{
        this.device.online = false;
        this.device.lastOnline = undefined
      }
      // 编辑需要 system:device:edit，没有时不显示编辑按钮
      this.buttons = checkPermi(["system:device:edit"]) ? [{icon: 'el-icon-edit-outline', key: 'editDevice', title:'编辑' }] : [];
      if(this.device.online && checkPermi(["system:device:kick"])){
        this.buttons.push({icon: 'el-icon-switch-button', key: 'kickDevice', title:'下线', type: 'danger', loading: false })
      }
      this.$emit('onload', {
        device: this.device,
        product: this.product
      });
    },
    load() {
      if(!this.id) return;
      this.loading = true;
      getObject('device', this.id).then(response => {
        const device = response.data;
        if(device.product){
          getObject('product', device.product).then(response => {
            this.product = response.data;
            this.device = device;
            this.authRecord = null;
            const target = device;
            loadDeviceAuthRecord(device, this.product).then(rec => {
              if (this.device === target) this.authRecord = rec;
            });
            this.getDeviceStatus();
            this.loading = false;
          })
        }
      }).catch(err => {
        this.loading = false;
      })
    },
    onUpdate(form) {
      this.load();
      this.openEditDialog = false;
    },
    addDevSecretDone(){
      this.$refs["keyForm"].validate((valid) => {
        if(valid){
          const data = {
            id: this.device.id,
            dk: this.secret.key
          };
          // 隐藏状态下不提交 ds（不能提交空串、undefined 或 ***）
          if (!this.secretHidden) data.ds = this.secret.value;
          updateObject('device', data).then(response => {
            if(response.code === 200){
              this.device.dk = this.secret.key;
              if (!this.secretHidden) this.device.ds = this.secret.value;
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
.device-product-image-col {
  text-align: center;
}

.device-product-image {
  width: 80%;
}

@media (max-width: 767px) {
  .device-detail-info {
    display: flex;
    flex-wrap: wrap;
  }

  .device-detail-fields,
  .device-product-image-col {
    width: 100%;
  }

  .device-product-image-col {
    order: -1;
    padding-bottom: 12px;
  }

  .device-product-image-col.is-empty {
    display: none;
  }

  .device-product-image {
    width: 70%;
    max-width: 240px;
  }
}
</style>

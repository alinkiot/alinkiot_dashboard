<template>
  <div>
    <el-row class="product-detail-info">
      <el-col :span="product ? 18 : 24" :xs="24" :sm="product ? 18 : 24" class="product-detail-fields">
        <TableShow
          title = '基本信息'
          v-if="product"
          :columns="shownColumns"
          :item="productView"
          @click="onClick"
          @tip-click="onTipClick"
          :buttons="shownButtons"
        />
        <!-- 扩展字段等后续区块放进同一左栏，右侧产品图片不会把它们顶到图片下方 -->
        <slot />
      </el-col>
      <el-col :span="6" :xs="24" :sm="6" v-if="product" class="product-image-col" :class="{'is-empty': !product.img}">
        <ImagePreview class="product-detail-image" :src="product.img" empty-text="编辑产品图片" @empty-click="openEditDialog = true"/>
      </el-col>
    </el-row>
    <el-dialog v-if="hasAuthKey" title="设置认证方式" :visible.sync="openAuthDialog" width="480px" custom-class="auth-mode-dialog" append-to-body>
      <el-radio-group v-model="authForm" class="auth-mode-group">
        <div v-for="o in authOptions" :key="o.value" class="auth-mode-item"
             :class="{'is-active': authForm === o.value}" @click="authForm = o.value">
          <el-radio :label="o.value">{{ o.label }}</el-radio>
          <div class="auth-mode-desc">{{ o.desc }}</div>
        </div>
      </el-radio-group>
      <div v-if="authForm === 'addr_only'" class="auth-risk-tip"><i class="el-icon-warning-outline"></i>{{ addrRiskTip }}</div>
      <div slot="footer">
        <el-button @click="openAuthDialog = false">取消</el-button>
        <el-button type="primary" :loading="authSaving" @click="saveAuthMode">保存</el-button>
      </div>
    </el-dialog>
    <!-- 没有登记配置编辑器的协议：只读说明 -->
    <el-dialog :title="tipDialogTitle" :visible.sync="tipDialogOpen" width="520px" append-to-body>
      <ProtocolHelp :html="tipContent" />
    </el-dialog>
    <!-- 已登记的协议：按注册表动态渲染各自的配置编辑器 -->
    <component
      :is="editorComp"
      v-if="product && editorComp"
      ref="protocolEditor"
      :product="product"
      :protocol-name="protocolName"
      :help-html="tipContent"
      @saved="onProtocolSaved" />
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
import ProtocolHelp from "@/views/iot/product/components/protocolHelp.vue";
import {findProtocol} from "@/views/iot/product/components/protocolRegistry";
import {checkRegx, randomString} from "@/assets/js/iot";

import {detectAuthRecords, AUTH_TABLE_LIVE} from "./authSupport";
import path from "path";
import {AUTH_OPTIONS, AUTH_EXCLUSIVE_TIP, AUTH_ADDR_RISK_TIP} from "./authModes";

export default {
  components: {
    ProductForm,
    ProtocolHelp,
    TableShow
  },
  dicts: [
    'sys_normal_disable',
    'iot_node_type',
    'iot_net_type',
    'iot_auto_register',
    'iot_product_mgr',
    'iot_protocol_id'
  ],
  props: {
    id: {
      type: [String, Number],
      default: undefined
    }
  },
  data() {
    return {
      product_columns: [],
      // 后端有 auth_device 且 AUTH_TABLE_LIVE 为 true（后端已改读新表）时为 true：认证/协议相关设置移到登录方式块，这里隐藏
      recordMode: false,
      // 探测到 auth_device 接口（有智云）时为 true：显示「设备授权 →」链接
      authApi: false,
      openAuthDialog: false,
      authSaving: false,
      authForm: 'product_secret',
      addrRiskTip: AUTH_ADDR_RISK_TIP,
      authOptions: AUTH_OPTIONS,
      openSecretSelector: false,
      secret: { key : '', value : '' },
      product: undefined,
      openEditDialog: false,
      tipDialogOpen: false,
      tipDialogTitle: '协议说明',
      tipContent: '',
      protocolName: '',
      editorComp: null,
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
        {key: 'autoRegister', title: '注册类型', type: 'dict', options: this.dict.type.iot_auto_register},
        {key: 'nodeType', title: '设备类型', type: 'dict', options: this.dict.type.iot_node_type, showLabel: true},
        {key: 'netType', title: '通讯方式', type: 'dict', options: this.dict.type.iot_net_type, showLabel: true},
        {key: 'pk', title: '产品Key', type: 'text', click: { icon:'el-icon-refresh' }},
        {key: 'category', title: '产品面板', type: 'dict', options: this.dict.type.iot_product_mgr},
        {key: 'protocol', title: '协议标识', type: 'dict', options: this.dict.type.iot_protocol_id, tip: true},
        {key: 'status', title: '是否禁用', type: 'dict', options: this.dict.type.sys_normal_disable},
        {key: 'doc', title: '帮助文档', type: 'href'}
      ];
    detectAuthRecords().then(ok => { this.authApi = ok; this.recordMode = ok && AUTH_TABLE_LIVE; });
    this.load();
  },
  computed: {
    // 空值视为未迁移的旧数据：按原样展示
    // 后端库没有 authMode 列时（如青云、青云2），产品对象不含该键：不渲染认证方式，也不提交 authMode
    hasAuthKey() {
      const p = this.product;
      return !this.recordMode && !!p && ["authMode", "auth_mode"].some(k => Object.prototype.hasOwnProperty.call(p, k));
    },
    authMode() {
      if (!this.hasAuthKey) return '';
      const m = this.product && (this.product.authMode ?? this.product.auth_mode);
      return this.authOptions.some(o => o.value === m) ? m : '';
    },
    shownButtons() {
      return this.authApi ? [...this.buttons, {key: 'goAuth', title: '设备授权 →'}] : this.buttons;
    },
    productView() {
      if (!this.product) return this.product;
      const opt = this.authOptions.find(o => o.value === this.authMode);
      return {...this.product, authModeLabel: opt ? opt.label : undefined};
    },
    shownColumns() {
      const hidePk = this.authMode === 'addr_only' || this.authMode === 'device_secret';
      const moved = ['autoRegister', 'pk', 'protocol'];
      const cols = this.product_columns.filter(c => !(hidePk && c.key === 'pk') && !(this.recordMode && moved.includes(c.key)));
      const auth = {key: 'authModeLabel', title: '认证方式', type: 'text', tip: true, click: {icon: 'el-icon-edit'}};
      if (!this.hasAuthKey) return cols;
      const i = cols.findIndex(c => c.key === 'pk');
      if (i >= 0) cols.splice(i, 0, auth); else cols.splice(Math.min(4, cols.length), 0, auth);
      return cols;
    }
  },
  watch: {
    id() {
      this.load();
    }
  },
  methods: {
    // 协议设置图标点击：登记过的协议打开各自的配置编辑器，其它协议显示只读说明
    onTipClick(column) {
      if (!this.product) return;
      if (column.key === 'authModeLabel') {
        this.tipContent = this.authHelp();
        this.tipDialogTitle = '认证方式说明';
        this.tipDialogOpen = true;
        return;
      }
      this.tipDialogTitle = '协议说明';
      const value = this.product.protocol;
      const { entry, hit } = findProtocol(value, column.options);
      this.protocolName = hit && hit.label ? hit.label : String(value);
      if (entry && this.product.id) {
        this.editorComp = entry.editor;
        this.tipContent = entry.help;
        this.$nextTick(() => this.$refs.protocolEditor.open());
        return;
      }
      this.tipContent = this.plainHelp(value, hit);
      this.tipDialogOpen = true;
    },
    // 认证方式说明：三种方式各一行，当前方式高亮；地址认证附风险提示
    authHelp() {
      const rows = this.authOptions.map(o => {
        const cur = o.value === this.authMode;
        const line = '<b>' + o.label + '：</b>' + o.desc + (cur ? '（当前）' : '');
        return '<p' + (cur ? ' style="color:#409eff;font-weight:bold"' : '') + '>' + line + '</p>';
      }).join('');
      const risk = this.authMode === 'addr_only'
        ? '<p style="color:#e6a23c"><i class="el-icon-warning-outline"></i> ' + this.addrRiskTip + '</p>' : '';
      return '<div class="protocol-tip">' + rows + '<p>' + AUTH_EXCLUSIVE_TIP + '</p>' + risk + '</div>';
    },
    // 未登记协议的说明：协议名称、标识，加上字典项的 remark
    plainHelp(value, hit) {
      const esc = str => String(str).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[c]);
      const remark = hit && hit.raw ? hit.raw.remark : '';
      return '<div class="protocol-tip protocol-tip__info">' +
        '<p><b>协议名称：</b>' + esc(this.protocolName) + '</p>' +
        '<p><b>协议标识：</b><code>' + esc(value === undefined || value === null ? '--' : value) + '</code></p>' +
        '<p><b>说明：</b></p></div>' +
        '<div class="protocol-tip"><p>' + (remark ? esc(remark) : '该协议暂无特别说明。') + '</p></div>';
    },
    onProtocolSaved() {
      this.load();
      this.$emit('protocol-saved');
    },
    onClick(column) {
      console.log(column);
      if(column.key === 'editProduct'){
        this.openEditDialog = true;
      }else if(column.key === 'goAuth'){
        this.goAuthPage();
      }else if(column.key === 'goDevices'){
        this.goDeviceList();
      }else if(column.key === 'authModeLabel'){
        this.authForm = this.authMode || 'product_secret';
        this.openAuthDialog = true;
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
    // 在侧边栏菜单里找设备授权页（组件 iot/auth/index），带上产品过滤条件跳转；菜单里没有时给出提示
    goAuthPage() {
      let hit;
      const walk = (routes, base) => {
        (routes || []).forEach(r => {
          const full = path.resolve(base, r.path || '');
          if (!hit && r.meta && r.meta.component === 'iot/auth/index') hit = full;
          if (r.children) walk(r.children, full);
        });
      };
      walk(this.$store.getters.sidebarRouters, '/');
      if (!hit) { this.$modal.msgWarning('没有设备授权菜单权限'); return; }
      this.$router.push({ path: hit, query: { productId: this.product.id } });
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
    saveAuthMode() {
      if (!this.hasAuthKey) return;
      this.authSaving = true;
      updateObject('product', {id: this.product.id, authMode: this.authForm}).then(response => {
        if (response.code === 200) {
          this.$modal.msgSuccess('保存成功');
          this.openAuthDialog = false;
          this.load();
        } else {
          this.$modal.msgError(response.msg || '保存失败');
        }
      }).finally(() => { this.authSaving = false; });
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
.auth-risk-tip {
  margin: 8px 0;
  font-size: 13px;
  color: #e6a23c;
  i { margin-right: 4px; }
}
.auth-mode-group {
  display: block;
  width: 100%;
}
.auth-mode-item {
  padding: 10px 14px;
  margin-bottom: 10px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  cursor: pointer;
  transition: border-color .2s, background-color .2s;
  &:hover { border-color: #c0c4cc; }
  &.is-active {
    border-color: #409eff;
    background-color: #ecf5ff;
  }
}
.auth-mode-desc {
  margin: 4px 0 0 24px;
  font-size: 12px;
  line-height: 1.6;
  color: #909399;
  white-space: normal;
  word-break: break-all;
}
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
<style lang="scss">
.auth-mode-dialog { max-width: 92vw; }
</style>

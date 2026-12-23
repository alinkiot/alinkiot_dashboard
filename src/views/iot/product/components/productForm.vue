<template>
  <div>
    <el-card shadow="never" v-if="!product" style="margin-bottom: 10px; border-width: 0px;">
      <el-steps :active="0" align-center finish-status="success" >
        <el-step title="步骤1" description="创建产品、定义物模型"></el-step>
        <el-step title="步骤2" description="创建设备，关联产品"></el-step>
        <el-step title="步骤3" description="连接上云、查看实时数据"></el-step>
      </el-steps>
    </el-card>
    <el-form ref="form" :model="form" :rules="rules" label-width="100px">
      <el-form-item label="产品名称" prop="name">
        <el-input v-model="form.name" placeholder="请输入产品名称"/>
      </el-form-item>
      <el-form-item label="设备类型" prop="nodeType">
        <el-radio-group v-model="form.nodeType" class="node-type-options">
          <el-radio
            v-for="dict in dict.type.iot_node_type"
            :key="dict.value"
            :label="dict.value"
            class="node-type-card"
          >
            <span class="node-type-option">
              <svg-icon
                v-if="dict.raw && dict.raw.cssClass"
                :icon-class="dict.raw.cssClass"
                class="node-type-option__icon"
              />
              <span>{{ dict.label }}</span>
            </span>
          </el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="产品面板" prop="category">
        <el-select v-model="form.category" placeholder="请选择产品面板">
          <el-option
            v-for="dict in dict.type.iot_product_mgr"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="协议标识" prop="protocol">
        <el-select v-model="form.protocol" placeholder="协议标识">
          <el-option
            v-for="dict in dict.type.iot_protocol_id"
            :key="dict.value"
            :label="`${dict.label}(${dict.value})`"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item prop="autoRegister">
        <span slot="label">注册类型
          <el-tooltip placement="top" :content="autoRegisterTip">
            <i class="el-icon-question label-tip"></i>
          </el-tooltip>
        </span>
        <el-select v-model="form.autoRegister" placeholder="请选择注册类型">
          <el-option
            v-for="dict in dict.type.iot_auto_register"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item v-if="authSupported" prop="authMode">
        <span slot="label">认证方式
          <el-tooltip placement="top" popper-class="auth-tip-popper">
            <div slot="content" class="auth-tip">
              <div v-for="o in authOptions" :key="o.value"><b>{{ o.label }}：</b>{{ o.desc }}</div>
              <div>{{ authExclusiveTip }}</div>
            </div>
            <i class="el-icon-question label-tip"></i>
          </el-tooltip>
        </span>
        <el-select v-model="form.authMode" placeholder="请选择认证方式">
          <el-option v-for="o in authOptions" :key="o.value" :label="o.label" :value="o.value"/>
        </el-select>
        <div v-if="form.authMode === 'addr_only'" class="auth-risk-tip"><i class="el-icon-warning-outline"></i>{{ addrRiskTip }}</div>
      </el-form-item>
      <el-form-item label="通讯方式" prop="netType">
        <el-select v-model="form.netType" placeholder="请选择通讯方式">
          <el-option
            v-for="dict in dict.type.iot_net_type"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="产品图片" prop="img">
        <ImageUpload :limit=1 @input="handleFile" :value="form.img"/>
      </el-form-item>
      <el-form-item label="说明链接" prop="doc">
        <el-input v-model="form.doc" placeholder="请输入该设备说明文档"/>
      </el-form-item>
      <el-form-item v-if="scopeSupported" label="共享范围" prop="scope">
        <el-radio-group v-model="form.scope" :disabled="!scopeEditable">
          <el-radio label="private">私有</el-radio>
          <el-radio label="public">公共</el-radio>
        </el-radio-group>
        <div class="scope-tip">{{ scopeEditable ? '公共产品所有人可见、可克隆，但只有你和管理员可以修改。' : '只有产品所有者或管理员可以修改共享范围。' }}</div>
      </el-form-item>
      <el-form-item label="是否禁用" prop="status">
        <el-radio-group v-model="form.status">
          <el-radio
            v-for="dict in dict.type.sys_normal_disable"
            :key="dict.value"
            :label="dict.value"
          >{{ dict.label }}
          </el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item>
        <el-button size="mini" type="primary" :loading="loading" @click="submitForm">保存</el-button>
        <el-button size="mini" @click="handleCancel">取消</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>
<script>
import {AUTH_OPTIONS, AUTH_EXCLUSIVE_TIP, AUTH_ADDR_RISK_TIP} from "./authModes";
import ImageUpload from "@/components/ImageUpload/index.vue";
import InputTableSelect from "@/components/InputTableSelect";
import {createObject, updateObject, getObject, queryObject} from "@/api/iot/table";
import {hasScopeKey, canChangeScope} from "./productShare";

const hasAuthKey = o => !!o && ["authMode", "auth_mode"].some(k => Object.prototype.hasOwnProperty.call(o, k));
// 新建时无产品对象：探测一次后端是否支持 authMode 列（青云旧服务无此列），结果缓存
let authSupportPromise = null;
function detectAuthSupport() {
  if (!authSupportPromise) {
    authSupportPromise = queryObject('product', {pageNum: 1, pageSize: 1})
      .then(res => !!(res && res.rows && res.rows.length && hasAuthKey(res.rows[0])))
      .catch(() => { authSupportPromise = null; return false; });
  }
  return authSupportPromise;
}

// 同 authMode：新建时探测后端是否有 scope 列（青云、青云2 没有），结果缓存
let scopeSupportPromise = null;
function detectScopeSupport() {
  if (!scopeSupportPromise) {
    scopeSupportPromise = queryObject('product', {pageNum: 1, pageSize: 1})
      .then(res => !!(res && res.rows && res.rows.length && hasScopeKey(res.rows[0])))
      .catch(() => { scopeSupportPromise = null; return false; });
  }
  return scopeSupportPromise;
}

export default {
  name: "ProductEdit",
  props: {
    product: {
      type: Object,
      default: function (){ return undefined; }
    }
  },
  dicts: [
    'sys_normal_disable',
    'iot_protocol_id',
    'iot_net_type',
    'iot_auto_register',
    'iot_node_type',
    'iot_product_mgr'
  ],
  components: {
    InputTableSelect,
    ImageUpload
  },
  data() {
    return {
      form: { status : '0', nodeType: 'device' },
      // 记录哪些字段的值是“子设备默认值”自动设置的，仅当仍是自动值时才会被还原
      autoApplied: { authMode: false, autoRegister: null },
      loading: false,
      authSupported: false,
      scopeSupported: false,
      authOptions: AUTH_OPTIONS,
      addrRiskTip: AUTH_ADDR_RISK_TIP,
      authExclusiveTip: AUTH_EXCLUSIVE_TIP,
      // 表单校验
      rules: {
        name: [
          {required: true, message: "产品名称不能为空", trigger: "blur"}
        ],
        autoRegister: [
          {required: true, message: "注册类型不能为空", trigger: "blur"}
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
  computed: {
    scopeEditable() {
      return canChangeScope(this.product);
    },
    autoRegisterTip() {
      const base = '决定未在平台建档的设备首次连接时是否自动创建（以所选项含义为准）';
      const opt = (this.dict.type.iot_auto_register || []).find(d => d.value === this.form.autoRegister);
      const remark = opt && opt.raw && opt.raw.remark;
      return remark ? `${base}。${opt.label}：${remark}` : base;
    }
  },
  watch: {
    'form.nodeType'() {
      this.applyNodeTypeDefaults();
    },
    authSupported() {
      this.applyNodeTypeDefaults();
    },
    'dict.type.iot_auto_register': {
      handler(options) {
        if (!this.product && this.isEmptyAutoRegister() && options && options.length) {
          this.form.autoRegister = options[0].value;
        }
      }
    },
    'dict.type.iot_product_mgr': {
      handler() {
        if (!this.product) {
          this.setDefaultCategory();
        }
      }
    }
  },
  created() {
    if(this.product){
      this.form = {
        id: this.product.id,
        name: this.product.name,
        nodeType: this.product.nodeType,
        category: this.product.category,
        protocol: this.product.protocol,
        autoRegister: this.product.autoRegister,
        netType: this.product.netType,
        doc : this.product.doc,
        status: this.product.status,
        img: this.product.img
      }
      if (hasScopeKey(this.product)) {
        this.scopeSupported = true;
        this.form.scope = this.product.scope || 'private';
      }
      if (hasAuthKey(this.product)) {
        this.authSupported = true;
        this.form.authMode = this.product.authMode ?? this.product.auth_mode ?? 'product_secret';
      }
    } else {
      detectAuthSupport().then(ok => {
        this.authSupported = ok;
        if (ok && !this.form.authMode) this.$set(this.form, 'authMode', 'product_secret');
      });
      detectScopeSupport().then(ok => {
        this.scopeSupported = ok;
        if (ok && !this.form.scope) this.$set(this.form, 'scope', 'private');
      });
      this.setDefaultAutoRegister();
      this.setDefaultCategory();
    }
  },
  methods: {
    // 找到“手动注册”选项：优先按 label 含“手动”；唯一匹配才采用，否则再按 remark/value 判断
    findManualRegisterOption() {
      const options = this.dict.type.iot_auto_register || [];
      const uniq = list => (list.length === 1 ? list[0] : null);
      return uniq(options.filter(d => (d.label || '').includes('手动')))
        || uniq(options.filter(d => ((d.raw && d.raw.remark) || '').includes('手动')))
        || uniq(options.filter(d => ['manual', 'hand'].includes(String(d.value).toLowerCase())));
    },
    // 仅新建模式：设备类型为子设备时默认 地址认证 + 手动注册；切回其他类型时，若值仍是自动设置的则还原
    applyNodeTypeDefaults() {
      if (this.product) return;
      const applied = this.autoApplied;
      if (this.form.nodeType === 'children') {
        if (this.authSupported && !applied.authMode && this.form.authMode !== 'addr_only') {
          this.$set(this.form, 'authMode', 'addr_only');
          applied.authMode = true;
        }
        if (applied.autoRegister === null) {
          const opt = this.findManualRegisterOption();
          if (opt && this.form.autoRegister !== opt.value) {
            this.form.autoRegister = opt.value;
            applied.autoRegister = opt.value;
          }
        }
      } else {
        if (applied.authMode) {
          if (this.form.authMode === 'addr_only') this.$set(this.form, 'authMode', 'product_secret');
          applied.authMode = false;
        }
        if (applied.autoRegister !== null) {
          const options = this.dict.type.iot_auto_register;
          if (this.form.autoRegister === applied.autoRegister && options && options.length) {
            this.form.autoRegister = options[0].value;
          }
          applied.autoRegister = null;
        }
      }
    },
    isEmptyAutoRegister() {
      return this.form.autoRegister === undefined || this.form.autoRegister === null || this.form.autoRegister === '';
    },
    setDefaultAutoRegister() {
      const options = this.dict.type.iot_auto_register;
      if (this.isEmptyAutoRegister() && options && options.length) {
        this.form.autoRegister = options[0].value;
      }
    },
    isEmptyCategory() {
      return this.form.category === undefined || this.form.category === null || this.form.category === '';
    },
    setDefaultCategory() {
      const options = this.dict.type.iot_product_mgr;
      const defaultPanel = options && options.find(item => item.value === 'default');
      if (this.isEmptyCategory() && defaultPanel) {
        this.$set(this.form, 'category', defaultPanel.value);
      }
    },
    reset() {
      this.autoApplied = { authMode: false, autoRegister: null };
      this.form = { status : '0', nodeType: 'device' };
      if (this.authSupported) this.$set(this.form, 'authMode', 'product_secret');
      if (this.scopeSupported) this.$set(this.form, 'scope', 'private');
      this.setDefaultAutoRegister();
      this.setDefaultCategory();
    },
    addDict(dictType) {
      // 新开标签页管理字典，避免离开当前抽屉导致正在编辑的表单内容丢失
      const routeData = this.$router.resolve({
        path: '/system/dict-data/index/' + dictType
      });
      window.open(routeData.href, '_blank');
    },
    handleFile(path) {
      this.form.img = path;
    },
    handleCancel() {
      this.$emit('onCancel');
    },
    /** 提交按钮 */
    submitForm: function () {
      this.$refs["form"].validate(valid => {
        if (valid) {
          if (!this.authSupported) this.$delete(this.form, 'authMode');
          if (!this.scopeSupported || !this.scopeEditable) this.$delete(this.form, 'scope');
          this.loading = true;
          if (this.product) {
            updateObject('product', this.form).then(response => {
              this.$modal.msgSuccess("修改成功");
              this.$emit('onUpdate', this.form);
            }).finally(() => {
              this.loading = false;
            });
          } else {
            createObject('product', this.form).then(response => {
              this.$modal.msgSuccess("新增成功");
              this.$emit('onCreate', this.form);
              this.reset();
            }).finally(() => {
              this.loading = false;
            });
          }
        }
      });
    }
  }
};
</script>
<style lang="scss" scoped>

.label-tip {
  margin-left: 2px;
  color: #909399;
  cursor: pointer;
}

.scope-tip {
  font-size: 12px;
  line-height: 1.5;
  color: #909399;
}

.auth-risk-tip {
  font-size: 13px;
  line-height: 1.5;
  color: #e6a23c;
  i { margin-right: 4px; }
}

::v-deep {
  .el-button--small.is-circle{
    padding : 4px;
  }
}

.node-type-option {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-width: 112px;
  min-height: 72px;
  flex-direction: column;
  font-size: 13px;
  font-weight: 500;
}

.node-type-option__icon {
  font-size: 24px;
  vertical-align: middle;
}

.node-type-options {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;

  ::v-deep .node-type-card {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: auto;
    margin: 0;
    padding: 0;

    .el-radio__input {
      display: none;
    }

    .el-radio__label {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 10px;
      border: 1px solid rgba(127, 127, 127, 0.24);
      border-radius: 8px;
      color: inherit;
      line-height: normal;
      transition: border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease;
    }

    &:hover .el-radio__label {
      border-color: #0071e3;
    }

    &.is-checked .el-radio__label {
      border-color: #0071e3;
      background: rgba(64, 158, 255, 0.08);
      box-shadow: 0 0 0 1px rgba(64, 158, 255, 0.14);
      color: #0071e3;
    }
  }
}
</style>
<style lang="scss">
.auth-tip-popper { max-width: 320px; }
.auth-tip div { line-height: 1.7; margin-bottom: 4px; word-break: break-all; }
.auth-tip div:last-child { margin-bottom: 0; }
</style>

<template>
  <div v-if="supported && productId" class="auth-records">
    <el-alert v-if="!live" class="auth-live-tip" type="warning" show-icon :closable="false"
              title="联调中：此处修改暂不影响设备登录，实际生效的仍是产品基本信息里的认证方式、密钥和协议配置。" />
    <TableShow
      v-for="r in views"
      :key="r.id"
      :title="r.title"
      :columns="r.columns"
      :item="r.item"
      :buttons="r.buttons"
      @click="c => onClick(c, r.rec)"
      @tip-click="c => onTipClick(c, r.rec)"
    />
    <TableShow v-if="!views.length" title="登录方式" :columns="[]" :buttons="readonly ? [] : addButtons" @click="onClick" />
    <div v-else-if="!hasMine && !readonly" class="auth-add-row">
      <el-button size="small" icon="el-icon-plus" @click="openForm()">添加登录方式</el-button>
    </div>

    <el-drawer :title="form.id ? '编辑登录方式' : '添加登录方式'" :visible.sync="formOpen" direction="rtl"
               :size="isMobile ? '92%' : '480px'" append-to-body :wrapper-closable="false">
      <el-form ref="form" :model="form" :rules="rules" label-width="90px" class="auth-form">
        <el-form-item label="认证方式" prop="authMode">
          <el-radio-group v-model="form.authMode" class="auth-mode-group">
            <div v-for="o in authOptions" :key="o.value" class="auth-mode-item"
                 :class="{'is-active': form.authMode === o.value}" @click="form.authMode = o.value">
              <el-radio :label="o.value">{{ o.label }}</el-radio>
              <div class="auth-mode-desc">{{ o.desc }}</div>
            </div>
          </el-radio-group>
          <div v-if="form.authMode === 'addr_only'" class="auth-risk-tip"><i class="el-icon-warning-outline"></i>{{ addrRiskTip }}</div>
        </el-form-item>
        <el-form-item label="协议标识" prop="protocol">
          <el-select v-model="form.protocol" placeholder="协议标识" style="width:100%">
            <el-option v-for="d in dict.type.iot_protocol_id" :key="d.value" :label="`${d.label}(${d.value})`" :value="d.value" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="transportSupported" label="通讯协议" prop="transport">
          <el-select v-model="form.transport" clearable placeholder="通讯协议" style="width:100%">
            <el-option v-for="d in dict.type.iot_auth_transport" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="注册类型" prop="autoRegister">
          <el-select v-model="form.autoRegister" placeholder="请选择注册类型" style="width:100%">
            <el-option v-for="d in dict.type.iot_auto_register" :key="d.value" :label="d.label" :value="d.value" />
          </el-select>
        </el-form-item>
        <template v-if="form.authMode === 'product_secret'">
          <el-form-item label="产品Key" prop="pk">
            <el-input v-model="form.pk" placeholder="8位字母数字">
              <el-button slot="append" icon="el-icon-refresh" @click="form.pk = randomString(8)" />
            </el-input>
          </el-form-item>
          <el-form-item label="产品密钥" prop="ps">
            <el-input v-model="form.ps" placeholder="16位字母数字">
              <el-button slot="append" icon="el-icon-refresh" @click="form.ps = randomString(16)" />
            </el-input>
          </el-form-item>
          <el-alert v-if="form.id" title="警告:更新密钥会导致旧设备无法连接!" type="warning" :closable="false" />
        </template>
        <div v-else class="auth-hint">{{ keyHint(form.authMode) }}</div>
        <el-form-item label="标注" prop="name">
          <el-input v-model="form.name" maxlength="64" placeholder="如：生产环境、测试设备" />
        </el-form-item>
      </el-form>
      <div class="auth-form-footer">
        <el-button @click="formOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </div>
    </el-drawer>

    <el-dialog title="设置产品密钥" :visible.sync="secretOpen" width="480px" append-to-body custom-class="auth-dialog">
      <el-form ref="keyForm" status-icon :rules="keyRules" :model="secret" label-width="80px">
        <el-form-item label="产品Key" prop="key">
          <el-input v-model="secret.key" placeholder="请输入产品Key">
            <el-button slot="append" icon="el-icon-refresh" @click="secret.key = randomString(8)" />
          </el-input>
        </el-form-item>
        <el-form-item label="产品密钥" prop="value">
          <el-input v-model="secret.value" placeholder="请输入产品密钥">
            <el-button slot="append" icon="el-icon-refresh" @click="secret.value = randomString(16)" />
          </el-input>
        </el-form-item>
        <el-alert title="警告:更新密钥会导致旧设备无法连接!" type="warning" :closable="false" style="margin-bottom:10px;"/>
        <el-form-item>
          <el-button type="primary" :loading="saving" @click="saveSecret">更新</el-button>
        </el-form-item>
      </el-form>
    </el-dialog>

    <el-dialog :title="tipTitle" :visible.sync="tipOpen" width="520px" append-to-body custom-class="auth-dialog">
      <ProtocolHelp :html="tipContent" />
    </el-dialog>

    <component
      :is="editorComp"
      v-if="product && editorComp"
      ref="protocolEditor"
      :product="product"
      :protocol-name="protocolName"
      :help-html="tipContent"
      v-bind="editorProps"
      @saved="load" />
  </div>
</template>
<script>
import TableShow from '@/components/TableShow/index.vue';
import ProtocolHelp from './protocolHelp.vue';
import ProtocolConfigEditor from './protocolConfigEditor.vue';
import { findProtocol } from './protocolRegistry';
import { AUTH_OPTIONS, AUTH_EXCLUSIVE_TIP, AUTH_ADDR_RISK_TIP } from './authModes';
import { AUTH_TABLE, AUTH_TABLE_LIVE, detectAuthRecords, parseAuthConfig, readPkPs, buildFormBody, buildSecretBody, createAuth, updateAuth, deleteAuth, authErrorMessage } from './authSupport';
import { queryObject } from '@/api/iot/table';
import { checkRegx, randomString } from '@/assets/js/iot';

// 产品「登录方式」块：列出当前用户在该产品下的 auth_device 记录（一人一产品一条）。
// 后端没有 auth_device 表/接口时整块不渲染，并通过 supported 事件告知父组件。
export default {
  name: 'AuthRecords',
  dicts: ['iot_protocol_id', 'iot_auto_register', 'iot_auth_transport'],
  components: { TableShow, ProtocolHelp },
  props: {
    product: { type: Object, default: undefined },
    readonly: { type: Boolean, default: false }
  },
  data() {
    return {
      supported: false,
      live: AUTH_TABLE_LIVE,
      rows: [],
      authOptions: AUTH_OPTIONS,
      addrRiskTip: AUTH_ADDR_RISK_TIP,
      formOpen: false,
      saving: false,
      form: this.emptyForm(),
      secretOpen: false,
      secret: { id: undefined, key: '', value: '' },
      tipOpen: false,
      tipTitle: '',
      tipContent: '',
      protocolName: '',
      editorComp: null,
      editorProps: {},
      isMobile: window.innerWidth < 768,
      addButtons: [{ key: 'add', icon: 'el-icon-plus', title: '添加登录方式' }],
      rules: {
        authMode: [{ required: true, message: '请选择认证方式', trigger: 'change' }],
        protocol: [{ required: true, message: '协议标识不能为空', trigger: 'change' }],
        autoRegister: [{ required: true, message: '请选择注册类型', trigger: 'change' }],
        pk: [{ required: true, len: 8, validator: checkRegx, message: '只能大小写字母，数字组成的8位字符串', trigger: 'blur' }],
        ps: [{ required: true, len: 16, validator: checkRegx, message: '只能大小写字母，数字组成的16位字符串', trigger: 'blur' }]
      },
      keyRules: {
        key: [{ required: true, len: 8, validator: checkRegx, message: '只能大小写字母，数字组成的8位字符串', trigger: 'blur' }],
        value: [{ required: true, len: 16, validator: checkRegx, message: '只能大小写字母，数字组成的16位字符串', trigger: 'blur' }]
      }
    };
  },
  computed: {
    productId() {
      return this.product && this.product.id;
    },
    // 当前用户自己的记录。后端对普通用户已按 owner 过滤；管理员能看到所有人的，这里按 owner 区分
    // 当前用户自己的记录。后端对普通用户已按 owner 过滤；管理员能看到所有人的，这里按 owner 区分
    mine() {
      const u = this.$store && this.$store.state && this.$store.state.user;
      // owner 可能是数字或字符串，也可能是用户名；统一转字符串比较
      const ids = u ? [u.id, u.name].filter(v => v !== undefined && v !== null && v !== '').map(String) : [];
      const own = this.rows.filter(r => ids.includes(String(r.owner)));
      if (own.length) return own;
      // 兜底：该产品下只有一条记录时视为当前用户的（避免用户信息未就绪或 owner 字段类型不一致时误显示「添加」）
      if (this.rows.length === 1) return this.rows;
      // 普通用户的列表已由服务端按 owner 过滤，全是自己的；只有管理员会看到别人的多条记录
      const roles = (u && u.roles) || [];
      const isAdmin = roles.includes('admin') || ((u && u.permissions) || []).includes('*:*:*');
      return isAdmin ? [] : this.rows;
    },
    // 后端没有 transport 列时记录里没有该键：整列和表单项都隐藏。
    // 新增时：已有记录则看记录是否带该键；还没有记录无法判断，显示（后端忽略时无副作用）。
    transportSupported() {
      if (this.form.id) return this.form.hasTransport;
      return !this.rows.length || this.rows.some(r => 'transport' in r);
    },
    hasMine() {
      return this.mine.length > 0;
    },
    views() {
      const protoOpts = this.dict.type.iot_protocol_id;
      const regOpts = this.dict.type.iot_auto_register;
      const transOpts = this.dict.type.iot_auth_transport || [];
      return this.rows.map(rec => {
        const opt = this.authOptions.find(o => o.value === rec.authMode);
        const isMine = this.mine.includes(rec);
        const item = {
          ...rec,
          authModeLabel: opt ? opt.label : rec.authMode,
          pk: readPkPs(rec).pk
        };
        if ('transport' in rec) {
          const t = rec.transport;
          const hit = transOpts.find(o => String(o.value) === String(t));
          // 字典里没有的值显示原值，空值留空（表格显示 --）
          item.transportLabel = t === '' || t === null || t === undefined ? undefined : (hit ? hit.label : t);
        }
        const columns = [
          { key: 'authModeLabel', title: '认证方式', type: 'text', tip: true },
          { key: 'protocol', title: '协议标识', type: 'dict', options: protoOpts, tip: true },
          ...('transport' in rec ? [{ key: 'transportLabel', title: '通讯协议', type: 'text' }] : []),
          { key: 'autoRegister', title: '注册类型', type: 'dict', options: regOpts }
        ];
        if (rec.authMode === 'product_secret') {
          columns.push({
            key: 'pk', title: '产品Key', type: 'text', click: this.readonly ? undefined : { icon: 'el-icon-edit' }
          });
        } else {
          columns.push({ key: 'keyHint', title: '密钥', type: 'text' });
          item.keyHint = this.keyHint(rec.authMode);
        }
        columns.push({ key: 'name', title: '标注', type: 'text' });
        const title = isMine || this.rows.length === 1 ? '登录方式' : '登录方式（用户 ' + rec.owner + '）';
        return {
          id: rec.id, rec, item, columns, title,
          buttons: this.readonly ? [] : [
            { icon: 'el-icon-edit-outline', key: 'edit', title: '编辑' },
            { icon: 'el-icon-delete', key: 'del', title: '删除', type: 'danger' }
          ]
        };
      });
    }
  },
  watch: {
    productId() { this.load(); }
  },
  created() {
    detectAuthRecords().then(ok => {
      this.supported = ok;
      this.$emit('supported', ok);
      if (ok) this.load();
    });
  },
  methods: {
    randomString,
    emptyForm() {
      return { id: undefined, name: '', authMode: 'product_secret', protocol: undefined, autoRegister: undefined, transport: undefined, hasTransport: true, origTransport: undefined, pk: '', ps: '' };
    },
    keyHint(mode) {
      return mode === 'device_secret' ? '一机一密：每台设备使用自己的 dk/ds，无需产品密钥。'
        : mode === 'addr_only' ? '地址认证：设备凭设备地址登录，无需密钥。' : '';
    },
    load() {
      if (!this.supported || !this.productId) { this.rows = []; return Promise.resolve(); }
      return queryObject(AUTH_TABLE, { productId: this.productId, pageNum: 1, pageSize: 50 }).then(res => {
        this.rows = ((res && res.rows) || []).filter(r => String(r.productId) === String(this.productId));
      }).catch(() => {});
    },
    onClick(column, rec) {
      if (column.key === 'add') return this.openForm();
      if (column.key === 'edit') return this.openForm(rec);
      if (column.key === 'del') return this.remove(rec);
      if (column.key === 'pk') return this.openSecret(rec);
    },
    onTipClick(column, rec) {
      if (column.key === 'authModeLabel') {
        const rows = this.authOptions.map(o => {
          const cur = o.value === rec.authMode;
          return '<p' + (cur ? ' style="color:#409eff;font-weight:bold"' : '') + '><b>' + o.label + '：</b>' + o.desc + (cur ? '（当前）' : '') + '</p>';
        }).join('');
        const risk = rec.authMode === 'addr_only' ? '<p style="color:#e6a23c"><i class="el-icon-warning-outline"></i> ' + this.addrRiskTip + '</p>' : '';
        this.tipContent = '<div class="protocol-tip">' + rows + '<p>' + AUTH_EXCLUSIVE_TIP + '</p>' + risk + '</div>';
        this.tipTitle = '认证方式说明';
        this.tipOpen = true;
        return;
      }
      // 协议标识：登记过的协议打开配置编辑器，其它显示只读说明
      this.tipTitle = '协议说明';
      const { entry, hit } = findProtocol(rec.protocol, column.options);
      this.protocolName = hit && hit.label ? hit.label : String(rec.protocol);
      if (entry && this.product && this.product.id) {
        this.editorComp = entry.editor;
        this.tipContent = entry.help;
        // 转换配置编辑器改读写这条记录的 protocolConfig；其它编辑器（Modbus）仍写产品物模型
        this.editorProps = entry.editor === ProtocolConfigEditor ? { recordTable: AUTH_TABLE, recordId: rec.id } : {};
        this.$nextTick(() => this.$refs.protocolEditor.open());
        return;
      }
      const remark = hit && hit.raw ? hit.raw.remark : '';
      const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
      this.tipContent = '<div class="protocol-tip protocol-tip__info"><p><b>协议名称：</b>' + esc(this.protocolName) +
        '</p><p><b>协议标识：</b><code>' + esc(rec.protocol === undefined || rec.protocol === null ? '--' : rec.protocol) +
        '</code></p><p><b>说明：</b></p></div><div class="protocol-tip"><p>' + (remark ? esc(remark) : '该协议暂无特别说明。') + '</p></div>';
      this.tipOpen = true;
    },
    defaultOption(list, preferred) {
      if (preferred !== undefined && preferred !== null && preferred !== '') return preferred;
      return list && list.length ? list[0].value : undefined;
    },
    openForm(rec) {
      if (rec) {
        const { pk, ps } = readPkPs(rec);
        this.form = {
          id: rec.id, name: rec.name || '', authMode: rec.authMode || 'product_secret',
          protocol: rec.protocol, autoRegister: rec.autoRegister,
          hasTransport: 'transport' in rec, transport: rec.transport || undefined, origTransport: rec.transport || undefined,
          pk, ps
        };
      } else {
        const p = this.product || {};
        this.form = {
          ...this.emptyForm(),
          protocol: this.defaultOption(this.dict.type.iot_protocol_id, p.protocol),
          autoRegister: this.defaultOption(this.dict.type.iot_auto_register, p.autoRegister),
          pk: randomString(8), ps: randomString(16)
        };
      }
      this.formOpen = true;
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate());
    },
    submit() {
      this.$refs.form.validate(valid => {
        if (!valid) return;
        const f = this.form;
        const data = buildFormBody(f, this.transportSupported);
        this.saving = true;
        const req = f.id
          ? updateAuth({ ...data, id: f.id })
          : createAuth({ ...data, productId: this.productId });
        req.then(() => {
          this.$modal.msgSuccess('保存成功');
          this.formOpen = false;
          return this.load();
        }).catch(e => this.onWriteError(e, true)).finally(() => { this.saving = false; });
      });
    },
    openSecret(rec) {
      const { pk, ps } = readPkPs(rec);
      this.secret = { id: rec.id, key: pk, value: ps, orig: { pk, ps } };
      this.secretOpen = true;
      this.$nextTick(() => this.$refs.keyForm && this.$refs.keyForm.clearValidate());
    },
    saveSecret() {
      this.$refs.keyForm.validate(valid => {
        if (!valid) return;
        const body = buildSecretBody(this.secret.id, this.secret.orig, this.secret.key, this.secret.value);
        if (!body) { this.secretOpen = false; return; }
        this.saving = true;
        updateAuth(body)
          .then(() => {
            this.$modal.msgSuccess('保存成功');
            this.secretOpen = false;
            return this.load();
          }).catch(e => this.onWriteError(e, false)).finally(() => { this.saving = false; });
      });
    },
    // 唯一键冲突翻译成中文提示；已有登录方式时关闭表单并刷新列表，让「编辑」按钮出现
    onWriteError(e, closeForm) {
      const { msg, duplicateOwner } = authErrorMessage(e);
      this.$modal.msgError(msg);
      if (duplicateOwner) {
        if (closeForm) this.formOpen = false;
        return this.load();
      }
    },
    remove(rec) {
      this.$modal.confirm('确认删除登录方式「' + (rec.name || rec.id) + '」？删除后使用它接入的设备将无法登录。').then(() => {
        return deleteAuth(rec.id).catch(e => { this.$modal.msgError(authErrorMessage(e).msg); throw e; });
      }).then(() => {
        this.$modal.msgSuccess('删除成功');
        return this.load();
      }).catch(() => {});
    }
  }
};
</script>
<style lang="scss" scoped>
.auth-live-tip { margin-bottom: 10px; }
.auth-add-row { margin: 0 0 12px; }
.auth-form { padding: 0 20px; }
.auth-form-footer { padding: 10px 20px; text-align: right; }
.auth-hint { margin: 0 0 10px 90px; font-size: 13px; color: #909399; }
.auth-risk-tip { margin: 8px 0; font-size: 13px; color: #e6a23c; line-height: 1.5; i { margin-right: 4px; } }
.auth-mode-group { display: block; width: 100%; }
.auth-mode-item {
  padding: 10px 14px; margin-bottom: 10px; border: 1px solid #dcdfe6; border-radius: 4px; cursor: pointer;
  line-height: 1.5; transition: border-color .2s, background-color .2s;
  &:hover { border-color: #c0c4cc; }
  &.is-active { border-color: #409eff; background-color: #ecf5ff; }
}
.auth-mode-desc { margin: 4px 0 0 24px; font-size: 12px; line-height: 1.6; color: #909399; white-space: normal; word-break: break-all; }
</style>
<style lang="scss">
.auth-dialog { max-width: 92vw; }
</style>

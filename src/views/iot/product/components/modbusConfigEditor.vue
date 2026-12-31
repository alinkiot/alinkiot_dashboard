<template>
  <!-- inline：不包弹窗，直接在页面里显示（左配置、右说明）；默认仍是弹窗 -->
  <component :is="inline ? 'div' : 'el-dialog'" v-bind="inline ? {} : dialogProps" v-on="inline ? {} : dialogListeners">
  <div :class="{'inline-layout': inline}">
  <div :class="{'inline-main': inline}">
    <el-alert v-if="readonly" class="ro-tip" type="info" show-icon :closable="false" title="没有产品编辑权限，只能查看。" />
    <el-tabs v-model="mode">
      <el-tab-pane label="寄存器配置" name="table">
        <el-table :data="rows" size="small" border v-loading="loading" max-height="460"
                  empty-text="物模型还没有属性，请先在「功能定义」里添加">
          <el-table-column label="属性" min-width="130" fixed>
            <template slot-scope="{ row }">
              <div>{{ row.title }}</div>
              <div class="muted">{{ row.name }}</div>
            </template>
          </el-table-column>
          <el-table-column v-if="showSlave" label="从站地址" width="100">
            <template slot-scope="{ row }">
              <el-input :disabled="readonly" v-model="row.m.slaveId" size="small" placeholder="如 01" />
            </template>
          </el-table-column>
          <el-table-column label="读功能码" width="170">
            <template slot-scope="{ row }">
              <el-select :disabled="readonly" v-if="canRead(row)" v-model="row.m.rFunCode" size="small" clearable placeholder="功能码">
                <el-option v-for="d in dict.type.iot_modbus_code" :key="d.value" :label="d.label" :value="d.value" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="写功能码" width="170">
            <template slot-scope="{ row }">
              <el-select :disabled="readonly" v-if="canWrite(row)" v-model="row.m.wFunCode" size="small" clearable placeholder="功能码">
                <el-option v-for="d in dict.type.iot_modbus_code" :key="d.value" :label="d.label" :value="d.value" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="频率(秒)" width="100">
            <template slot-scope="{ row }">
              <el-input :disabled="readonly" v-if="canRead(row)" v-model.number="row.freq" type="number" min="0" size="small" placeholder="默认30" />
            </template>
          </el-table-column>
          <el-table-column label="起始地址" width="110">
            <template slot-scope="{ row }">
              <el-input :disabled="readonly" v-model="row.m.start" size="small" placeholder="如 0010" />
            </template>
          </el-table-column>
          <el-table-column label="数量" width="90">
            <template slot-scope="{ row }">
              <el-input :disabled="readonly" v-model.number="row.m.quantity" type="number" min="1" size="small" placeholder="数量" />
            </template>
          </el-table-column>
          <el-table-column label="符号类型" width="110">
            <template slot-scope="{ row }">
              <el-select :disabled="readonly" v-model="row.m.signed" size="small" clearable placeholder="符号">
                <el-option label="有符号" value="signed" />
                <el-option label="无符号" value="unsigned" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="字节序" width="110">
            <template slot-scope="{ row }">
              <el-select :disabled="readonly" v-model="row.m.endianness" size="small" clearable placeholder="字节序">
                <el-option v-for="d in dict.type.iot_byte_order" :key="d.value" :label="d.label" :value="d.value" />
              </el-select>
            </template>
          </el-table-column>
        </el-table>
      </el-tab-pane>
      <el-tab-pane v-if="!inline" label="使用说明" name="help">
        <ProtocolHelp :html="helpHtml" />
      </el-tab-pane>
    </el-tabs>
    <div v-if="inline" class="inline-footer">
      <el-button size="small" @click="open">重置</el-button>
      <el-button size="small" type="primary" :loading="saving" :disabled="loading || readonly" @click="save">保存</el-button>
    </div>
  </div>
  <aside v-if="inline" class="inline-help">
    <div class="inline-help__title"><i class="el-icon-question"></i>使用说明</div>
    <ProtocolHelp :html="helpHtml" />
  </aside>
  </div>
    <div v-if="!inline" slot="footer">
      <el-button size="small" @click="visible = false">取消</el-button>
      <el-button size="small" type="primary" :loading="saving" :disabled="loading" @click="save">保存</el-button>
    </div>
  </component>
</template>
<script>
import { getObject } from '@/api/iot/table';
import ProtocolHelp from './protocolHelp.vue';
import { parseProductProtocolConfig, saveProductProtocol } from './protocolConfigStore';

// 界面上维护的字段；modbus 对象里其它未知字段保存时原样保留
const FIELDS = ['slaveId', 'rFunCode', 'wFunCode', 'start', 'quantity', 'signed', 'endianness'];

const isEmpty = v => v === undefined || v === null || v === '';

export default {
  name: 'ModbusConfigEditor',
  components: { ProtocolHelp },
  dicts: ['iot_modbus_code', 'iot_byte_order'],
  props: {
    product: { type: Object, required: true },
    protocolName: { type: String, default: '' },
    helpHtml: { type: String, default: '' },
    // 内联模式：不用弹窗，直接渲染在页面里（产品详情的「协议配置」tab）
    inline: { type: Boolean, default: false },
    // 只读（没有产品编辑权限）
    readonly: { type: Boolean, default: false }
  },
  data() {
    return {
      visible: false,
      loading: false,
      saving: false,
      mode: 'table',
      things: [],
      rows: [],
      loaded: null
    };
  },
  computed: {
    // 子设备产品使用子设备地址作为从站地址，不需要配置
    showSlave() {
      return ((this.loaded || this.product).nodeType) !== 'children';
    },
    dialogProps() {
      return { title: '协议配置（' + this.protocolName + '）', visible: this.visible, width: '1100px', appendToBody: true };
    },
    dialogListeners() {
      return { 'update:visible': v => { this.visible = v; } };
    }
  },
  mounted() {
    if (this.inline) this.open();
  },
  methods: {
    canRead(row) {
      return row.access === 'read' || row.access === 'rw';
    },
    canWrite(row) {
      return row.access === 'write' || row.access === 'rw';
    },
    open() {
      this.visible = true;
      this.mode = 'table';
      this.loading = true;
      // 取最新产品：物模型（属性列表和默认值）和已保存的 protocolConfig.modbus
      getObject('product', this.product.id).then(res => {
        this.loaded = res.data || null;
        let list = [];
        try { list = JSON.parse(res.data.thing || '[]'); } catch (e) { list = []; }
        this.things = Array.isArray(list) ? list : [];
        const cfg = parseProductProtocolConfig(res.data && res.data.protocolConfig);
        const saved = (cfg.modbus && typeof cfg.modbus === 'object') ? cfg.modbus : {};
        this.rows = this.things.map(t => {
          // protocolConfig 里没有该属性时，用物模型里的 modbus 和 freq 预填（RTU 的 freq 在属性顶层，JY-R100 在 modbus.freq）
          const own = saved[t.name];
          const src = own && typeof own === 'object' ? own : (t.modbus || {});
          const m = {};
          FIELDS.forEach(k => { m[k] = src[k] !== undefined ? src[k] : undefined; });
          const freq = own && typeof own === 'object' ? own.freq : (t.freq !== undefined ? t.freq : (t.modbus && t.modbus.freq));
          return { name: t.name, title: t.title || t.name, access: t.access, m, freq, base: own && typeof own === 'object' ? own : Object.assign({}, t.modbus) };
        });
      }).finally(() => { this.loading = false; });
    },
    // 整列覆盖：保存时重新读取最新值，只改 modbus 键（transform、gnss 等原样保留）。
    // modbus 只按当前物模型的属性生成，物模型里已不存在的属性不会写入；全部清空的属性不写入
    save() {
      if (this.readonly) return;
      const modbus = {};
      this.rows.forEach(row => {
        const obj = Object.assign({}, row.base);
        FIELDS.forEach(k => {
          const v = row.m[k];
          if (isEmpty(v)) delete obj[k];
          else obj[k] = typeof v === 'string' ? v.trim() : v;
        });
        if (this.canRead(row)) {
          if (isEmpty(row.freq)) delete obj.freq;
          else obj.freq = row.freq;
        }
        if (Object.keys(obj).length) modbus[row.name] = obj;
      });
      this.saving = true;
      saveProductProtocol(this.product.id, { patch: { modbus } }).then(() => {
        this.$modal.msgSuccess('保存成功');
        if (!this.inline) this.visible = false;
        this.$emit('saved');
      }).finally(() => { this.saving = false; });
    }
  }
};
</script>
<style lang="scss" scoped>
.muted { color: var(--ui-text-tertiary, #909399); font-size: 12px; }
.ro-tip { margin-bottom: 10px; }
.inline-layout {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.inline-main { min-width: 0; }
.inline-footer { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--ui-border, #ebeef5); text-align: right; }
.inline-help {
  position: sticky;
  top: 12px;
  max-height: calc(100vh - 140px);
  overflow: auto;
  padding: 12px 14px;
  border: 1px solid var(--ui-border, #ebeef5);
  border-radius: 8px;
  background: var(--ui-surface-2, #fafafa);
  &__title { font-weight: 600; font-size: 13px; margin-bottom: 8px; color: var(--ui-text-primary, #303133); i { margin-right: 4px; } }
}
@media (max-width: 768px) {
  .inline-layout { grid-template-columns: minmax(0, 1fr); }
  .inline-help { position: static; max-height: none; }
}
</style>

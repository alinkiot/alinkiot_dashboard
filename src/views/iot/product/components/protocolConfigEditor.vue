<template>
  <!-- inline：不包弹窗，直接在页面里显示（左配置区、右说明区）；默认仍是弹窗 -->
  <component :is="inline ? 'div' : 'el-dialog'" v-bind="inline ? {} : dialogProps" v-on="inline ? {} : dialogListeners">
  <div :class="{'inline-layout': inline}">
  <div :class="{'inline-main': inline}">
    <div v-if="inline" class="inline-head">
      <span class="inline-head__title">可视化配置</span>
      <el-button size="mini" plain icon="el-icon-edit-outline" @click="openJsonDialog">JSON 编辑</el-button>
    </div>
    <div class="tabs-wrap" :class="{'tabs-wrap--inline': inline}" v-loading="loading">
      <el-button v-if="!inline" type="text" icon="el-icon-question" class="help-btn" @click="helpVisible = true">使用说明</el-button>
      <el-tabs v-model="mode" :before-leave="beforeLeave">
        <el-tab-pane label="可视化配置" name="visual">
          <el-alert v-if="error && mode === 'visual'" :title="error" type="error" show-icon :closable="false" class="err" />
          <div class="box">
            <div class="box__title">报文处理</div>
            <div class="box__row">
              <span class="box__label">预处理函数
                <el-tooltip v-if="preDesc" placement="top" raw-content :content="preDesc">
                  <i class="el-icon-question label-tip"></i>
                </el-tooltip>
              </span>
              <el-select v-model="pre" clearable filterable size="small" placeholder="不使用预处理" style="width:260px;">
                <el-option v-for="o in preOptions" :key="o.value" :value="o.value" :label="o.label" />
              </el-select>
            </div>
            <div class="box__row">
              <span class="box__label">子设备地址
                <el-tooltip v-if="!sub.row || subSimple" placement="top" content="必须是完整的子设备地址，不含 $pre">
                  <i class="el-icon-question label-tip"></i>
                </el-tooltip>
              </span>
              <template v-if="!sub.row || subSimple">
                <el-input v-model="subPath" size="small" placeholder="非必需。子设备地址所在路径，如 sn" style="width:260px;">
                  <template slot="prepend">#</template>
                </el-input>
              </template>
              <template v-else>
                <span class="sum">{{ subText }}</span>
                <span class="muted">较复杂的写法，请在「JSON 编辑」中修改</span>
                <el-button type="text" size="mini" class="danger" @click="sub = { row: null, pos: 0 }">清除</el-button>
              </template>
            </div>
          </div>

          <el-table :data="rows" size="small" border row-key="id" :expand-row-keys="expandKeys"
                    empty-text="暂无字段，点击下方「添加字段」" @expand-change="onExpandChange">
            <el-table-column type="expand" width="40">
              <template slot-scope="{ row }">
                <div class="detail">
                  <div class="detail__name">
                    <span class="detail__label">标准字段</span>
                    <el-select v-model="row.name" filterable allow-create default-first-option size="small"
                               placeholder="选择或输入字段" style="width:300px;">
                      <el-option v-for="t in fieldOptions" :key="t.name" :value="t.name" :label="t.label" />
                    </el-select>
                  </div>
                  <template v-if="row.custom !== null">
                    <el-input v-model="row.custom" type="textarea" :autosize="{ minRows: 4, maxRows: 14 }" class="mono" />
                    <div class="muted">这条定义不是常规的取值写法，按 JSON 原样编辑。</div>
                  </template>
                  <el-collapse v-else v-model="row.open" class="detail__groups">
                    <el-collapse-item name="value">
                      <template slot="title">取值（引用/格式/正则）<span class="group-sum">{{ valueBrief(row) }}</span></template>
                      <ProtocolSpecEditor :spec="row.value" />
                    </el-collapse-item>
                    <el-collapse-item name="ts">
                      <template slot="title">时间戳<span class="group-sum">{{ describeTs(row.ts) }}</span></template>
                      <ProtocolSpecEditor :spec="row.ts" allow-none />
                    </el-collapse-item>
                  </el-collapse>
                  <div v-if="row.custom === null && hasExtra(row)" class="muted">
                    还有 {{ Object.keys(row.extra).join('、') }}，原样保留，可在「JSON 编辑」中修改。
                  </div>
                </div>
              </template>
            </el-table-column>
            <el-table-column label="字段" min-width="150">
              <template slot-scope="{ row }">
                <template v-if="row.name">
                  <div class="f-title">{{ fieldTitle(row.name) || row.name }}</div>
                  <div v-if="fieldTitle(row.name)" class="f-name">{{ row.name }}</div>
                </template>
                <span v-else class="danger">未选择字段</span>
              </template>
            </el-table-column>
            <el-table-column label="来源" min-width="140">
              <template slot-scope="{ row }"><span :title="sourceText(row)">{{ sourceText(row) }}</span></template>
            </el-table-column>
            <el-table-column label="格式" min-width="110">
              <template slot-scope="{ row }">{{ row.custom !== null ? '-' : describeFormat(row.value) }}</template>
            </el-table-column>
            <el-table-column label="正则" min-width="110">
              <template slot-scope="{ row }">{{ row.custom !== null ? '-' : describeRegex(row.value) }}</template>
            </el-table-column>
            <el-table-column label="时间戳" min-width="120">
              <template slot-scope="{ row }">{{ row.custom !== null ? '-' : describeTs(row.ts) }}</template>
            </el-table-column>
            <el-table-column label="" width="56" align="center">
              <template slot-scope="{ $index }">
                <el-button type="text" icon="el-icon-delete" class="danger" @click="removeRow($index)" />
              </template>
            </el-table-column>
          </el-table>
          <div class="actions">
            <el-button size="mini" icon="el-icon-plus" @click="addRow()">添加字段</el-button>
            <el-button size="mini" icon="el-icon-magic-stick" @click="addAllThings">按物模型生成字段</el-button>
          </div>
        </el-tab-pane>
        <el-tab-pane v-if="!inline" label="JSON 编辑" name="json">
          <el-input v-model="jsonText" type="textarea" :autosize="{ minRows: 12, maxRows: 22 }" class="json-area"
                    placeholder='{ "temperature": { "value": "#a/b/c" } }' />
          <el-alert v-if="jsonError" :title="jsonError" type="error" show-icon :closable="false" class="err" />
          <el-alert v-else-if="error && mode === 'json'" :title="error" type="error" show-icon :closable="false" class="err" />
          <div class="actions">
            <el-button size="mini" type="text" :disabled="!!jsonError" @click="formatJson">格式化</el-button>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>
    <div v-if="inline" class="inline-footer">
      <el-button size="small" @click="open">重置</el-button>
      <el-button size="small" type="primary" :loading="saving" @click="save" :disabled="readonly">保存</el-button>
    </div>
  </div>
  <el-dialog v-if="inline" title="JSON 编辑" :visible.sync="jsonDialog" width="640px" append-to-body :close-on-click-modal="false" custom-class="proto-json-dialog">
    <el-input v-model="jsonText" type="textarea" :autosize="{ minRows: 12, maxRows: 22 }" class="json-area" :readonly="readonly"
              placeholder='{ "temperature": { "value": "#a/b/c" } }' />
    <el-alert v-if="jsonError" :title="jsonError" type="error" show-icon :closable="false" class="err" />
    <div class="actions" v-if="!readonly">
      <el-button size="mini" type="text" :disabled="!!jsonError" @click="formatJson">格式化</el-button>
    </div>
    <div slot="footer">
      <el-button size="small" @click="jsonDialog = false">{{ readonly ? '关闭' : '取消' }}</el-button>
      <el-button v-if="!readonly" size="small" type="primary" @click="applyJsonDialog">确定</el-button>
    </div>
  </el-dialog>
  <aside v-if="inline" class="inline-help">
    <div class="inline-help__title"><i class="el-icon-question"></i>使用说明</div>
    <ProtocolHelp :html="helpHtml" />
  </aside>
  </div>
    <el-drawer v-if="!inline" title="使用说明" :visible.sync="helpVisible" append-to-body size="560px">
      <div class="help-body"><ProtocolHelp :html="helpHtml" /></div>
    </el-drawer>
    <div v-if="!inline" slot="footer">
      <el-button size="small" @click="visible = false">取消</el-button>
      <el-button size="small" type="primary" :loading="saving" @click="save">保存</el-button>
    </div>
  </component>
</template>
<script>
import { getObject, updateObject } from '@/api/iot/table';
import { fetchAuthRow, readAuthRow } from './authSupport';
import ProtocolHelp from './protocolHelp.vue';
import ProtocolSpecEditor from './protocolSpecEditor.vue';
import { summarize, describeSource, describeFormat, describeRegex, describeTs } from './protocolSpec';
import {
  PRE_KEY, SUB_KEY, encode, decode, defToRow, objectToRows, subFromObject, rowsToObject, isSimpleValue
} from './protocolRows';

const CONFIG_KEY = 'protocolConfig';

export default {
  name: 'ProtocolConfigEditor',
  dicts: ['iot_protocol_pre'],
  components: { ProtocolSpecEditor, ProtocolHelp },
  props: {
    product: { type: Object, required: true },
    protocolName: { type: String, default: '' },
    helpHtml: { type: String, default: '' },
    // 登录方式记录模式：传入记录所在表（auth_device）和记录 id 时，读写该记录的 protocolConfig
    // （base64 的 JSON 字符串）；不传则沿用产品扩展字段 protocolConfig
    recordTable: { type: String, default: '' },
    recordId: { type: [String, Number], default: undefined },
    // 内联模式：不用弹窗，直接渲染在页面里（授权详情的「协议配置」tab）
    inline: { type: Boolean, default: false },
    // 只读：JSON 弹窗只读、不能保存
    readonly: { type: Boolean, default: false }
  },
  data() {
    return {
      visible: false,
      loading: false,
      saving: false,
      helpVisible: false,
      mode: 'visual',
      jsonDialog: false,
      rows: [],
      expandKeys: [],
      jsonText: '',
      // 行内提示的错误（切换标签、保存时）
      error: '',
      // 预处理函数名，对应 protocolConfig 顶层的 $pre，不是字段行
      pre: '',
      // 子设备地址 $sub_addr，不是字段行；pos 是它在原配置里的位置，保存时按原位置写回
      sub: { row: null, pos: 0 },
      // 产品 config 数组中除 protocolConfig 以外的其他扩展字段，保存时原样写回
      configList: []
    };
  },
  computed: {
    dialogProps() {
      return { title: '协议转换配置（' + this.protocolName + '）', visible: this.visible, width: '1040px', appendToBody: true, top: '6vh' };
    },
    dialogListeners() {
      return { 'update:visible': v => { this.visible = v; }, closed: () => this.$emit('closed') };
    },
    recordMode() {
      return !!this.recordTable && this.recordId !== undefined && this.recordId !== null && this.recordId !== '';
    },
    preDicts() {
      const d = this.dict && this.dict.type && this.dict.type.iot_protocol_pre;
      return Array.isArray(d) ? d : [];
    },
    // 字典里没有的已存值也要能显示，避免丢失
    preOptions() {
      const list = this.preDicts.map(d => ({ value: d.value, label: d.label }));
      if (this.pre && !list.some(o => o.value === this.pre)) list.push({ value: this.pre, label: this.pre });
      return list;
    },
    preDesc() {
      const hit = this.preDicts.find(d => d.value === this.pre);
      const remark = hit && hit.raw && hit.raw.remark;
      if (this.pre && remark) {
        return String(remark).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br/>');
      }
      return '';
    },
    things() {
      try {
        const v = typeof this.product.thing === 'string' ? JSON.parse(this.product.thing) : this.product.thing;
        return Array.isArray(v) ? v : [];
      } catch (e) {
        return [];
      }
    },
    fieldOptions() {
      return this.things.filter(t => t && t.name).map(t => ({
        name: t.name,
        label: t.title ? t.title + '（' + t.name + '）' : t.name
      }));
    },
    subSimple() {
      return !!this.sub.row && isSimpleValue(this.sub.row) && this.sub.row.ts.kind === 'none';
    },
    subText() {
      return this.sub.row ? (this.sub.row.custom !== null ? '自定义 JSON' : summarize(this.sub.row.value, 60)) : '';
    },
    // 没有路径时，$sub_addr 输入框的读写：写入时才创建，清空即视为未配置
    subPath: {
      get() {
        return this.sub.row ? this.sub.row.value.path : '';
      },
      set(v) {
        if (!this.sub.row) {
          const row = defToRow(SUB_KEY, '#');
          this.sub = { row, pos: 0 };
        }
        this.sub.row.value.path = v;
      }
    },
    jsonError() {
      const r = this.parseJsonText();
      return r.error || '';
    }
  },
  mounted() {
    if (this.inline) this.open();
  },
  methods: {
    describeFormat,
    describeRegex,
    describeTs,
    open() {
      this.visible = true;
      this.mode = 'visual';
      this.error = '';
      this.loading = true;
      if (this.recordMode) {
        // 不走单条接口：列表接口按 id 取行，取不到用详情页暂存的行数据
        fetchAuthRow(this.recordId).then(row => row || readAuthRow(this.recordId)).then(rec => {
          const raw = rec && rec.protocolConfig;
          let obj = {};
          if (raw) {
            try { obj = JSON.parse(decode(raw)); } catch (e) {
              try { obj = JSON.parse(raw); } catch (e2) { obj = {}; }
            }
          }
          if (!obj || typeof obj !== 'object' || Array.isArray(obj)) obj = {};
          this.applyObject(obj);
          this.jsonText = JSON.stringify(this.withPre(obj), null, 2);
        }).finally(() => { this.loading = false; });
        return;
      }
      // 取最新的 config，避免覆盖扩展字段里其他人的修改
      getObject('product', this.product.id).then(res => {
        const raw = res.data.config;
        let list = [];
        try { list = typeof raw === 'string' ? JSON.parse(raw || '[]') : (raw || []); } catch (e) { list = []; }
        if (!Array.isArray(list)) list = [];
        this.configList = list;
        const hit = list.find(i => i && i.name === CONFIG_KEY);
        let obj = {};
        if (hit && hit.value) {
          try { obj = JSON.parse(decode(hit.value)); } catch (e) {
            try { obj = JSON.parse(hit.value); } catch (e2) { obj = {}; }
          }
        }
        this.applyObject(obj);
        this.jsonText = JSON.stringify(this.withPre(obj), null, 2);
      }).finally(() => { this.loading = false; });
    },
    // JSON 对象 -> 可视化状态
    applyObject(obj) {
      this.pre = typeof obj[PRE_KEY] === 'string' ? obj[PRE_KEY] : '';
      this.sub = subFromObject(obj);
      this.rows = objectToRows(obj);
      this.expandKeys = [];
    },
    // 有预处理函数时，把 $pre 放在第一个 key；为空则不写
    withPre(obj) {
      const pre = obj[PRE_KEY];
      if (pre === undefined) return obj;
      const rest = Object.assign({}, obj);
      delete rest[PRE_KEY];
      return Object.assign({ [PRE_KEY]: pre }, rest);
    },
    fieldCount(obj) {
      return Object.keys(obj).filter(k => k !== PRE_KEY && k !== SUB_KEY).length;
    },
    // 返回 { obj } 或 { error }
    rowsToObject() {
      return rowsToObject(this.rows, this.pre, this.sub);
    },
    fieldTitle(name) {
      const t = this.things.find(i => i && i.name === name);
      return (t && t.title) || '';
    },
    sourceText(row) {
      return row.custom !== null ? '自定义' : describeSource(row.value);
    },
    valueBrief(row) {
      return [describeSource(row.value), describeFormat(row.value), describeRegex(row.value)]
        .filter((t, i) => i === 0 || t !== '无').join(' · ');
    },
    hasExtra(row) {
      return Object.keys(row.extra).length > 0;
    },
    onExpandChange(row, expandedRows) {
      this.expandKeys = expandedRows.map(r => r.id);
    },
    removeRow(idx) {
      const [row] = this.rows.splice(idx, 1);
      this.expandKeys = this.expandKeys.filter(id => id !== row.id);
    },
    parseJsonText() {
      let obj;
      try { obj = JSON.parse(this.jsonText || '{}'); } catch (e) { return { error: 'JSON 格式不正确：' + e.message }; }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: '配置必须是 JSON 对象' };
      if (obj[PRE_KEY] !== undefined && typeof obj[PRE_KEY] !== 'string') return { error: '$pre 必须是函数名字符串' };
      return { obj };
    },
    // 切换标签时在两种形式间同步内容；有错误时留在原标签，并在原标签内显示错误
    beforeLeave(to, from) {
      if (to === from) return true;
      const r = from === 'visual' ? this.rowsToObject() : this.parseJsonText();
      if (r.error) {
        this.error = r.error;
        return false;
      }
      this.error = '';
      if (to === 'json') this.jsonText = JSON.stringify(r.obj, null, 2);
      else this.applyObject(r.obj);
      return true;
    },
    // 内联模式：先把可视化配置转成 JSON 放进弹窗；有错误时不打开，错误显示在配置区
    openJsonDialog() {
      const r = this.rowsToObject();
      if (r.error) { this.error = r.error; return; }
      this.error = '';
      this.jsonText = JSON.stringify(r.obj, null, 2);
      this.jsonDialog = true;
    },
    // 确定：JSON 校验通过才应用回可视化配置；失败提示且不关闭
    applyJsonDialog() {
      const r = this.parseJsonText();
      if (r.error) { this.$modal.msgError(r.error); return; }
      this.applyObject(r.obj);
      this.error = '';
      this.jsonDialog = false;
    },
    formatJson() {
      const r = this.parseJsonText();
      if (r.error) return;
      this.jsonText = JSON.stringify(this.withPre(r.obj), null, 2);
    },
    hasRow(name) {
      return this.rows.some(r => r.name === name);
    },
    addRow(name) {
      const row = defToRow(name || '', { value: '#' });
      this.rows.push(row);
      this.expandKeys = this.expandKeys.concat(row.id);
    },
    addAllThings() {
      let n = 0;
      this.things.forEach(t => {
        if (t && t.name && !this.hasRow(t.name)) {
          // 批量生成的行不自动展开
          this.rows.push(defToRow(t.name, { value: '#' }));
          n++;
        }
      });
      if (!n) this.error = '物模型为空或字段已全部添加';
      else this.error = '';
    },
    save() {
      const r = this.mode === 'json' ? this.parseJsonText() : this.rowsToObject();
      if (r.error) { this.error = r.error; return; }
      if (this.fieldCount(r.obj) === 0) { this.error = '请至少配置一个字段'; return; }
      this.error = '';
      if (this.recordMode) {
        this.saving = true;
        updateObject(this.recordTable, { id: this.recordId, protocolConfig: encode(JSON.stringify(r.obj)) }).then(() => {
          this.$modal.msgSuccess('保存成功');
          if (!this.inline) this.visible = false;
          this.$emit('saved');
        }).finally(() => { this.saving = false; });
        return;
      }
      const entry = {
        title: '协议转换配置',
        name: CONFIG_KEY,
        type: 'json',
        value: encode(JSON.stringify(r.obj))
      };
      const list = this.configList.slice();
      const idx = list.findIndex(i => i && i.name === CONFIG_KEY);
      if (idx >= 0) list[idx] = Object.assign({}, list[idx], entry);
      else list.push(entry);
      this.saving = true;
      updateObject('product', { id: this.product.id, config: JSON.stringify(list) }).then(() => {
        this.$modal.msgSuccess('保存成功');
        this.visible = false;
        this.$emit('saved');
      }).finally(() => { this.saving = false; });
    }
  },
  watch: {
    recordId() { if (this.inline) this.open(); },
    jsonText() { if (this.mode === 'json') this.error = ''; }
  }
};
</script>
<style lang="scss" scoped>
.tabs-wrap { position: relative; }
.tabs-wrap--inline ::v-deep .el-tabs__header { display: none; }
.inline-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 8px;
  margin-bottom: 10px;
  border-bottom: 2px solid var(--ui-border, #e4e7ed);
  &__title { font-size: 14px; font-weight: 600; color: var(--ui-text-primary, #303133); }
}
.help-btn { position: absolute; right: 0; top: 0; z-index: 1; }
.err { margin-bottom: 10px; }
.actions { margin-top: 10px; }
.box {
  margin-bottom: 12px; padding: 10px 12px; border: 1px solid var(--ui-border, #ebeef5); border-radius: 4px; background: var(--ui-surface-2, #fafafa);
  &__title { font-weight: 600; font-size: 13px; margin-bottom: 8px; }
  &__row { display: flex; align-items: center; gap: 8px; margin-top: 6px; flex-wrap: wrap; }
  &__label { width: 130px; flex: none; font-size: 13px; color: var(--ui-text-secondary, #606266); }
}
.label-tip { margin-left: 2px; color: var(--ui-text-tertiary, #909399); cursor: pointer; }
.f-title { font-weight: 500; }
.f-name { color: var(--ui-text-tertiary, #909399); font-size: 12px; font-family: Menlo, Consolas, monospace; }
.detail {
  padding: 8px 20px 12px 40px;
  &__name { margin-bottom: 8px; }
  &__label { margin-right: 8px; font-size: 13px; color: var(--ui-text-secondary, #606266); }
  &__groups { border-top: 0; }
}
.group-sum { margin-left: 12px; color: var(--ui-text-tertiary, #909399); font-size: 12px; font-weight: normal; }
.help-body { padding: 0 20px 20px; overflow: auto; }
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
.sum { color: var(--ui-text-secondary, #606266); font-size: 12px; font-family: Menlo, Consolas, monospace; word-break: break-all; }
.mono ::v-deep textarea { font-family: Menlo, Consolas, monospace; font-size: 13px; }
.muted { color: var(--ui-text-tertiary, #909399); font-size: 12px; }
.danger { color: #ff3b30; }
.json-area ::v-deep textarea { font-family: Menlo, Consolas, monospace; font-size: 13px; }
</style>

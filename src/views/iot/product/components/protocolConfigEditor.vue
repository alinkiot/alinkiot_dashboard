<template>
  <el-dialog :title="'协议转换配置（' + protocolName + '）'" :visible.sync="visible" width="900px" append-to-body
             @closed="$emit('closed')">
    <el-tabs v-model="mode" @tab-click="onModeChange" v-loading="loading">
      <el-tab-pane label="可视化配置" name="visual">
        <div class="pre-box">
          <span class="pre-label">预处理函数</span>
          <el-select v-model="pre" clearable filterable size="small" placeholder="不使用预处理" style="width:260px;">
            <el-option v-for="o in preOptions" :key="o.value" :value="o.value" :label="o.label" />
          </el-select>
          <div class="muted pre-desc" v-html="preDesc"></div>
        </div>
        <el-table :data="rows" size="small" border empty-text="暂无字段，点击下方「添加字段」">
          <el-table-column label="标准字段" width="190">
            <template slot-scope="{ row }">
              <el-select v-model="row.name" filterable allow-create default-first-option size="small"
                         placeholder="选择或输入字段" style="width:100%;">
                <el-option v-for="t in fieldOptions" :key="t.name" :value="t.name" :label="t.label" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="取值路径" min-width="230">
            <template slot-scope="{ row }">
              <el-input v-if="isSimpleValue(row)" v-model="row.value.path" size="small" placeholder="如 data/flow">
                <template slot="prepend">#</template>
              </el-input>
              <span v-else class="sum">{{ valueText(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="时间戳" width="250">
            <template slot-scope="{ row }">
              <template v-if="isSimpleTs(row)">
                <el-select v-model="row.ts.kind" size="small" style="width:100px;">
                  <el-option label="不设置" value="none" />
                  <el-option label="当前时间" value="current" />
                  <el-option label="报文路径" value="path" />
                </el-select>
                <el-input v-if="row.ts.kind === 'path'" v-model="row.ts.path" size="small" placeholder="路径"
                          style="width:130px;margin-left:4px;">
                  <template slot="prepend">#</template>
                </el-input>
              </template>
              <span v-else class="sum">{{ tsText(row) }}</span>
            </template>
          </el-table-column>
          <el-table-column label="" width="80" align="center">
            <template slot-scope="{ row, $index }">
              <el-tooltip content="高级：格式转换、正则、常量等" placement="top">
                <el-button type="text" icon="el-icon-setting" :class="{ 'is-on': isAdvanced(row) }"
                           @click="advRow = row" />
              </el-tooltip>
              <el-button type="text" icon="el-icon-delete" class="danger" @click="rows.splice($index, 1)" />
            </template>
          </el-table-column>
        </el-table>
        <div class="actions">
          <el-button size="mini" icon="el-icon-plus" @click="addRow()">添加字段</el-button>
          <el-button size="mini" icon="el-icon-magic-stick" @click="addAllThings">按物模型生成字段</el-button>
          <el-button size="mini" @click="addRow('$sub_addr')" :disabled="hasRow('$sub_addr')">添加 $sub_addr（子设备地址）</el-button>
        </div>
      </el-tab-pane>
      <el-tab-pane label="JSON 编辑" name="json">
        <el-input v-model="jsonText" type="textarea" :autosize="{ minRows: 12, maxRows: 22 }" class="json-area"
                  placeholder='{ "temperature": { "value": "#a/b/c" } }' />
        <div class="actions">
          <el-button size="mini" type="text" @click="formatJson">格式化</el-button>
        </div>
      </el-tab-pane>
      <el-tab-pane label="使用说明" name="help">
        <ProtocolHelp :html="helpHtml" />
      </el-tab-pane>
    </el-tabs>
    <el-dialog :title="'高级配置：' + (advRow ? advRow.name : '')" :visible="!!advRow" width="640px" append-to-body
               @close="advRow = null">
      <template v-if="advRow">
        <template v-if="advRow.custom !== null">
          <el-input v-model="advRow.custom" type="textarea" :autosize="{ minRows: 4, maxRows: 14 }" class="mono" />
          <div class="muted">这条定义不是常规的取值写法，按 JSON 原样编辑。</div>
        </template>
        <el-form v-else label-width="70px" size="small">
          <el-form-item label="值"><ProtocolSpecEditor :spec="advRow.value" /></el-form-item>
          <el-form-item label="时间戳"><ProtocolSpecEditor :spec="advRow.ts" allow-none /></el-form-item>
          <el-form-item v-if="hasExtra(advRow)" label="其它成员">
            <span class="muted">还有 {{ Object.keys(advRow.extra).join('、') }}，原样保留，可在「JSON 编辑」中修改。</span>
          </el-form-item>
        </el-form>
      </template>
      <div slot="footer"><el-button size="small" type="primary" @click="advRow = null">完成</el-button></div>
    </el-dialog>
    <div slot="footer">
      <el-button size="small" @click="visible = false">取消</el-button>
      <el-button size="small" type="primary" :loading="saving" @click="save">保存</el-button>
    </div>
  </el-dialog>
</template>
<script>
import { getObject, updateObject } from '@/api/iot/table';
import ProtocolHelp from './protocolHelp.vue';
import ProtocolSpecEditor from './protocolSpecEditor.vue';
import { newSpec, parseSpec, buildSpec, summarize } from './protocolSpec';

const CONFIG_KEY = 'protocolConfig';
const PRE_KEY = '$pre';
let rowSeq = 0;

const encode = text => btoa(unescape(encodeURIComponent(text)));
const decode = text => decodeURIComponent(escape(atob(text)));

export default {
  name: 'ProtocolConfigEditor',
  dicts: ['iot_protocol_pre'],
  components: { ProtocolSpecEditor, ProtocolHelp },
  props: {
    product: { type: Object, required: true },
    protocolName: { type: String, default: '' },
    helpHtml: { type: String, default: '' }
  },
  data() {
    return {
      visible: false,
      loading: false,
      saving: false,
      mode: 'visual',
      rows: [],
      advRow: null,
      jsonText: '',
      // 预处理函数名，对应 protocolConfig 顶层的 $pre，不是字段行
      pre: '',
      // 产品 config 数组中除 protocolConfig 以外的其他扩展字段，保存时原样写回
      configList: []
    };
  },
  computed: {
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
      return '暂无说明';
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
    }
  },
  methods: {
    open() {
      this.visible = true;
      this.mode = 'visual';
      this.loading = true;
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
        this.pre = typeof obj[PRE_KEY] === 'string' ? obj[PRE_KEY] : '';
        this.rows = this.objectToRows(obj);
        this.jsonText = JSON.stringify(this.withPre(Object.keys(obj).filter(k => k !== PRE_KEY).reduce((o, k) => { o[k] = obj[k]; return o; }, {})), null, 2);
      }).finally(() => { this.loading = false; });
    },
    // 一条字段定义 -> 行。常规写法拆成 value / ts 两个取值定义，其余的原样保留
    defToRow(name, def) {
      const row = { id: ++rowSeq, name, plain: false, value: newSpec('path'), ts: newSpec('none'), extra: {}, custom: null };
      const isObj = def !== null && typeof def === 'object' && !Array.isArray(def);
      if (isObj && def.ref === undefined) {
        if (def.value === undefined && def.ts === undefined) {
          row.custom = JSON.stringify(def, null, 2);
          return row;
        }
        const { value, ts, ...extra } = def;
        row.value = value === undefined ? newSpec('path') : parseSpec(value);
        row.ts = parseSpec(ts);
        row.extra = extra;
        return row;
      }
      if (Array.isArray(def)) {
        row.custom = JSON.stringify(def, null, 2);
        return row;
      }
      // 字段直接写成取值定义（如 "#a/b" 或 {ref, format}）
      row.plain = true;
      row.value = parseSpec(def);
      return row;
    },
    objectToRows(obj) {
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [];
      return Object.keys(obj).filter(name => name !== PRE_KEY).map(name => this.defToRow(name, obj[name]));
    },
    // 有预处理函数时，把 $pre 放在第一个 key；为空则不写
    withPre(rest) {
      const pre = (this.pre || '').trim();
      return pre ? Object.assign({ [PRE_KEY]: pre }, rest) : rest;
    },
    fieldCount(obj) {
      return Object.keys(obj).filter(k => k !== PRE_KEY).length;
    },
    // 返回 { obj } 或 { error }
    rowsToObject() {
      const obj = {};
      for (const row of this.rows) {
        const name = (row.name || '').trim();
        if (!name) return { error: '存在未选择标准字段的行' };
        if (Object.prototype.hasOwnProperty.call(obj, name)) return { error: '标准字段重复：' + name };
        if (row.custom !== null) {
          try { obj[name] = JSON.parse(row.custom); } catch (e) {
            return { error: '字段 ' + name + ' 的 JSON 格式不正确：' + e.message };
          }
          continue;
        }
        const v = buildSpec(row.value);
        if (v.error) return { error: '字段 ' + name + ' 的值：' + v.error };
        const t = buildSpec(row.ts);
        if (t.error) return { error: '字段 ' + name + ' 的时间戳：' + t.error };
        if (row.plain && t.skip) {
          obj[name] = v.value;
        } else {
          const def = { value: v.value };
          if (!t.skip) def.ts = t.value;
          obj[name] = Object.assign(def, row.extra);
        }
      }
      return { obj: this.withPre(obj) };
    },
    // 简单：只有一个路径（或时间戳的 当前时间/路径/不设置），没有格式转换和正则
    isPlain(spec) {
      return spec.fmt === 'none' && !spec.reOn && Object.keys(spec.extra).length === 0;
    },
    isSimpleValue(row) {
      return row.custom === null && row.value.kind === 'path' && this.isPlain(row.value);
    },
    isSimpleTs(row) {
      return row.custom === null && ['none', 'current', 'path'].includes(row.ts.kind) && this.isPlain(row.ts);
    },
    isAdvanced(row) {
      return !(this.isSimpleValue(row) && this.isSimpleTs(row)) || this.hasExtra(row);
    },
    valueText(row) {
      return row.custom !== null ? '自定义 JSON' : summarize(row.value, 60);
    },
    tsText(row) {
      return row.custom !== null ? '' : summarize(row.ts, 40);
    },
    hasExtra(row) {
      return Object.keys(row.extra).length > 0;
    },
    removeRow(idx) {
      this.rows.splice(idx, 1);
    },
    parseJsonText() {
      let obj;
      try { obj = JSON.parse(this.jsonText || '{}'); } catch (e) { return { error: 'JSON 格式不正确：' + e.message }; }
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { error: '配置必须是 JSON 对象' };
      if (obj[PRE_KEY] !== undefined && typeof obj[PRE_KEY] !== 'string') return { error: '$pre 必须是函数名字符串' };
      return { obj };
    },
    // 切换标签时在两种形式间同步内容；有错误则留在原标签
    onModeChange(tab) {
      const target = tab.name;
      if (target === 'help') return;
      if (target === this.lastEditMode) return;
      this.syncFrom(this.lastEditMode || 'visual', target);
    },
    syncFrom(from, to) {
      const r = from === 'visual' ? this.rowsToObject() : this.parseJsonText();
      if (r.error) {
        this.$modal.msgWarning(r.error);
        this.mode = from;
        return;
      }
      if (to === 'json') this.jsonText = JSON.stringify(r.obj, null, 2);
      else if (to === 'visual') { this.pre = r.obj[PRE_KEY] || ''; this.rows = this.objectToRows(r.obj); }
    },
    formatJson() {
      const r = this.parseJsonText();
      if (r.error) return this.$modal.msgWarning(r.error);
      this.jsonText = JSON.stringify(r.obj, null, 2);
    },
    hasRow(name) {
      return this.rows.some(r => r.name === name);
    },
    addRow(name) {
      const row = this.defToRow(name || '', { value: name === '$sub_addr' ? '#sn' : '#' });
      this.rows.push(row);
    },
    addAllThings() {
      let n = 0;
      this.things.forEach(t => {
        if (t && t.name && !this.hasRow(t.name)) {
          this.addRow(t.name);
          n++;
        }
      });
      if (!n) this.$modal.msgWarning('物模型为空或字段已全部添加');
    },
    save() {
      const r = this.mode === 'json' ? this.parseJsonText() : this.rowsToObject();
      if (r.error) return this.$modal.msgWarning(r.error);
      if (this.fieldCount(r.obj) === 0) return this.$modal.msgWarning('请至少配置一个字段');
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
    mode(v) {
      if (v !== 'help') this.lastEditMode = v;
    }
  },
  created() {
    this.lastEditMode = 'visual';
  }
};
</script>
<style lang="scss" scoped>
.actions { margin-top: 10px; }
.pre-box { margin-bottom: 10px; }
.pre-label { margin-right: 8px; font-size: 13px; }
.pre-desc { margin-top: 4px; line-height: 1.6; }
.sum { color: #606266; font-size: 12px; font-family: Menlo, Consolas, monospace; word-break: break-all; }
.is-on { color: #e6a23c; }
.mono ::v-deep textarea { font-family: Menlo, Consolas, monospace; font-size: 13px; }
.muted { color: #909399; font-size: 12px; }
.danger { color: #ff3b30; }
.json-area ::v-deep textarea { font-family: Menlo, Consolas, monospace; font-size: 13px; }
</style>

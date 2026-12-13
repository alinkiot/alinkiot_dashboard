<template>
  <div class="table-show">
    <div class="table-show__header" v-if="buttons.length > 0 || title">
      <span class="table-show__title" v-if="title">{{ title }}</span>
      <div class="table-show__actions">
        <template v-for="btn in buttons">
          <!-- 指定了 type（如 danger）的按钮：和普通按钮同样是文字样式，只换颜色，不抢主操作 -->
          <el-button
            v-if="btn.type"
            :key="btn.key"
            type="text"
            :icon="btn.icon"
            :loading="!!btn.loading"
            :class="'table-show__btn--' + btn.type"
            @click="doClick(btn)">{{ btn.title }}</el-button>
          <el-button
            v-else
            :key="btn.key"
            type="text"
            :class="btn.icon" @click="doClick(btn)">{{ btn.title }}</el-button>
        </template>
      </div>
    </div>
    <div v-if="columns.length > 0" class="table-show__body">
      <div class="table-show__item" v-for="column in columns" :key="column.key">
        <span class="table-show__label">{{ column.title }}</span>
        <span class="table-show__value">
          <template v-if="column.type === 'map'">
            <MapSelector
              :ref="'map_' + column.key"
              :name="column.key"
              :hide-empty-action="!!column.hideEmptyAction"
              :location="getValue(column)" :lat="getLngLat('lat', column)"
              :lng="getLngLat('lng', column)"
              @selectDone="selectMapDone"
            />
          </template>
          <template v-else-if="column.type === 'dict'">
            <dict-tag
              :options="column.options"
              :value="getValue(column)"
              :show-label="!!column.showLabel"
              :show-tooltip="!column.showLabel"
            />
            <el-button
              v-if="column.tip === 'protocol'"
              type="text"
              icon="el-icon-setting"
              class="table-show__tip-btn"
              @click="onTipClick(column)"/>
          </template>
          <template v-else-if="checkEmpty(column)">--</template>
          <template v-else>
            <template v-if="column.type === 'href'">
              <el-link type="primary" :underline="true" :href="getValue(column)" target="_blank">访问</el-link>
            </template>
            <template v-else-if="column.type === 'image'">
              <ImagePreview style="width: 20px;" :src="getValue(column)"/>
            </template>
            <template v-else-if="column.type === 'secret'">
              <span class="table-show__secret">******</span>
              <el-popover
                placement="bottom"
                :title="column.title + ':'"
                width="200"
                trigger="click"
                :content="getValue(column)">
                <el-button slot="reference" type="text" icon="el-icon-view"/>
              </el-popover>
            </template>
            <el-tooltip v-else :content="String(getValue(column))" placement="top" :open-delay="300">
              <span class="table-show__text">{{ getValue(column) }}</span>
            </el-tooltip>
          </template>
          <el-button v-if="column.click"
                     type="text"
                     @click="doClick(column)"
                     :icon="column.click.icon" circle>
            <template v-if="column.click.title">
              {{ column.click.title }}
            </template>
          </el-button>
        </span>
      </div>
    </div>
    <el-empty :description="'暂无' + title" v-else/>
  </div>
</template>

<script>
import dayjs from "dayjs";
import ImagePreview from "@/components/ImagePreview/index.vue";
import MapSelector from "@/components/MapSelector/index.vue";

// 产品扩展字段中承载字段映射 JSON 的字段名
const PROTOCOL_CONFIG_KEY = 'protocolConfig';

// 协议标识的定制说明：value / label / 别名均可命中
// 规则依据后端 alinkiot_json_parser.erl
const protoTip = extra => [
  '<div class="protocol-tip">',
  '<p><b>作用</b>：把设备上报的原始 JSON 转成平台标准字段。配置的 key 是<b>物模型字段名</b>，value 是取值定义。可视化配置里每行一个字段；带 format、re 等复杂定义请在「JSON 编辑」里写。</p>',
  '<p><b>1. 取值路径</b></p>',
  '<p>· 以 <code>#</code> 开头的字符串表示从原始报文取值，<code>#</code> 之后是路径。可视化配置里 <code>#</code> 已固定在输入框前面，只填后面部分。</p>',
  '<p>· 不以 <code>#</code> 开头的字符串（和数字等）是常量，原样作为值。</p>',
  '<p>· 用 <code>/</code> 逐层进入对象，区分大小写。报文 <code>{"data":{"flow":10.18}}</code> 用 <code>#data/flow</code> 取到 10.18。</p>',
  '<p>· 数组用 <code>items/下标</code>，<b>下标从 1 开始</b>。报文 <code>{"HOTWATER":[{"values":{"SteamFlow":100}}]}</code> 用 <code>#HOTWATER/items/1/values/SteamFlow</code> 取到 100。</p>',
  '<p>· <code>items</code> 是数组关键字：路径里 <code>items</code> 后面跟下标时，前一层必须是数组。因此报文里名为 items 的对象字段，不能作为中间层级取值。</p>',
  '<p>· 字段名本身含 <code>/</code> 的无法用路径取到。</p>',
  '<p>· 中间某层不存在，取值结果为空。数组下标不要超过数组长度，超出可能导致该条报文解析失败。</p>',
  '<p><b>2. 特殊值</b></p>',
  '<p>· <code>${CURRENT_TIME}</code>：平台当前时间，单位为秒的 unix 时间戳。常用于时间戳 ts。</p>',
  '<p><b>3. 值定义的写法</b></p>',
  '<pre>"Valve": "#data/valve"                         取路径的值\n"Mode": "auto"                                 常量\n"Flow": {"value": "#data/flow",\n         "ts": {"ref": "${CURRENT_TIME}"}}     值 + 时间戳\n"Temp": {"ref": "#data/t", "format": {...}}    取值后按 format 转换\n"Temp": {"value": {"ref": "#data/t", "format": {...}},\n         "ts": {"ref": "#data/time", "format": {...}}}   value、ts 也可以是 ref 引用</pre>',
  '<p>· 定义是对象时，对象里的每个成员会各自按上面的规则解析（数组同理）。所以 <code>value</code>、<code>ts</code> 都可以写路径、常量或 <code>ref</code> 定义。</p>',
  '<p>· <code>ts</code> 是该值的时间戳（秒），可省略。</p>',
  '<p>· 带 <code>ref</code> 的对象是「取值定义」：<code>ref</code> 写路径或 <code>${CURRENT_TIME}</code>，可再加 <code>format</code>、<code>re</code>。</p>',
  '<p><b>4. format 格式转换</b>（与 ref 同级）</p>',
  '<pre>{"type": "string"}                              原样返回\n{"type": "datetime", "to": "unix"}              时间文本转 unix 秒，如 20251216144034\n{"type": "float", "rate": 0.1, "offset": 0, "precision": 2}\n{"type": "int",   "rate": 1,   "offset": 0}</pre>',
  '<p>· <code>float</code> / <code>int</code>：先把字符串转成数字（<code>int</code> 不是 <code>integer</code>），再算 <code>值 × rate + offset</code>，<code>precision</code> 为保留小数位（四舍五入）。<code>rate</code> 默认 1，<code>offset</code> 默认 0。</p>',
  '<p>· <code>type</code> 为其它值时不做字符串转数字，取到的值本身必须是数字。</p>',
  '<p>· 不写 format 时原样返回。物模型里的 rate / offset / precision 还会再换算一次，两处不要重复配置。</p>',
  '<p><b>5. 正则 re</b>（与 ref 同级，对取到的字符串处理，二选一）</p>',
  '<pre>{"ref": "#msg", "re": "T=([0-9]+)H=([0-9]+)", "keys": ["t", "h"]}\n  msg 为 "T=25H=60" 时得到 {"t": "25", "h": "60"}\n  不匹配时返回原字符串\n\n{"ref": "#msg", "re": "[^0-9.]", "replace": ""}\n  把不是数字和小数点的字符替换掉</pre>',
  '<p>· 写了 <code>re</code> 就必须同时写 <code>keys</code>（按捕获组顺序命名）或 <code>replace</code>（正则替换），二选一。</p>',
  extra,
  '<p><b>6. $sub_addr（子设备地址，非必需）</b>：转换结果里有 <code>$sub_addr</code>（如 <code>"$sub_addr": {"value": "#sn"}</code>，也可直接写 <code>"$sub_addr": "#sn"</code>），表示该消息属于子设备，网关据此路由给对应子设备；没有则按设备自身处理。</p>',
  '<p><b>示例</b></p>',
  '<pre>设备上报  {"data": {"flow": 10.18, "valve": 0}}\n\n配置\n{\n  "SteamFlow": {"value": "#data/flow", "ts": {"ref": "${CURRENT_TIME}"}},\n  "Valve": "#data/valve"\n}\n\n结果  SteamFlow = 10.18（时间戳为平台当前时间），Valve = 0</pre>',
  '<p>注意：未配置、JSON 不是合法对象时，设备接入会被拒绝。</p>',
  '</div>'
].join('');

// Modbus 类协议：参数保存在物模型每个属性的 modbus 字段里
const modbusTip = [
  '<div class="protocol-tip">',
  '<p><b>作用</b>：为物模型的每个属性配置 Modbus 寄存器参数。数据保存在各属性的 <code>modbus</code> 字段里。</p>',
  '<p>· <b>从站地址</b>：十六进制，如 <code>01</code>。子设备产品不需要配置，有子设备地址时以子设备地址为准。</p>',
  '<p>· <b>读 / 写功能码</b>：读功能码仅可读属性可配，写功能码仅可写属性可配（由属性的读写权限决定）。</p>',
  '<p>· <b>频率(秒)</b>：抄读间隔，仅可读属性可配，不填或 0 按 30 秒。</p>',
  '<p>· <b>起始地址</b>：寄存器起始地址，十六进制，如 <code>0010</code>。<b>数量</b>：寄存器数量。</p>',
  '<p>· <b>符号类型</b>：有符号 / 无符号。<b>字节序</b>：ABCD、DCBA、BADC、CDAB。</p>',
  '<p>· 属性要先在「功能定义」里添加，这里按属性逐行配置。全部清空的属性不会保存 <code>modbus</code> 字段。</p>',
  '</div>'
].join('');

const PROTOCOL_TIPS = {
  'Modbus-RTU': modbusTip,
  'Modbus-JY-R100': modbusTip,
  'mqtt-json': protoTip(''),
  'tcp-json': protoTip('<p>· TCP 报文以 <code>\\r\\n</code> 分隔。</p>')
};

// 协议别名：字典 label（如 "JSON Over MQTT"）归一化后 → 内置键
const PROTOCOL_ALIAS = {
  'jsonovermqtt': 'mqtt-json',
  'jsonovertcp': 'tcp-json'
};
// 归一化：忽略大小写、空格、连字符、下划线，让 "JSON Over TCP"/"json-over-tcp" 都能命中
const normalizeProtocol = s => String(s).toLowerCase().replace(/[\s\-_]/g, '');

export default {
  components: {
    MapSelector,
    ImagePreview
  },
  props: {
    title: {
      type: String,
      default: undefined
    },
    columns: {
      type: Array,
      default: () => []
    },
    item: {
      type: Object,
      default: () => ({})
    },
    buttons: {
      type: Array,
      default: () => []
    }
  },
  methods: {
    checkEmpty(column) {
      const value = this.getValue(column);
      return value === null || value === undefined || value === '';
    },
    doClick(column) {
      this.$emit('click', column);
    },
    // 协议问号按钮点击：把说明内容抛给父组件弹窗展示
    onTipClick(column) {
      this.$emit('tip-click', { column, content: this.getTipContent(column, !this.resolveProtocolKey(column)), protocolKey: this.resolveProtocolKey(column) });
    },
    // 字段说明：协议标识命中内置定制说明则用它，否则取字典项的 remark（都有则弹窗都有内容）
    getTipContent(column, showConfig = true) {
      if (column.tip !== 'protocol') return this.getDictRemark(column) || '';
      const value = this.getValue(column);
      const hit = (column.options || []).find(o => String(o.value) === String(value));
      const name = hit && hit.label ? hit.label : value;
      const id = hit ? hit.value : value;
      return '<div class="protocol-tip protocol-tip__info">' +
        '<p><b>协议名称：</b>' + this.escapeHtml(name === undefined || name === null ? '--' : name) + '</p>' +
        '<p><b>协议标识：</b><code>' + this.escapeHtml(id === undefined || id === null ? '--' : id) + '</code></p>' +
        '<p><b>说明：</b></p></div>' + this.getProtocolDesc(column, showConfig);
    },
    // 识别内置转换协议：返回 'mqtt-json' / 'tcp-json'，不是则返回 ''
    resolveProtocolKey(column) {
      if (column.tip !== 'protocol') return '';
      const value = this.getValue(column);
      // 协议值可能是字面量（mqtt-json）、字典 value（如数字 ID），label 则是 "JSON Over TCP" 等
      // 逐个尝试：原始值 + 对应字典项的 value/label/raw，再用别名归一化匹配
      const candidates = [value];
      const hit = (column.options || []).find(o => String(o.value) === String(value));
      if (hit) {
        candidates.push(hit.value, hit.label);
        if (hit.raw) candidates.push(hit.raw.dictValue, hit.raw.dictLabel);
      }
      for (const c of candidates) {
        if (c === undefined || c === null) continue;
        const key = String(c).trim();
        if (PROTOCOL_TIPS[key]) return key;
        // 别名归一化匹配（"JSON Over TCP" / "json-over-tcp" 等）
        const norm = normalizeProtocol(key);
        const alias = PROTOCOL_ALIAS[norm];
        if (alias && PROTOCOL_TIPS[alias]) return alias;
        // 兜底：label 里同时含 json 和 tcp/mqtt 关键词也命中
        if (norm.indexOf('json') >= 0 && norm.indexOf('mqtt') >= 0) return 'mqtt-json';
        if (norm.indexOf('json') >= 0 && norm.indexOf('tcp') >= 0) return 'tcp-json';
      }
      return '';
    },
    // 协议说明正文
    getProtocolDesc(column, showConfig = true) {
      const key = this.resolveProtocolKey(column);
      if (key) return showConfig ? this.withCurrentConfig(key) : PROTOCOL_TIPS[key];
      // 其它协议：展示字典 remark；没填则给一句默认说明，保证点击都有内容
      const remark = this.getDictRemark(column);
      return '<div class="protocol-tip"><p>' +
        (remark ? this.escapeHtml(remark) : '该协议暂无特别说明。') + '</p></div>';
    },
    // 若产品已配置 protocolConfig，把实际 JSON 内容追加到说明里展示
    withCurrentConfig(key) {
      const tip = PROTOCOL_TIPS[key];
      const conf = this.getProtocolConfig();
      if (!conf) return tip;
      return tip + '<div class="protocol-tip__cur"><p>当前产品已配置：</p><pre>' +
        this.escapeHtml(conf) + '</pre></div>';
    },
    // 从产品 item.config（[{name,value}] 数组）中取 protocolConfig 的值，当字符串原样展示
    getProtocolConfig() {
      const raw = this.item && this.item.config;
      if (!raw) return '';
      let arr = raw;
      if (typeof raw === 'string') {
        try { arr = JSON.parse(raw); } catch (e) { return ''; }
      }
      if (!Array.isArray(arr)) return '';
      const hit = arr.find(o => o && o.name === PROTOCOL_CONFIG_KEY);
      if (!hit || hit.value === undefined || hit.value === null || hit.value === '') return '';
      return String(hit.value);
    },
    // 简单 HTML 转义，避免展示的 JSON 内容破坏弹窗结构
    escapeHtml(str) {
      return String(str).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[c]);
    },
    // 取当前字典值对应项的 remark 说明（字典原始数据保存在 option.raw 里）
    getDictRemark(column) {
      const value = this.getValue(column);
      const options = column.options || [];
      const hit = options.find(o => String(o.value) === String(value));
      return hit && hit.raw ? hit.raw.remark : undefined;
    },
    selectMapDone(data) {
      const name = data.name;
      const arr = this.columns.filter(item => item.key === name);
      if (arr.length > 0) {
        this.$emit('selectMapDone', arr[0], data);
      }
    },
    getLngLat(key, column) {
      return this.item[column[key]];
    },
    getValue(column) {
      const key = column.key;
      const format = column.format;
      let value = this.item[key];
      if (column.type === 'relation') {
        const field = column.on;
        let other = this.item[field];
        if (format) {
          return format(key, { field: other, key: value });
        } else {
          if (!other && !value) return undefined;
          other = other ? other : '--';
          value = value ? value : '--';
          return [value, other].join(",");
        }
      } else if (column.type === 'datetime') {
        if (value) {
          return dayjs(value * 1000).format('YYYY-MM-DD HH:mm:ss');
        }
        return undefined;
      } else {
        if (format) {
          return format(key, value);
        }
        return value;
      }
    }
  }
};
</script>

<style lang="scss" scoped>
.table-show {
  margin-bottom: 20px;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
  }

  &__title {
    font-size: 15px;
    font-weight: 500;
  }

  &__actions {
    display: flex;
    align-items: center;
    gap: 8px;

    // flex gap 已经留了间距，去掉 Element 相邻按钮的默认左外边距
    .el-button + .el-button {
      margin-left: 0;
    }
  }

  &__btn--danger {
    color: #86868b;

    &:hover,
    &:focus {
      color: #ff3b30;
    }
  }

  &__body {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 0;
  }

  &__item {
    display: flex;
    align-items: center;
    padding: 10px 12px;
    border-radius: 6px;
    min-height: 40px;
    min-width: 0;

    &:hover {
      background: rgba(0, 0, 0, 0.025);
    }
  }

  &__label {
    font-size: 13px;
    font-weight: 500;
    color: #86868b;
    min-width: 72px;
    flex-shrink: 0;
  }

  &__value {
    flex: 1;
    font-size: 14px;
    // flex 子项默认不会收缩到内容以下，需要 min-width: 0 才能让内部文字省略
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 4px;
  }

  // 内容过长时单行省略，完整内容由 tooltip 显示
  &__text {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__secret {
    letter-spacing: 2px;
    margin-right: 4px;
  }

  &__tip-btn {
    padding: 0;
    font-size: 14px;
    color: #86868b;
  }
}
</style>

<style lang="scss">
.protocol-tip {
  font-size: 13px;
  line-height: 1.7;
  p { margin: 0 0 6px; }
  p:last-child { margin-bottom: 0; }
  code {
    background: #f5f7fa;
    padding: 1px 4px;
    border-radius: 3px;
    color: #d14;
  }
  pre {
    margin: 6px 0;
    padding: 8px 10px;
    background: #f5f7fa;
    border-radius: 4px;
    font-size: 12px;
    white-space: pre-wrap;
    word-break: break-all;
  }
  &__info { margin-bottom: 6px; }
  &__cur {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px dashed #dcdfe6;
    p { color: #34c759; font-weight: 500; }
    pre { background: #f0f9eb; color: #529b2e; }
  }
}
.protocol-tip-dialog .protocol-tip { font-size: 14px; }
.theme-dark,
.theme-dark-blue,
.theme-green {
  .protocol-tip {
    color: #f5f5f7;
    code {
      background: rgba(255, 255, 255, 0.1);
      color: #ff9f9f;
    }
    pre {
      background: rgba(255, 255, 255, 0.06);
      color: #e5e5ea;
    }
    &__cur {
      border-top-color: rgba(255, 255, 255, 0.16);
      p { color: #30d158; }
      pre { background: rgba(48, 209, 88, 0.12); color: #7ee29a; }
    }
  }
}
.theme-dark,
.theme-dark-blue,
.theme-green {
  .table-show__item:hover {
    background: rgba(255, 255, 255, 0.04);
  }
  .table-show__label {
    color: rgba(255, 255, 255, 0.45);
  }
}
</style>

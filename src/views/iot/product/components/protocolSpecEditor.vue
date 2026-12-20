<template>
  <div class="spec">
    <el-radio-group v-model="spec.kind" size="mini">
      <el-radio-button v-if="allowNone" label="none">不设置</el-radio-button>
      <el-radio-button label="path">报文路径</el-radio-button>
      <el-radio-button label="current">当前时间</el-radio-button>
      <el-radio-button label="const">常量</el-radio-button>
      <el-radio-button label="json">自定义 JSON</el-radio-button>
    </el-radio-group>

    <div v-if="spec.kind === 'path'" class="spec__line">
      <el-input v-model="spec.path" size="small" placeholder="如 data/flow，数组用 items/1（下标从 1 开始）">
        <template slot="prepend">#</template>
      </el-input>
    </div>

    <div v-if="spec.kind === 'current'" class="spec__line muted">
      取平台当前时间，单位为秒的 unix 时间戳（<code>${CURRENT_TIME}</code>）
    </div>

    <div v-if="spec.kind === 'const'" class="spec__line spec__row">
      <el-select v-model="spec.constType" size="small" style="width:100px;" @change="onConstTypeChange">
        <el-option label="字符串" value="string" />
        <el-option label="数字" value="number" />
        <el-option label="布尔" value="boolean" />
      </el-select>
      <el-select v-if="spec.constType === 'boolean'" v-model="spec.constText" size="small" style="width:120px;">
        <el-option label="true" value="true" />
        <el-option label="false" value="false" />
      </el-select>
      <el-input v-else v-model="spec.constText" size="small" placeholder="常量值" style="flex:1;" />
    </div>

    <div v-if="spec.kind === 'json'" class="spec__line">
      <el-input v-model="spec.jsonText" type="textarea" :autosize="{ minRows: 3, maxRows: 12 }"
                class="mono" placeholder='如 {"ref": "#a", "format": {"type": "float"}}' />
      <div class="muted">对象和数组里的每个成员会各自按取值规则解析。适用于上面选项表达不了的写法。</div>
    </div>

    <template v-if="spec.kind === 'path' || spec.kind === 'current'">
      <div class="spec__line spec__row">
        <span class="spec__label">格式转换</span>
        <el-select v-model="spec.fmt" size="small" style="width:220px;">
          <el-option label="不转换" value="none" />
          <el-option label="文本（string）" value="string" />
          <el-option label="时间文本转 unix 秒（datetime）" value="datetime" />
          <el-option label="数值换算（float / int …）" value="number" />
        </el-select>
      </div>
      <div v-if="spec.fmt === 'number'" class="spec__line spec__row">
        <span class="spec__label"></span>
        <el-select v-model="spec.numType" size="small" filterable allow-create default-first-option style="width:150px;">
          <el-option label="float：带小数点的字符串（"12" 会失败）" value="float" />
          <el-option label="int：整数字符串（"12.5" 会失败）" value="int" />
          <el-option label="integer：值本身是数字" value="integer" />
        </el-select>
        <el-input v-model="spec.rate" size="small" placeholder="倍率，默认 1" class="num" />
        <el-input v-model="spec.offset" size="small" placeholder="偏移，默认 0" class="num" />
        <el-input v-model="spec.precision" size="small" placeholder="小数位" class="num" />
      </div>
      <div v-if="spec.fmt === 'number'" class="spec__line muted spec__indent">
        结果 = 值 × 倍率 + 偏移，再按小数位四舍五入。物模型里的 rate / offset 还会再换算一次，避免重复配置。
      </div>
      <div v-if="spec.fmt === 'datetime'" class="spec__line muted spec__indent">
        如 <code>20251216144034</code> 转成 unix 秒。
      </div>

      <div class="spec__line spec__row">
        <span class="spec__label">正则处理</span>
        <el-switch v-model="spec.reOn" />
      </div>
      <template v-if="spec.reOn">
        <div class="spec__line spec__row">
          <span class="spec__label"></span>
          <el-input v-model="spec.re" size="small" placeholder="正则表达式，如 T=([0-9]+)H=([0-9]+)" class="mono" style="flex:1;" />
        </div>
        <div class="spec__line spec__row">
          <span class="spec__label"></span>
          <el-radio-group v-model="spec.reMode" size="mini">
            <el-radio-button label="keys">按捕获组命名（keys）</el-radio-button>
            <el-radio-button label="replace">替换（replace）</el-radio-button>
          </el-radio-group>
        </div>
        <div class="spec__line spec__row">
          <span class="spec__label"></span>
          <el-select v-if="spec.reMode === 'keys'" v-model="spec.keys" multiple filterable allow-create default-first-option
                     size="small" placeholder="按捕获组顺序输入名称，回车确认" style="flex:1;" />
          <el-input v-else v-model="spec.replace" size="small" placeholder="替换成的内容，留空表示删除匹配部分" style="flex:1;" />
        </div>
        <div class="spec__line muted spec__indent">
          取到的值必须是字符串（format 已转成数字的不行）。keys 模式得到对象，不匹配时返回原字符串；replace 模式得到替换后的字符串。
        </div>
      </template>
    </template>
  </div>
</template>
<script>
export default {
  name: 'ProtocolSpecEditor',
  props: {
    spec: { type: Object, required: true },
    allowNone: { type: Boolean, default: false }
  },
  methods: {
    onConstTypeChange(type) {
      if (type === 'boolean') this.spec.constText = 'true';
      else if (this.spec.constText === 'true' || this.spec.constText === 'false') this.spec.constText = '';
    }
  }
};
</script>
<style lang="scss" scoped>
.spec {
  &__line { margin-top: 8px; }
  &__row { display: flex; align-items: center; gap: 8px; }
  &__label { width: 60px; flex: none; color: #606266; font-size: 13px; }
  &__indent { padding-left: 68px; }
}
.num { width: 110px; }
.muted { color: #909399; font-size: 12px; line-height: 1.5; }
.mono ::v-deep input, .mono ::v-deep textarea, .mono.el-input ::v-deep .el-input__inner {
  font-family: Menlo, Consolas, monospace;
  font-size: 13px;
}
</style>

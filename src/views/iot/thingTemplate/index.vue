<template>
  <div class="app-container thing-template">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" class="tt-search">
      <el-form-item label="名称" prop="dictLabel">
        <el-input v-model="queryParams.dictLabel" placeholder="请输入物模型名称" clearable @keyup.enter.native="handleQuery" />
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="queryParams.status" placeholder="状态" clearable>
          <el-option v-for="d in dict.type.sys_normal_disable" :key="d.value" :label="d.label" :value="d.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="字段" prop="fieldKeyword">
        <el-input v-model="fieldKeyword" placeholder="字段标识/名称（仅过滤当前页）" clearable style="width: 240px" />
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
        <el-button icon="el-icon-refresh" size="mini" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button type="primary" plain icon="el-icon-plus" size="mini" @click="handleAdd" v-hasPermi="['system:dict:add']">新增</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button type="danger" plain icon="el-icon-delete" size="mini" :disabled="!selection.length" @click="handleBatchDelete" v-hasPermi="['system:dict:remove']">删除</el-button>
      </el-col>
    </el-row>

    <el-table v-loading="loading" :data="displayRows" row-key="dictCode" empty-text="暂无公共物模型" @selection-change="onSelectionChange">
      <el-table-column type="selection" width="50" align="center" fixed="left" />
      <el-table-column label="名称" prop="dictLabel" min-width="160" show-overflow-tooltip />
      <el-table-column label="字段数" align="center" width="90">
        <template slot-scope="{ row }">
          <el-tag v-if="row.parseError" size="mini" type="danger">格式错误</el-tag>
          <span v-else>{{ row.fields.length }}</span>
        </template>
      </el-table-column>
      <el-table-column label="字段预览" min-width="260">
        <template slot-scope="{ row }">
          <span v-if="row.parseError" class="tt-error">—</span>
          <span v-else-if="!row.fields.length" class="tt-secondary">无字段</span>
          <template v-else>
            <el-tag v-for="(f, i) in row.fields.slice(0, 3)" :key="i" size="mini" effect="plain" type="info" class="tt-tag">{{ f && (f.title || f.name) || '-' }}</el-tag>
            <span v-if="row.fields.length > 3" class="tt-secondary">+{{ row.fields.length - 3 }}</span>
          </template>
        </template>
      </el-table-column>
      <el-table-column label="备注" prop="remark" min-width="140" show-overflow-tooltip>
        <template slot-scope="{ row }"><span class="tt-secondary">{{ row.remark || '—' }}</span></template>
      </el-table-column>
      <el-table-column label="状态" align="center" width="90">
        <template slot-scope="{ row }">
          <dict-tag :options="dict.type.sys_normal_disable" :value="row.status" />
        </template>
      </el-table-column>
      <el-table-column label="更新时间" width="165">
        <template slot-scope="{ row }">
          <span class="tt-secondary">{{ parseTime(row.updateTime || row.createTime) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="center" fixed="right" width="220" class-name="small-padding fixed-width">
        <template slot-scope="{ row }">
          <el-button size="mini" type="text" icon="el-icon-edit" @click="handleEdit(row)" v-hasPermi="['system:dict:edit']">编辑</el-button>
          <el-button size="mini" type="text" icon="el-icon-document-copy" @click="handleCopy(row)" v-hasPermi="['system:dict:add']">复制</el-button>
          <el-button size="mini" type="text" icon="el-icon-download" @click="handleExport(row)" v-hasPermi="['system:dict:export']">导出</el-button>
        </template>
      </el-table-column>
    </el-table>
    <pagination v-show="total > 0" :total="total" :page.sync="queryParams.pageNum" :limit.sync="queryParams.pageSize" @pagination="getList" />

    <el-drawer
      :title="form.dictCode ? '编辑公共物模型' : '新增公共物模型'"
      :visible.sync="open"
      :size="drawerSize"
      direction="rtl"
      append-to-body
      :close-on-press-escape="false"
      :wrapperClosable="false"
    >
      <div class="tt-drawer">
        <el-form ref="form" :model="form" :rules="rules" label-width="80px" size="small">
          <el-row :gutter="16">
            <el-col :xs="24" :sm="12">
              <el-form-item label="名称" prop="dictLabel">
                <el-input v-model="form.dictLabel" placeholder="请输入物模型名称" />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="6">
              <el-form-item label="状态" prop="status">
                <el-radio-group v-model="form.status">
                  <el-radio v-for="d in dict.type.sys_normal_disable" :key="d.value" :label="d.value">{{ d.label }}</el-radio>
                </el-radio-group>
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="6">
              <el-form-item label="排序" prop="dictSort">
                <el-input-number v-model="form.dictSort" controls-position="right" :min="0" style="width: 100%" />
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item label="备注" prop="remark">
                <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="请输入备注" />
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>

        <el-alert v-if="jsonBroken" type="warning" :closable="false" show-icon style="margin-bottom: 10px"
                  title="当前内容不是合法 JSON，可视化编辑已禁用，请在「JSON 源码」页签修复。" />

        <el-tabs v-model="activeTab" type="border-card" :before-leave="beforeLeaveTab">
          <el-tab-pane label="可视化编辑" name="visual" :disabled="jsonBroken && activeTab !== 'visual'">
            <ThingEditor v-if="open" standalone :product="emptyProduct" :tabThing="things" @updateThing="onUpdateThing" />
          </el-tab-pane>
          <el-tab-pane label="JSON 源码" name="json">
            <el-input v-model="jsonText" type="textarea" :rows="22" class="tt-code" spellcheck="false" placeholder="[ { &quot;name&quot;: &quot;temp&quot;, &quot;title&quot;: &quot;温度&quot; } ]" @input="onJsonInput" />
          </el-tab-pane>
        </el-tabs>

        <div class="tt-footer">
          <el-button size="small" @click="open = false">取消</el-button>
          <el-button size="small" type="primary" :loading="saving" @click="submitForm">保存</el-button>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script>
import { listData, getData, addData, updateData, delData } from '@/api/system/dict/data'
import ThingEditor from '@/views/iot/product/components/thingEditor.vue'

const DICT_TYPE = 'iot_product_thing'

// 校验物模型数组，返回错误文案；通过返回 ''
function validateThings(arr) {
  if (!Array.isArray(arr)) return '物模型内容必须是 JSON 数组'
  const seen = {}
  for (let i = 0; i < arr.length; i++) {
    const item = arr[i]
    const n = i + 1
    if (!item || typeof item !== 'object' || Array.isArray(item)) return `第 ${n} 项必须是对象`
    const name = typeof item.name === 'string' ? item.name.trim() : item.name
    if (name === undefined || name === null || name === '') return `第 ${n} 项缺少必填字段 name（字段标识）`
    if (seen[name] !== undefined) return `第 ${n} 项 name「${name}」与第 ${seen[name]} 项重复`
    seen[name] = n
    const title = typeof item.title === 'string' ? item.title.trim() : item.title
    if (title === undefined || title === null || title === '') return `第 ${n} 项（${name}）缺少必填字段 title（属性名）`
  }
  return ''
}

function parseFields(text) {
  try {
    const v = JSON.parse(text)
    return Array.isArray(v) ? { fields: v } : { fields: [], parseError: true }
  } catch (e) {
    return { fields: [], parseError: true }
  }
}

export default {
  name: 'ThingTemplate',
  components: { ThingEditor },
  dicts: ['sys_normal_disable'],
  data() {
    return {
      loading: false,
      saving: false,
      total: 0,
      dataList: [],
      selection: [],
      fieldKeyword: '',
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        dictType: DICT_TYPE,
        dictLabel: undefined,
        status: undefined,
        'orderBy[desc]': 'createTime'
      },
      open: false,
      form: {},
      rules: {
        dictLabel: [{ required: true, message: '名称不能为空', trigger: 'blur' }]
      },
      activeTab: 'visual',
      things: [],
      jsonText: '[]',
      jsonBroken: false,
      emptyProduct: {},
      winWidth: window.innerWidth
    }
  },
  computed: {
    drawerSize() {
      return this.winWidth < 768 ? '100%' : '80%'
    },
    displayRows() {
      const kw = (this.fieldKeyword || '').trim().toLowerCase()
      const rows = this.dataList.map(r => ({ ...r, ...parseFields(r.dictValue) }))
      if (!kw) return rows
      return rows.filter(r => r.fields.some(f => f && (String(f.name || '').toLowerCase().includes(kw) || String(f.title || '').toLowerCase().includes(kw))))
    }
  },
  created() {
    this.getList()
  },
  mounted() {
    window.addEventListener('resize', this.onResize)
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.onResize)
  },
  methods: {
    onResize() {
      this.winWidth = window.innerWidth
    },
    onSelectionChange(rows) {
      this.selection = rows
    },
    getList() {
      // 翻页、搜索、刷新后清空选择
      this.selection = []
      this.loading = true
      listData(this.queryParams).then(res => {
        this.dataList = res.rows || []
        this.total = res.total || 0
      }).finally(() => { this.loading = false })
    },
    handleQuery() {
      this.queryParams.pageNum = 1
      this.getList()
    },
    resetQuery() {
      this.resetForm('queryForm')
      this.fieldKeyword = ''
      this.handleQuery()
    },
    reset() {
      this.form = { dictCode: undefined, dictLabel: '', dictSort: 0, status: '0', remark: '', dictType: DICT_TYPE, listClass: 'code' }
    },
    openDrawer(text) {
      this.activeTab = 'visual'
      this.jsonBroken = false
      this.things = []
      this.jsonText = '[]'
      const t = text === undefined || text === null || text === '' ? '[]' : text
      try {
        const v = JSON.parse(t)
        if (!Array.isArray(v)) throw new Error('not array')
        this.things = v
        this.jsonText = JSON.stringify(v, null, 2)
      } catch (e) {
        // 历史坏数据：只能在源码页签修复
        this.jsonBroken = true
        this.jsonText = String(t)
        this.activeTab = 'json'
        this.$modal.msgWarning('该物模型内容不是合法的 JSON 数组，请在「JSON 源码」页签修复')
      }
      this.open = true
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate())
    },
    handleAdd() {
      this.reset()
      this.openDrawer('[]')
    },
    handleEdit(row) {
      this.reset()
      getData(row.dictCode).then(res => {
        const d = res.data || row
        this.form = { ...this.form, ...d, dictType: DICT_TYPE, listClass: 'code' }
        this.openDrawer(d.dictValue)
      })
    },
    handleCopy(row) {
      const data = {
        dictLabel: (row.dictLabel || '') + '-副本',
        dictValue: row.dictValue,
        dictSort: row.dictSort,
        status: row.status,
        remark: row.remark,
        dictType: DICT_TYPE,
        listClass: 'code'
      }
      addData(data).then(() => {
        this.$modal.msgSuccess('复制成功')
        this.afterChange()
      })
    },
    // delData 的 URL 是 /system/dict_data/{dictCode}，批量支持情况未确认，这里逐条删除并汇总结果
    handleBatchDelete() {
      const rows = this.selection.slice()
      if (!rows.length) return
      const names = rows.slice(0, 3).map(r => '"' + r.dictLabel + '"').join('、') + (rows.length > 3 ? ' 等' : '')
      this.$modal.confirm('将删除 ' + rows.length + ' 条公共物模型：' + names + '。是否确认删除？').then(async () => {
        let ok = 0
        let fail = 0
        for (const r of rows) {
          try {
            await delData(r.dictCode)
            ok++
          } catch (e) {
            fail++
          }
        }
        if (fail) this.$modal.msgWarning('删除完成：成功 ' + ok + ' 条，失败 ' + fail + ' 条')
        else this.$modal.msgSuccess('已删除 ' + ok + ' 条')
        this.afterChange()
      }).catch(() => {})
    },
    handleExport(row) {
      let data = row.dictValue || ''
      try { data = JSON.stringify(JSON.parse(data), null, 2) } catch (e) { /* 原样导出 */ }
      const blob = new Blob([data], { type: 'application/json;charset=utf-8' })
      this.$download.saveAs(blob, (row.dictLabel || 'thing') + '.json')
    },
    afterChange() {
      this.$store.dispatch('dict/removeDict', DICT_TYPE)
      this.getList()
    },
    // 可视化 -> 源码
    onUpdateThing(arr) {
      this.things = arr
      this.jsonText = JSON.stringify(arr, null, 2)
    },
    onJsonInput() {
      // 编辑源码时实时判断是否仍是合法数组，用于控制可视化页签
      try {
        this.jsonBroken = !Array.isArray(JSON.parse(this.jsonText))
      } catch (e) {
        this.jsonBroken = true
      }
    },
    // 源码 -> 可视化
    beforeLeaveTab(active, old) {
      if (old === 'json' && active === 'visual') {
        try {
          const v = JSON.parse(this.jsonText)
          if (!Array.isArray(v)) throw new Error('not array')
          this.things = v
          this.jsonBroken = false
        } catch (e) {
          this.jsonBroken = true
          this.$modal.msgError('JSON 源码不是合法的数组，无法切换到可视化编辑')
          return false
        }
      }
      return true
    },
    submitForm() {
      this.$refs.form.validate(valid => {
        if (!valid) return
        let arr
        try {
          arr = JSON.parse(this.jsonText)
        } catch (e) {
          this.activeTab = 'json'
          return this.$modal.msgError('JSON 格式错误：' + e.message)
        }
        const err = validateThings(arr)
        if (err) {
          this.activeTab = 'json'
          return this.$modal.msgError(err)
        }
        const data = { ...this.form, dictType: DICT_TYPE, listClass: 'code', dictValue: JSON.stringify(arr) }
        this.saving = true
        const req = data.dictCode ? updateData(data) : addData(data)
        req.then(() => {
          this.$modal.msgSuccess(data.dictCode ? '修改成功' : '新增成功')
          this.open = false
          this.afterChange()
        }).finally(() => { this.saving = false })
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.tt-search {
  padding: 16px 16px 0;
  margin-bottom: 12px;
  border: 1px solid rgba(128, 128, 128, 0.16);
  border-radius: 4px;
}
.tt-tag { margin-right: 4px; }
.tt-secondary { color: #909399; font-size: 12px; }
.tt-error { color: #f56c6c; }
.tt-drawer {
  padding: 0 20px 20px;
  overflow-y: auto;
  height: 100%;
  box-sizing: border-box;
}
.tt-footer {
  margin-top: 16px;
  text-align: right;
}
.tt-code ::v-deep textarea {
  font-family: Menlo, Monaco, Consolas, 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.5;
}
</style>

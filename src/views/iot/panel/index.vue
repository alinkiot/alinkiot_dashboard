<template>
  <div class="app-container panel-mgr">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" class="pm-search">
      <el-form-item label="名称" prop="name">
        <el-input v-model="queryParams.name" placeholder="请输入面板名称" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="标识" prop="value">
        <el-input v-model="queryParams.value" placeholder="请输入面板标识" clearable style="width: 180px" />
      </el-form-item>
      <el-form-item label="类型" prop="type">
        <el-select v-model="queryParams.type" placeholder="全部类型" clearable style="width: 120px">
          <el-option v-for="t in filterTypeOptions" :key="t.value" :label="t.label" :value="t.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="状态" prop="status">
        <el-select v-model="queryParams.status" placeholder="状态" clearable style="width: 110px">
          <el-option v-for="d in dict.type.sys_normal_disable" :key="d.value" :label="d.label" :value="d.value" />
        </el-select>
      </el-form-item>
      <el-form-item>
        <el-button icon="el-icon-refresh" size="mini" @click="resetQuery">重置</el-button>
      </el-form-item>
    </el-form>

    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-button type="primary" plain icon="el-icon-plus" size="mini" @click="handleAdd" v-hasPermi="['system:dict:add']">新增面板</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button plain icon="el-icon-refresh-right" size="mini" @click="getList">刷新</el-button>
      </el-col>
    </el-row>

    <div v-loading="loading" class="pm-body">
      <el-row :gutter="16">
        <el-col v-for="card in cards" :key="card.key" :xs="24" :sm="8" :md="8" :lg="6" :xl="6" class="pm-col">
          <div class="pm-card" :class="{ 'is-disabled': card.status === '1' }">
            <div class="pm-preview" @click="handlePreview(card)">
              <span v-if="card.isDefault || card.isBuiltin" class="pm-badge">{{ card.isDefault ? '默认样式' : '内置' }}</span>
              <!-- 默认面板：纯 CSS 示意，不挂载 defaultBox -->
              <div v-if="card.isDefault" class="pm-mock">
                <div class="pm-mock-head"><i /><i /><i /></div>
                <div class="pm-mock-stats"><b /><b /><b /></div>
                <div class="pm-mock-chart"><s style="height: 40%" /><s style="height: 70%" /><s style="height: 55%" /><s style="height: 90%" /><s style="height: 65%" /><s style="height: 80%" /></div>
                <div class="pm-mock-btns"><u /><u /></div>
              </div>
              <div v-else-if="card.isBuiltin" class="pm-placeholder"><i :class="card.icon" /><span class="pm-file">内置面板</span></div>
              <img v-else-if="card.thumbSrc && !broken[card.key]" :src="card.thumbSrc" class="pm-img" alt="" @error="$set(broken, card.key, true)" />
              <div v-else class="pm-placeholder">
                <i :class="card.icon" />
                <span class="pm-file" :title="card.fileName">{{ card.fileName || '未上传文件' }}</span>
              </div>
              <div class="pm-mask"><i class="el-icon-view" /> 预览</div>
            </div>
            <div class="pm-info">
              <div class="pm-title-row">
                <span class="pm-name" :title="card.dictLabel">{{ card.dictLabel }}</span>
                <el-tag size="mini" :type="card.typeTag" effect="plain">{{ card.typeLabel }}</el-tag>
              </div>
              <div class="pm-meta">
                <span class="pm-secondary">标识：</span><span class="pm-value" :title="card.value">{{ card.value }}</span>
              </div>
              <div class="pm-meta">
                <dict-tag v-if="card.status !== undefined" :options="dict.type.sys_normal_disable" :value="card.status" />
                <span class="pm-secondary pm-sort">排序 {{ card.dictSort }}</span>
                <el-tag v-if="card.parseError" size="mini" type="danger">内容格式错误</el-tag>
              </div>
              <el-tooltip :content="card.remark || '无备注'" placement="top" :disabled="!card.remark" :open-delay="300">
                <div class="pm-remark">{{ card.remark || '无备注' }}</div>
              </el-tooltip>
            </div>
            <div class="pm-actions">
              <el-button size="mini" type="text" icon="el-icon-view" @click="handlePreview(card)">预览</el-button>
              <el-button size="mini" type="text" icon="el-icon-edit" :disabled="!card.row" @click="handleEdit(card)" v-hasPermi="['system:dict:edit']">编辑</el-button>
              <el-button v-if="!card.isDefault && !card.isBuiltin" size="mini" type="text" icon="el-icon-delete" class="pm-remove" @click="handleDelete(card)" v-hasPermi="['system:dict:remove']">删除</el-button>
            </div>
          </div>
        </el-col>
      </el-row>
      <el-empty v-if="!loading && cards.length === 0" description="暂无符合条件的面板" />
    </div>

    <!-- 预览 -->
    <el-dialog :title="'预览：' + (previewCard && previewCard.dictLabel || '')" :visible.sync="previewOpen" :width="dialogWidth" :fullscreen="isSmall" append-to-body destroy-on-close>
      <div v-if="previewCard" class="pm-pv">
        <div v-if="previewCard.isDefault" class="pm-pv-tip">
          默认样式由系统内置的设备面板渲染，需要在设备详情页查看实际效果。
          <div class="pm-mock pm-mock-large">
            <div class="pm-mock-head"><i /><i /><i /></div>
            <div class="pm-mock-stats"><b /><b /><b /></div>
            <div class="pm-mock-chart"><s style="height: 40%" /><s style="height: 70%" /><s style="height: 55%" /><s style="height: 90%" /><s style="height: 65%" /><s style="height: 80%" /></div>
            <div class="pm-mock-btns"><u /><u /></div>
          </div>
        </div>
        <div v-else-if="previewCard.isBuiltin" class="pm-pv-file">
          <i :class="previewCard.icon" />
          <p>内置面板（标识：{{ previewCard.value }}）</p>
          <p class="pm-secondary">无可预览的页面文件，请以设备详情页的实际展示为准。</p>
        </div>
        <template v-else-if="previewCard.type === 'html'">
          <el-alert type="info" :closable="false" show-icon class="pm-pv-alert"
                    title="使用模拟设备渲染，面板内通过 SceneSDK 读取设备数据的部分会显示为空或报错，属正常现象。" />
          <SceneHtml v-if="previewCard.path" :key="previewCard.key" :device="mockDevice" :html-path="previewCard.path" :realtime-data="mockRealtime" />
          <el-empty v-else description="该面板未上传 HTML 文件" />
        </template>
        <div v-else-if="previewCard.type === 'image'" class="pm-pv-image">
          <img v-if="previewCard.pathSrc" :src="previewCard.pathSrc" alt="" />
          <el-empty v-else description="未上传图片" />
        </div>
        <div v-else class="pm-pv-file">
          <i class="el-icon-document" />
          <p>{{ previewCard.fileName || '未上传文件' }}</p>
          <el-link v-if="previewCard.pathSrc" type="primary" :href="previewCard.pathSrc" target="_blank">打开文件</el-link>
        </div>
      </div>
    </el-dialog>

    <!-- 新增 / 编辑 -->
    <el-dialog :title="editTitle" :visible.sync="open" :width="dialogWidthForm" :fullscreen="isSmall" append-to-body :close-on-click-modal="false">
      <el-form ref="form" :model="form" :rules="rules" label-width="90px" size="small">
        <el-form-item label="名称" prop="dictLabel">
          <el-input v-model="form.dictLabel" placeholder="请输入面板名称" />
        </el-form-item>
        <template v-if="!editingFixed">
          <el-form-item label="标识" prop="value">
            <el-input v-model="form.value" placeholder="全局唯一，产品的「品类」按此值关联，例如 dji_drone" />
          </el-form-item>
          <el-form-item label="类型" prop="type">
            <el-radio-group v-model="form.type">
              <el-radio v-for="t in typeOptions" :key="t.value" :label="t.value">{{ t.label }}</el-radio>
            </el-radio-group>
          </el-form-item>
          <el-form-item label="面板文件" prop="path">
            <FileUpload :key="'f-' + form.type + '-' + uploadKey" :limit="1" :fileType="mainFileTypes" :fileSize="20" :value="form.path" replaceExisting @input="onPathInput" />
          </el-form-item>
          <el-form-item label="缩略图" prop="thumb">
            <FileUpload :key="'t-' + uploadKey" :limit="1" :fileType="imageTypes" :fileSize="5" :value="form.thumb" replaceExisting :isShowTip="false" @input="onThumbInput" />
            <div class="pm-secondary pm-tip">可选，用于列表卡片展示。图片类型面板直接使用面板文件作缩略图。</div>
          </el-form-item>
        </template>
        <el-alert v-else type="info" :closable="false" show-icon class="pm-pv-alert"
                  :title="editingBuiltin ? '内置面板的标识与类型固定（标识：' + form.value + '），仅可修改名称、备注、排序、状态。' : '默认样式的标识与内容固定，仅可修改名称、备注、排序。'" />
        <el-row :gutter="12">
          <el-col :span="editingFixed && !editingBuiltin ? 24 : 12">
            <el-form-item label="排序" prop="dictSort">
              <el-input-number v-model="form.dictSort" controls-position="right" :min="0" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col v-if="!editingFixed || editingBuiltin" :span="12">
            <el-form-item label="状态" prop="status">
              <el-radio-group v-model="form.status">
                <el-radio v-for="d in dict.type.sys_normal_disable" :key="d.value" :label="d.value">{{ d.label }}</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="备注" prop="remark">
          <el-input v-model="form.remark" type="textarea" :rows="2" placeholder="请输入备注" />
        </el-form-item>
      </el-form>
      <div slot="footer">
        <el-button size="small" @click="open = false">取消</el-button>
        <el-button size="small" type="primary" :loading="saving" @click="submitForm">保存</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import { listData, getData, addData, updateData, delData } from '@/api/system/dict/data'
import { queryObject } from '@/api/iot/table'
import { parsePanelDict, tryParsePanelDict, buildPanelValue } from '@/utils/dict/media'
import { isExternal } from '@/utils/validate'
import FileUpload from '@/components/FileUpload/index.vue'
import SceneHtml from '@/views/iot/scene/components/sceneHtml.vue'

const DICT_TYPE = 'iot_product_mgr'
const DEFAULT_VALUE = 'default'

const TYPE_META = {
  default: { label: '默认', tag: 'success', icon: 'el-icon-s-platform' },
  builtin: { label: '内置', tag: 'success', icon: 'el-icon-set-up' },
  html: { label: 'HTML', tag: 'primary', icon: 'el-icon-s-management' },
  image: { label: '图片', tag: 'warning', icon: 'el-icon-picture-outline' },
  file: { label: '文件', tag: 'info', icon: 'el-icon-document' }
}

function fullUrl(path) {
  if (!path) return ''
  const real = String(path).split(',')[0]
  if (!real) return ''
  if (isExternal(real)) return real
  return process.env.VUE_APP_BASE_API + real
}

function fileNameOf(path) {
  const real = String(path || '').split(',')[0]
  return real.slice(real.lastIndexOf('/') + 1)
}

export default {
  name: 'PanelManage',
  components: { FileUpload, SceneHtml },
  dicts: ['sys_normal_disable'],
  data() {
    const validateValue = (rule, value, callback) => {
      const v = (value || '').trim()
      if (!v) return callback(new Error('标识不能为空'))
      if (v === DEFAULT_VALUE) return callback(new Error('default 是默认样式的保留标识'))
      const dup = this.dataList.some(r => r.dictCode !== this.form.dictCode && this.rowValue(r) === v)
      if (dup) return callback(new Error('标识已被其他面板使用'))
      callback()
    }
    const validatePath = (rule, value, callback) => {
      if (!this.form.path) return callback(new Error('请上传面板文件'))
      callback()
    }
    return {
      loading: false,
      saving: false,
      dataList: [],
      broken: {},
      queryParams: { name: '', value: '', type: '', status: '' },
      typeOptions: [
        { value: 'html', label: 'HTML' },
        { value: 'image', label: '图片' },
        { value: 'file', label: '文件' }
      ],
      open: false,
      editingDefault: false,
      editingBuiltin: false,
      uploadKey: 0,
      form: {},
      rules: {
        dictLabel: [{ required: true, message: '名称不能为空', trigger: 'blur' }],
        value: [{ required: true, validator: validateValue, trigger: 'blur' }],
        type: [{ required: true, message: '请选择类型', trigger: 'change' }],
        path: [{ validator: validatePath, trigger: 'change' }]
      },
      previewOpen: false,
      previewCard: null,
      // 预览用的最小模拟设备：无真实 id，SDK 读取设备数据会失败并返回错误，不会写入任何数据
      mockDevice: { id: 0, addr: 'preview-device', name: '预览设备', product: null },
      mockRealtime: {},
      winWidth: window.innerWidth
    }
  },
  computed: {
    isSmall() { return this.winWidth < 768 },
    dialogWidth() { return '80%' },
    dialogWidthForm() { return '640px' },
    imageTypes() { return ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'] },
    mainFileTypes() {
      if (this.form.type === 'html') return ['html', 'htm']
      if (this.form.type === 'image') return this.imageTypes
      return ['doc', 'xls', 'ppt', 'txt', 'pdf', 'csv', 'zip', 'html', 'htm', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg']
    },
    editingFixed() { return this.editingDefault || this.editingBuiltin },
    filterTypeOptions() {
      return [{ value: 'default', label: '默认' }, { value: 'builtin', label: '内置' }].concat(this.typeOptions)
    },
    editTitle() {
      if (this.editingDefault) return '编辑默认样式'
      if (this.editingBuiltin) return '编辑内置面板'
      return this.form.dictCode ? '编辑面板' : '新增面板'
    },
    allCards() {
      const defaultRow = this.dataList.find(r => this.isDefaultRow(r))
      const first = this.buildCard(defaultRow || { dictLabel: '默认面板', dictValue: DEFAULT_VALUE, dictSort: 0, remark: '未在字典中找到 default 数据' }, 'default', !!defaultRow)
      const bySort = (a, b) => (a.dictSort || 0) - (b.dictSort || 0)
      const builtins = this.dataList.filter(r => this.isBuiltinRow(r)).sort(bySort).map(r => this.buildCard(r, 'builtin', true))
      const others = this.dataList
        .filter(r => !this.isDefaultRow(r) && !this.isBuiltinRow(r))
        .sort(bySort)
        .map(r => this.buildCard(r, 'file', true))
      return [first].concat(builtins, others)
    },
    cards() {
      const q = this.queryParams
      const name = (q.name || '').trim().toLowerCase()
      const value = (q.value || '').trim().toLowerCase()
      return this.allCards.filter(c => {
        if (name && !String(c.dictLabel || '').toLowerCase().includes(name)) return false
        if (value && !String(c.value || '').toLowerCase().includes(value)) return false
        if (q.type && c.type !== q.type) return false
        if (q.status && c.status !== q.status) return false
        return true
      })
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
    onResize() { this.winWidth = window.innerWidth },
    // 新旧格式统一解析（旧：普通字符串=builtin；新：JSON）。不看 listClass
    // 默认面板：type=builtin 且 value=default
    isDefaultRow(r) {
      const p = tryParsePanelDict(r)
      return !!p && p.type === 'builtin' && p.value === DEFAULT_VALUE
    },
    // 内置面板：type=builtin 且 value 不是 default（如 ezviz、bpq）
    isBuiltinRow(r) {
      const p = tryParsePanelDict(r)
      return !!p && p.type === 'builtin' && p.value !== DEFAULT_VALUE
    },
    rowValue(r) {
      const p = tryParsePanelDict(r)
      return p ? p.value : String(r.dictValue || '').trim()
    },
    buildCard(r, kind, exists) {
      const isDefault = kind === 'default'
      const isBuiltin = kind === 'builtin'
      const card = {
        key: r.dictCode !== undefined ? 'c' + r.dictCode : 'default',
        row: exists ? r : null,
        isDefault,
        isBuiltin,
        dictLabel: r.dictLabel,
        dictSort: r.dictSort === undefined ? 0 : r.dictSort,
        remark: r.remark,
        status: isDefault && !exists ? undefined : r.status,
        value: DEFAULT_VALUE,
        type: isBuiltin ? 'builtin' : 'default',
        path: '',
        thumb: '',
        parseError: false
      }
      if (isBuiltin && exists) {
        const m = tryParsePanelDict(r)
        card.value = m.value
        card.thumb = m.thumb || ''
      } else if (isDefault && exists) {
        card.thumb = (tryParsePanelDict(r) || {}).thumb || ''
      } else if (!isDefault && !isBuiltin) {
        try {
          const m = parsePanelDict(r)
          card.value = m.value
          card.type = m.type
          card.path = m.path
          card.thumb = m.thumb || ''
        } catch (e) {
          card.parseError = true
          card.value = String(r.dictValue || '')
          card.type = 'file'
        }
      }
      const meta = TYPE_META[card.type]
      card.typeLabel = meta.label
      card.typeTag = meta.tag
      card.icon = isBuiltin && card.value === 'ezviz' ? 'el-icon-video-camera' : meta.icon
      card.pathSrc = fullUrl(card.path)
      card.fileName = fileNameOf(card.path)
      // 图片类型用面板文件本身；其它类型用可选缩略图
      card.thumbSrc = card.type === 'image' ? card.pathSrc : fullUrl(card.thumb)
      return card
    },
    getList() {
      this.loading = true
      this.broken = {}
      // 面板数量很少，一次取全量（pageSize 500），搜索在前端完成，便于同时做标识唯一性校验
      listData({ pageNum: 1, pageSize: 500, dictType: DICT_TYPE, 'orderBy[asc]': 'dictSort' }).then(res => {
        this.dataList = res.rows || []
      }).finally(() => { this.loading = false })
    },
    resetQuery() {
      this.queryParams = { name: '', value: '', type: '', status: '' }
    },
    afterChange() {
      this.$store.dispatch('dict/removeDict', DICT_TYPE)
      this.getList()
    },
    resetForm0() {
      this.uploadKey++
      this.form = { dictCode: undefined, dictLabel: '', value: '', type: 'html', path: '', thumb: '', dictSort: this.dataList.length + 1, status: '0', remark: '' }
    },
    handleAdd() {
      this.editingDefault = false
      this.editingBuiltin = false
      this.resetForm0()
      this.open = true
      this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate())
    },
    handleEdit(card) {
      if (!card.row) return
      getData(card.row.dictCode).then(res => {
        const d = res.data || card.row
        this.editingDefault = card.isDefault
        this.editingBuiltin = card.isBuiltin
        this.resetForm0()
        const base = { dictCode: d.dictCode, dictLabel: d.dictLabel, dictSort: d.dictSort, status: d.status, remark: d.remark }
        if (card.isDefault || card.isBuiltin) {
          this.form = { ...this.form, ...base, value: card.value, thumb: card.thumb || '', _raw: d }
        } else {
          let m = { type: 'html', value: '', path: '' }
          try { m = parsePanelDict(d) } catch (e) { this.$modal.msgWarning('面板内容格式无效，请重新填写标识并上传文件') }
          this.form = { ...this.form, ...base, value: m.value, type: m.type, path: m.path, thumb: m.thumb || '', _raw: d }
        }
        this.open = true
        this.$nextTick(() => this.$refs.form && this.$refs.form.clearValidate())
      })
    },
    onPathInput(v) {
      this.$set(this.form, 'path', v)
      this.$refs.form && this.$refs.form.validateField('path')
    },
    onThumbInput(v) {
      this.$set(this.form, 'thumb', v)
    },
    submitForm() {
      this.$refs.form.validate(valid => {
        if (!valid) return
        const f = this.form
        let data
        if (this.editingFixed) {
          // 默认样式只改名称、备注、排序；内置面板另可改状态；标识不变，
          // 保存一律写统一 JSON 格式（旧格式普通字符串在这里被转换）、listClass='file'，保留 thumb
          data = {
            ...f._raw,
            dictLabel: f.dictLabel,
            remark: f.remark,
            dictSort: f.dictSort,
            listClass: 'file',
            dictValue: buildPanelValue({ type: 'builtin', value: f.value, path: '', thumb: f.thumb })
          }
          if (this.editingBuiltin) data.status = f.status
        } else {
          data = {
            ...(f._raw || {}),
            dictCode: f.dictCode,
            dictLabel: f.dictLabel,
            dictSort: f.dictSort,
            status: f.status,
            remark: f.remark,
            dictType: DICT_TYPE,
            listClass: 'file',
            dictValue: buildPanelValue({ type: f.type, value: f.value.trim(), path: f.path, thumb: f.thumb })
          }
        }
        this.saving = true
        const req = data.dictCode ? updateData(data) : addData(data)
        req.then(() => {
          this.$modal.msgSuccess(data.dictCode ? '修改成功' : '新增成功')
          this.open = false
          this.afterChange()
        }).finally(() => { this.saving = false })
      })
    },
    handlePreview(card) {
      this.previewCard = card
      this.previewOpen = true
    },
    async handleDelete(card) {
      let tip = ''
      try {
        // 产品的 category 等于面板标识即为引用；用通用表查询接口取 total，仅统计当前账号可见的产品
        const res = await queryObject('product', { category: card.value, pageNum: 1, pageSize: 1 })
        if (typeof res.total === 'number') tip = `当前账号可见的产品中有 ${res.total} 个引用该面板。`
      } catch (e) { /* 查不到引用数时只提示风险 */ }
      if (!tip) tip = '无法统计引用该面板的产品数量。'
      this.$modal.confirm(`${tip}删除"${card.dictLabel}"后，品类为「${card.value}」的产品将显示为默认面板或空面板。是否确认删除？`).then(() => delData(card.row.dictCode)).then(() => {
        this.$modal.msgSuccess('删除成功')
        this.afterChange()
      }).catch(() => {})
    }
  }
}
</script>

<style lang="scss" scoped>
.pm-search {
  padding: 16px 16px 0;
  margin-bottom: 12px;
  border: 1px solid rgba(128, 128, 128, 0.16);
  border-radius: 4px;
}
.pm-secondary { color: #909399; font-size: 12px; }
.pm-col { margin-bottom: 16px; }
.pm-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 6px;
  overflow: hidden;
  transition: box-shadow 0.2s, border-color 0.2s;
  &:hover { border-color: #409eff; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12); }
  &.is-disabled { opacity: 0.65; }
}
.pm-preview {
  position: relative;
  height: 160px;
  overflow: hidden;
  cursor: pointer;
  background: rgba(128, 128, 128, 0.1);
  &:hover .pm-mask { opacity: 1; }
}
.pm-img { width: 100%; height: 100%; object-fit: cover; display: block; }
.pm-placeholder {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #909399;
  padding: 0 12px;
  i { font-size: 44px; margin-bottom: 8px; }
  .pm-file { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
}
.pm-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  color: #fff;
  background: rgba(0, 0, 0, 0.45);
  opacity: 0;
  transition: opacity 0.2s;
}
.pm-badge {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 1;
  padding: 0 8px;
  line-height: 20px;
  font-size: 12px;
  color: #fff;
  background: #67c23a;
  border-radius: 3px;
}
.pm-info { padding: 10px 12px 4px; flex: 1; min-width: 0; }
.pm-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.pm-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.pm-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 12px;
  min-width: 0;
}
.pm-value { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: Menlo, Monaco, Consolas, monospace; }
.pm-sort { margin-left: auto; }
.pm-remark {
  font-size: 12px;
  color: #909399;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 4px;
}
.pm-actions {
  display: flex;
  gap: 8px;
  padding: 4px 12px 8px;
  border-top: 1px solid rgba(128, 128, 128, 0.12);
}
.pm-remove { color: #f56c6c; margin-left: auto; }
.pm-tip { line-height: 1.5; margin-top: 4px; }

/* 默认面板示意（纯 CSS） */
.pm-mock {
  height: 100%;
  padding: 10px 12px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: linear-gradient(135deg, rgba(64, 158, 255, 0.12), rgba(103, 194, 58, 0.1));
  i { display: inline-block; width: 8px; height: 8px; margin-right: 4px; border-radius: 50%; background: rgba(128, 128, 128, 0.5); }
  .pm-mock-stats { display: flex; gap: 8px; b { flex: 1; height: 26px; border-radius: 4px; background: rgba(64, 158, 255, 0.35); } }
  .pm-mock-chart { flex: 1; display: flex; align-items: flex-end; gap: 6px; s { flex: 1; border-radius: 2px 2px 0 0; background: rgba(103, 194, 58, 0.55); } }
  .pm-mock-btns { display: flex; gap: 8px; u { width: 44px; height: 14px; border-radius: 3px; background: rgba(230, 162, 60, 0.6); } }
}
.pm-mock-large { height: 320px; margin-top: 12px; border-radius: 6px; }

.pm-pv-alert { margin-bottom: 10px; }
.pm-pv-image { text-align: center; img { max-width: 100%; max-height: 70vh; } }
.pm-pv-file { text-align: center; padding: 40px 0; i { font-size: 56px; color: #909399; } }

@media (max-width: 768px) {
  .pm-search { padding: 12px 12px 0; }
}
</style>

<template>
  <el-dialog title="克隆公共库" :visible="visible" width="760px" append-to-body class="thing-clone-dialog" @update:visible="$emit('update:visible', $event)" @open="onOpen">
    <el-select v-model="selectedCode" filterable clearable placeholder="请选择模板标签" :loading="loading" class="clone-select" popper-class="thing-clone-popper" :filter-method="filterOptions" @visible-change="onVisibleChange" @change="onChange">
      <el-option v-for="item in filteredOptions" :key="item.dictCode" :label="item.dictLabel" :value="item.dictCode">
        <div class="opt-label">{{ item.dictLabel }}</div>
        <div v-if="item.remark" class="opt-remark" :title="item.remark">{{ item.remark }}</div>
      </el-option>
    </el-select>
    <div v-if="current && parseError" class="clone-error">{{ parseError }}</div>
    <el-table v-else-if="current" :data="fields" border size="small" max-height="360" class="clone-table" empty-text="该模板没有字段">
      <el-table-column label="标识符" prop="name" min-width="120" show-overflow-tooltip>
        <template slot-scope="scope">{{ show(scope.row.name) }}</template>
      </el-table-column>
      <el-table-column label="名称" prop="title" min-width="120" show-overflow-tooltip>
        <template slot-scope="scope">{{ show(scope.row.title) }}</template>
      </el-table-column>
      <el-table-column label="数据类型" prop="type" min-width="90" show-overflow-tooltip>
        <template slot-scope="scope">{{ show(scope.row.type) }}</template>
      </el-table-column>
      <el-table-column label="读写/单位" min-width="110" show-overflow-tooltip>
        <template slot-scope="scope">{{ show(scope.row.access) }} / {{ show(scope.row.unit) }}</template>
      </el-table-column>
      <el-table-column label="备注" prop="remark" min-width="140" show-overflow-tooltip>
        <template slot-scope="scope">{{ show(scope.row.remark) }}</template>
      </el-table-column>
    </el-table>
    <div slot="footer">
      <el-button size="mini" @click="$emit('update:visible', false)">取消</el-button>
      <el-button size="mini" type="primary" :disabled="!current || !!parseError" @click="confirm">确定克隆</el-button>
    </div>
  </el-dialog>
</template>

<script>
import { listData } from "@/api/system/dict/data";

export default {
  name: "ThingCloneDialog",
  props: { visible: Boolean },
  data() {
    return { loading: false, options: [], keyword: '', selectedCode: undefined, current: null, fields: [], parseError: '' };
  },
  computed: {
    filteredOptions() {
      const k = this.keyword.trim().toLowerCase();
      if (!k) return this.options;
      return this.options.filter(o => String(o.dictLabel || '').toLowerCase().includes(k) || String(o.remark || '').toLowerCase().includes(k));
    }
  },
  methods: {
    filterOptions(q) {
      this.keyword = q || '';
    },
    onVisibleChange(v) {
      if (v) this.keyword = '';
    },
    show(v) {
      return v === undefined || v === null || v === '' ? '--' : v;
    },
    onOpen() {
      this.selectedCode = undefined;
      this.onChange();
      this.loading = true;
      // 一次取全量（字典数据接口为分页接口，取较大页容量）
      listData({ dictType: 'iot_product_thing', pageNum: 1, pageSize: 1000, status: '0' }).then(res => {
        // status '0' 为正常（启用）；后端已过滤，前端兜底，status 缺失视为启用
        this.options = (res.rows || []).filter(o => o.status === undefined || o.status === null || o.status === '' || String(o.status) === '0');
      }).finally(() => { this.loading = false; });
    },
    onChange() {
      this.current = this.options.find(o => o.dictCode === this.selectedCode) || null;
      this.fields = [];
      this.parseError = '';
      if (!this.current) return;
      try {
        const data = JSON.parse(this.current.dictValue);
        if (!Array.isArray(data)) throw new Error('not array');
        this.fields = data;
      } catch (e) {
        this.parseError = '模板内容格式不正确，无法解析';
      }
    },
    confirm() {
      if (!this.current || this.parseError) return;
      this.$emit('confirm', this.current);
    }
  }
};
</script>

<style lang="scss" scoped>
.clone-select { width: 100%; }
.clone-error { margin-top: 12px; color: #ff3b30; font-size: 13px; }
.clone-table { width: 100%; margin-top: 12px; }
::v-deep .el-dialog { max-width: 94vw; }
</style>

<style lang="scss">
.thing-clone-popper .el-select-dropdown__item {
  height: auto;
  line-height: 1.4;
  padding-top: 7px;
  padding-bottom: 7px;
  .opt-label {
    font-size: 14px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .opt-remark {
    margin-top: 2px;
    font-size: 12px;
    color: #909399;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>

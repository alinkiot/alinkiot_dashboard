import { listData } from "@/api/system/dict/data";

// 字典专用表格的公共逻辑：取数、分页、搜索、刷新、操作回调。
// 各专用组件只负责定义自己的表格列（columns）与单元格渲染。
export default {
  props: {
    dictType: { type: String, required: true },
    refresh: { type: Boolean, default: false },
    buttons: { type: Array, default: () => [] },
    showToolbar: { type: Boolean, default: false }
  },
  data() {
    return {
      loading: false,
      showSearch: true,
      total: 0,
      dataList: [],
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        dictLabel: undefined,
        status: undefined
      }
    };
  },
  created() {
    this.getList();
  },
  methods: {
    getList() {
      this.loading = true;
      const params = { ...this.queryParams, dictType: this.dictType };
      listData(params).then(res => {
        this.dataList = res.rows || [];
        this.total = res.total || 0;
        this.loading = false;
      }).catch(() => {
        this.loading = false;
      });
    },
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    resetQuery() {
      this.queryParams.dictLabel = undefined;
      this.queryParams.status = undefined;
      this.handleQuery();
    },
    handleClick(button, row) {
      this.$emit('click', button, row);
    },
    // 解析 dictValue：JSON 则得到对象/数组，否则返回原始字符串
    parseValue(value) {
      if (value === null || value === undefined || value === '') return value;
      try {
        return JSON.parse(value);
      } catch (e) {
        return value;
      }
    }
  },
  watch: {
    refresh() {
      this.getList();
    }
  }
};

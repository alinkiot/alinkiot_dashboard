<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch" class="search-form">
      <el-form-item label="所属项目" prop="project" class="site-project-item">
        <el-select
          v-model="selectedProjectId"
          placeholder="请选择项目"
          filterable
          :disabled="projectLocked"
          @change="handleProjectChange"
        >
          <el-option
            v-for="proj in projectOptions"
            :key="proj.id"
            :label="proj.title"
            :value="proj.id"
          />
        </el-select>
      </el-form-item>
    </el-form>
    <el-row :gutter="10" class="mb8">
      <el-col :span="1.5">
        <el-tooltip class="item" effect="dark" :content="project ? '新增配置':'选择项目后可以新增'" placement="bottom">
          <el-button :disabled="!project"
                     type="primary"
                     icon="el-icon-plus"
                     size="mini"
                     @click="handleAdd"
                     v-hasPermi="['system:config:add']"
          >新增配置</el-button>
        </el-tooltip>
      </el-col>
      <el-col :span="1.5">
        <el-button
          type="danger"
          icon="el-icon-delete"
          size="mini"
          :disabled="multiple"
          @click="handleDelete"
          v-hasPermi="['system:config:remove']"
        >删除配置</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button
          type="default"
          icon="el-icon-refresh"
          size="mini"
          :disabled="multiple"
          @click="handleRefreshCache"
          v-hasPermi="['system:config:remove']"
        >刷新配置</el-button>
      </el-col>
      <right-toolbar :showSearch.sync="showSearch" @queryTable="getList"></right-toolbar>
    </el-row>

    <div class="config-layout">
      <div class="config-select">
        <el-select v-model="queryParams.configKey" placeholder="请选择设置分类" @change="handleMenuSelect">
          <el-option
            v-for="dict in dict.type.iot_sys_config"
            :key="dict.value"
            :label="dict.label"
            :value="dict.value"
          />
        </el-select>
      </div>
      <div class="config-menu">
        <el-menu
          :default-active="queryParams.configKey"
          @select="handleMenuSelect">
          <el-menu-item
            v-for="dict in dict.type.iot_sys_config"
            :key="dict.value"
            :index="dict.value">
            <i :class="getConfigIcon(dict.value)"></i>
            <span slot="title">{{ dict.label }}</span>
          </el-menu-item>
        </el-menu>
      </div>
      <div class="config-table">
        <el-table v-loading="loading" :data="configList" @selection-change="handleSelectionChange">
          <el-table-column type="selection" width="55" align="center" />
          <el-table-column label="参数键名" align="center" prop="configKey"/>
          <el-table-column label="参数名称" align="center" prop="configName" :show-overflow-tooltip="true" />
          <el-table-column label="参数类型" align="center" prop="configType">
            <template slot-scope="scope">
              <el-tag>{{getCfgType(scope.row.configKey)}}</el-tag>
            </template>
          </el-table-column>
          <el-table-column v-if="!projectLocked" label="所属项目" align="center" prop="project" :formatter="formatProject" :show-overflow-tooltip="true" />
          <el-table-column label="参数说明" prop="remark" :show-overflow-tooltip="true" />
          <el-table-column label="前端配置" align="center" width="170">
            <template slot-scope="scope">
              <!-- 后端返回 visibility 时用下拉；旧环境（无该键）保持 config_type 开关 -->
              <el-select
                  v-if="hasVisibility(scope.row)"
                  v-model="scope.row.visibility"
                  size="mini"
                  @change="handleVisibilityChange(scope.row)"
              >
                <el-option
                  v-for="item in visibilityOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
              <el-switch
                  v-else
                  v-model="scope.row.configType"
                  active-value="Y"
                  inactive-value="N"
                  @change="handleStatusChange(scope.row)"
              ></el-switch>
            </template>
          </el-table-column>
          <el-table-column label="操作" align="center" class-name="small-padding fixed-width">
            <template slot-scope="scope">
              <el-button
                size="mini"
                type="text"
                icon="el-icon-edit-outline"
                v-hasPermi="['system:config:query']"
                @click="handleUpdate(scope.row)"
              >详情</el-button>
              <el-button
                size="mini"
                type="text"
                icon="el-icon-delete"
                @click="handleDelete(scope.row)"
                v-hasPermi="['system:config:remove']"
              >删除</el-button>
            </template>
          </el-table-column>
        </el-table>

        <pagination
          v-show="total>0"
          :total="total"
          :page.sync="queryParams.pageNum"
          :limit.sync="queryParams.pageSize"
          @pagination="getList"
        />
      </div>
    </div>
    <el-dialog
      title="编辑参数"
      :visible.sync="openEdit"
      width="450px">
      <el-form ref="formDict" :model="form" label-width="120px">
        <el-form-item label="参数类型">
          <el-tag v-if="form && form.configKey">{{getCfgType(form.configKey)}}</el-tag>
        </el-form-item>
        <el-form-item label="参数名称" prop="configName">
          <el-input v-model="form.configName" placeholder="请输入参数名称" />
        </el-form-item>
        <el-form-item label="参数说明" prop="remark">
          <el-input v-model="form.remark"  type="textarea" placeholder="请输入参数说明" />
        </el-form-item>
      </el-form>
      <span slot="footer" class="dialog-footer">
          <el-button type="primary" @click="handleEdit">保存</el-button>
      </span>
    </el-dialog>
    <!-- 添加或修改参数配置对话框 -->
    <el-drawer direction="rtl"
               :title="title"
               :visible.sync="open"
               size="550px">
      <el-form ref="form" :model="form" :rules="rules" label-width="120px" style="padding: 20px;">
        <CommForm :form="form" :isCreate="isCreate" :visibilityOptions="visibilityOptions" @edit="openEdit = true" />
        <WxDialog :form="form" @submit="submitForm" v-if="form.configKey === 'wechat'" />
        <SmsDialog :form="form" @submit="submitForm" v-else-if="form.configKey === 'sms'" />
        <MapDialog :form="form" @submit="submitForm" v-else-if="form.configKey === 'map'" />
        <WxMiniDialog :form="form" @submit="submitForm" v-else-if="form.configKey === 'wechat_mini'" />
        <SiteInfoDialog :form="form" :project="project" @submit="submitForm" v-else-if="form.configKey === 'site_info'" />
        <TdengineDialog :form="form" @submit="submitForm" v-else-if="form.configKey === 'tdengine'" />
        <RedisDialog :form="form" @submit="submitForm" v-else-if="form.configKey === 'redis'" />
        <MenuDlg :form="form" @submit="submitForm" v-else-if="form.configKey === 'menu'" />
        <ThemeDialog :form="form" @submit="submitForm" v-else-if="form.configKey === 'layout_setting'" />
        <MysqlDialog :form="form" @submit="submitForm" v-else-if="form.configKey === 'mysql'" />
        <AiDialog :form="form" @submit="submitForm" v-else-if="form.configKey === 'ai'" />
        <template v-else>
          <el-form-item label="参数键值" prop="configValue">
            <el-input v-model="form.configValue" placeholder="请输入参数键值" />
          </el-form-item>
          <div style="text-align: right;">
            <el-button size="mini" type="primary" @click="submitForm">确 定</el-button>
            <el-button size="mini" @click="cancel">取 消</el-button>
          </div>
        </template>
      </el-form>
    </el-drawer>
  </div>
</template>

<script>
import { listConfig, getConfig, delConfig, addConfig, updateConfig, refreshCache } from "@/api/system/config";
import { queryObject } from "@/api/iot/table";
import ImageDialog from "./components/imageDialog.vue"
import WxDialog from "./components/wxDialog.vue"
import AiDialog from "./components/aiDialog.vue"
import MapDialog from "./components/mapDialog.vue";
import SmsDialog from "./components/smsDialog.vue"
import SiteInfoDialog from "./components/siteInfoDialog.vue"
import ImagePreview from "@/components/ImagePreview/index.vue";
import WxMiniDialog from "./components/wxMiniDialog.vue";
import TdengineDialog from "./components/tdDialog.vue";
import RedisDialog from "./components/redisDialog.vue";
import MenuDlg from "./components/menuDialog.vue";
import CommForm from "@/views/system/config/components/commForm.vue";
import ThemeDialog from "@/views/system/config/components/themeDialog.vue";
import MysqlDialog from "@/views/system/config/components/mysqlDialog.vue";


export default {
  name: "Config",
  dicts: ['sys_yes_no','iot_sys_config','site_config_visibility'],
  components: {
    ThemeDialog,
    ImageDialog,
    WxDialog,
    SmsDialog,
    SiteInfoDialog,
    ImagePreview,
    MapDialog,
    WxMiniDialog,
    TdengineDialog,
    RedisDialog,
    MenuDlg,
    CommForm,
    MysqlDialog,
    AiDialog
  },
  data() {
    return {
      // 遮罩层
      loading: false,
      queryId: undefined,
      // 选中数组
      ids: [],
      // 非单个禁用
      single: true,
      // 非多个禁用
      multiple: true,
      // 显示搜索条件
      showSearch: true,
      // 总条数
      total: 0,
      // 参数表格数据
      configList: [],
      // 是否显示弹出层
      open: false,
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        configKey: undefined,
        project: undefined
      },
      project: undefined,
      projects: [],
      projectOptions: [],
      selectedProjectId: undefined,
      // 路由指定项目或从项目进入时锁定项目，与设备列表一致
      projectLocked: false,
      isCreate: true,
      // 表单参数
      form: {},
      openEdit: false,
      // 表单校验
      rules: {
        configName: [
          { required: true, message: "参数名称不能为空", trigger: "blur" }
        ],
        configKey: [
          { required: true, message: "参数键名不能为空", trigger: "blur" }
        ]
      }
    };
  },
  computed: {
    visibilityOptions() {
      const list = (this.dict && this.dict.type && this.dict.type.site_config_visibility) || []
      return list.map(d => ({ label: d.label, value: d.value }))
    },
    title() {
      const key = this.form.configKey
      if(key){
        const cfgs = this.dict.type.iot_sys_config
        const arr = cfgs.filter(item => { return item.value === key })
        return arr.length > 0 ? arr[0].label : '创建参数'
      }
      return '创建参数';
    }
  },
  watch: {
    'dict.type.iot_sys_config'(val) {
      if (val && val.length > 0 && !this.queryParams.configKey) {
        this.queryParams.configKey = val[0].value;
        this.getList();
      }
    },
    // 切换项目/项目ID 时（组件被复用、created 不再执行），重新按新路由初始化
    '$route'(to, from) {
      const toKey = to && to.query ? to.query.projectId : undefined;
      const fromKey = from && from.query ? from.query.projectId : undefined;
      const toProject = to && to.params ? to.params.project : undefined;
      const fromProject = from && from.params ? from.params.project : undefined;
      if (toKey !== fromKey || toProject !== fromProject) {
        this.initFromRoute();
      }
    }
  },
  created() {
    this.initFromRoute();
  },
  methods: {
    // 从当前路由初始化配置页（切换项目/项目ID 时可重复调用以刷新）
    async initFromRoute() {
      this.reset();
      // 重置选中项目与查询，避免沿用上一个项目的状态
      this.project = undefined;
      this.selectedProjectId = undefined;
      this.configList = [];
      this.total = 0;
      const configKey = this.$route.query.configKey;
      if(configKey){
        this.queryParams.configKey = configKey;
      }
      let preferProjectId = this.$route.query.projectId;
      // 路由没有显式指定项目时，从项目进入则默认选中当前项目
      if (!preferProjectId) {
        const current = await this.$store.dispatch('settings/ResolveProject');
        if (current) preferProjectId = current.id;
      }
      this.projectLocked = !!preferProjectId;
      // 加载项目列表，加载完后：优先用路由指定的项目，其次当前项目，否则默认选第一个
      this.loadProjectOptions(preferProjectId ? String(preferProjectId) : undefined);
    },
    // 加载项目下拉列表，加载完后自动选中 preferProjectId 指定的项目（不传则选第一个）
    loadProjectOptions(preferProjectId) {
      const pageSize = 100;
      const projectOptions = [];
      const projectIds = new Set();
      const loadPage = pageNum => queryObject('project', { pageNum, pageSize }).then(response => {
        const rows = Array.isArray(response.rows) ? response.rows : [];
        rows.forEach(p => {
          const id = String(p.id);
          if (!projectIds.has(id)) {
            projectIds.add(id);
            projectOptions.push(p);
          }
        });
        const total = Number(response.total);
        const hasLoadedAll = (total > 0 && projectOptions.length >= total) || rows.length < pageSize;
        if (!hasLoadedAll) {
          return loadPage(pageNum + 1);
        }
        this.projectOptions = projectOptions;
        if (projectOptions.length > 0) {
          // 优先用路由指定的项目，找不到则回退到第一个（回退时不锁定）
          const preferred = preferProjectId
            ? projectOptions.find(p => String(p.id) === preferProjectId)
            : undefined;
          if (!preferred) this.projectLocked = false;
          const target = preferred || projectOptions[0];
          this.selectedProjectId = target.id;
          this.selectProjectDone(target);
        }
      }).catch(() => {
        this.$modal && this.$modal.msgError && this.$modal.msgError('项目列表加载失败');
      });
      loadPage(1);
    },
    // 表格中按项目标识显示项目名称，项目已不存在时显示原标识
    formatProject(row) {
      const name = row.project;
      const matched = this.projectOptions.find(p => p.name === name);
      return matched ? matched.title : name;
    },
    getConfigIcon(configKey) {
      const iconMap = {
        wechat: 'el-icon-chat-dot-round',
        sms: 'el-icon-message',
        map: 'el-icon-location',
        wechat_mini: 'el-icon-mobile-phone',
        site_info: 'el-icon-s-home',
        menu: 'el-icon-menu',
        layout_setting: 'el-icon-brush',
        mysql: 'el-icon-coin',
        redis: 'el-icon-cpu',
        tdengine: 'el-icon-s-data',
        ai: 'el-icon-magic-stick'
      };
      return iconMap[configKey] || 'el-icon-setting';
    },
    getCfgType(configKey) {
      const cfgs = this.dict.type.iot_sys_config
      const arr = cfgs.filter(item => { return item.value === configKey })
      return arr.length > 0 ? arr[0].label : '自定义参数'
    },
    selectProjectDone(project) {
      if(project){
        this.project = project;
      }else{
        this.project = undefined;
      }
      this.handleQuery();
    },
    handleProjectChange(id) {
      const target = this.projectOptions.find(p => p.id === id);
      this.selectProjectDone(target || undefined);
    },
    /** 查询参数列表 */
    getList() {
      this.loading = true;
      const queryParams = {
        pageNum: this.queryParams.pageNum,
        pageSize: this.queryParams.pageSize,
        configKey: this.queryParams.configKey
      }
      if (this.project) {
        queryParams.project = this.project.name;
      }
      listConfig(this.addDateRange(queryParams, this.dateRange)).then(response => {
        this.configList = response.rows;
        this.total = response.total;
        this.loading = false;
      }).catch(() => {
        this.loading = false;
      });
    },
    // 字典 site_config_visibility 的选项；旧后端没有该字典时为空数组
    hasVisibility(row) {
      return !!row && row.visibility !== undefined && row.visibility !== null &&
        this.visibilityOptions.length > 0
    },
    handleVisibilityChange(row) {
      updateConfig({ configId: row.configId, visibility: row.visibility }).then(() => {
        this.$modal.msgSuccess("修改成功");
      }).catch(() => {
        this.getList();
      });
    },
    handleStatusChange(row){
      const data = {
        configId : row.configId,
        configType : row.configType
      };
      updateConfig(data).then(response => {
        this.$modal.msgSuccess("修改成功");
      });
    },
    // 取消按钮
    cancel() {
      this.open = false;
      this.reset();
    },
    // 表单重置
    reset() {
      this.form = {
        configId: undefined,
        configName: undefined,
        configKey: undefined,
        configValue: '',
        configType: "N",
        remark: ''
      };
      // 支持 visibility 的后端：新增默认「后端配置」（最安全，不对外返回）
      if (this.visibilityOptions.length > 0) {
        this.form.visibility = 'backend';
      }
      this.resetForm("form");
    },
    handleMenuSelect(index) {
      this.queryParams.configKey = index;
      this.queryParams.pageNum = 1;
      this.getList();
    },
    /** 搜索按钮操作 */
    handleQuery() {
      this.queryParams.pageNum = 1;
      this.getList();
    },
    /** 新增按钮操作 */
    handleAdd() {
      this.reset();
      if(this.queryParams.configKey){
        this.form.configKey = this.queryParams.configKey
      }
      this.isCreate = true;
      this.open = true;
    },
    // 多选框选中数据
    handleSelectionChange(selection) {
      this.ids = selection.map(item => item.configId)
      this.single = selection.length!==1
      this.multiple = !selection.length
    },
    /** 修改按钮操作 */
    handleUpdate(row) {
      this.reset();
      this.isCreate = false;
      const configId = row.configId
      getConfig(configId).then(response => {
        this.form = response.data;
        this.open = true;
      });
    },
    handleEdit(){
      this.openEdit = false;
      console.log(this.form)
      this.submitForm();
    },
    /** 提交按钮 */
    submitForm: function() {
      this.$refs["form"].validate(valid => {
        if (valid) {
          if (!this.isCreate) {
            updateConfig(this.form).then(response => {
              this.$modal.msgSuccess("修改成功");
              this.open = false;
              this.getList();
            });
          } else {
            const form = this.form;
            form.project = this.project.name;
            addConfig(this.form).then(response => {
              this.$modal.msgSuccess("新增成功");
              this.open = false;
              this.getList();
            });
          }
        }
      });
    },
    /** 删除按钮操作 */
    handleDelete(row) {
      const configIds = row.configId || this.ids;
      this.$modal.confirm('是否确认删除参数编号为"' + configIds + '"的数据项？').then(function() {
          return delConfig(configIds);
        }).then(() => {
          this.getList();
          this.$modal.msgSuccess("删除成功");
        }).catch(() => {});
    },
    /** 刷新缓存按钮操作 */
    handleRefreshCache(row) {
      const configIds = row.configId || this.ids;
      refreshCache(configIds).then(() => {
        this.$modal.msgSuccess("刷新成功");
      });
    }
  }
};
</script>
<style lang="scss" scoped>
/* 站点设置搜索区只有"所属项目"一个下拉框，没有动作按钮，
   覆盖全局 .search-form > .el-form-item:last-child 的 margin-left:auto，避免被推到最右侧 */
.search-form > .site-project-item:last-child {
  margin-left: 0;
}

.config-layout {
  display: flex;
  gap: 12px;

  .config-select {
    display: none;
  }

  .config-menu {
    width: 180px;
    flex-shrink: 0;
    border: 1px solid rgba(0, 0, 0, 0.08);
    border-radius: 4px;
    overflow: hidden;

    .el-menu {
      border-right: none;
    }

    .el-menu-item {
      height: 40px;
      line-height: 40px;
      font-size: 13px;
    }
  }

  .config-table {
    flex: 1;
    min-width: 0;
  }
}

@media (max-width: 768px) {
  .config-layout {
    flex-direction: column;

    .config-select {
      display: block;

      ::v-deep .el-select {
        width: 100%;
      }
    }

    .config-menu {
      display: none;
    }
  }
}
</style>


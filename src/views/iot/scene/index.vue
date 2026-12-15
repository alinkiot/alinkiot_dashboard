<template>
  <div class="app-container">
    <el-form :model="queryParams" ref="queryForm" size="small" :inline="true" v-show="showSearch && !quickMenuMode" class="search-form">
      <el-form-item label="所属项目" class="scene-project-filter">
        <el-select
          v-model="filterProjectId"
          placeholder="全部项目"
          clearable
          filterable
          :disabled="projectLocked"
          @change="handleProjectFilter"
        >
          <el-option
            v-for="item in projectsWithScenes"
            :key="item.id"
            :label="item.title"
            :value="item.id"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="场景名称" prop="title">
        <el-input v-model="queryParams.title" placeholder="请输入场景名称" clearable/>
      </el-form-item>
      <el-form-item>
        <el-button type="primary" icon="el-icon-search" size="mini" @click="handleQuery">搜索</el-button>
      </el-form-item>
    </el-form>
    <el-row :gutter="10" class="mb8" v-if="!quickMenuMode">
      <el-col :span="1.5">
        <el-button
          type="primary"
          icon="el-icon-plus"
          size="mini"
          @click="openDialog"
          v-hasPermi="['system:scene:add']"
        >新增</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button
          size="mini"
          icon="el-icon-edit-outline"
          :disabled="!selectedScene"
          @click="handleEdit(selectedScene)"
          v-hasPermi="['system:scene:edit']"
        >编辑</el-button>
      </el-col>
      <el-col :span="1.5">
        <el-button
          size="mini"
          type="danger"
          icon="el-icon-delete"
          :disabled="!selectedScene"
          @click="handleDelete(selectedScene)"
          v-hasPermi="['system:scene:remove']"
        >删除</el-button>
      </el-col>
      <right-toolbar
        class="scene-toolbar-actions"
        component="iot/scene/edit"
        :menuQuery='sceneQuery'
        :table="table"
        :showSearch.sync="showSearch"
        @queryTable="getList"
        @download="handleExport"/>
    </el-row>

    <div v-if="!quickMenuMode" class="scene-mobile-project">
      <span class="scene-mobile-project-label">项目</span>
      <el-select
        v-model="mobileProjectId"
        placeholder="选择项目"
        filterable
        :disabled="projectLocked"
      >
        <el-option
          v-for="item in projectList"
          :key="item.id"
          :label="item.title"
          :value="item.id"
        />
      </el-select>
    </div>

    <div class="scene-layout">
      <aside class="scene-project-menu" :class="{ 'is-collapsed': projectMenuCollapsed }">
        <div class="scene-project-menu-title">
          <span class="scene-menu-label">项目</span>
          <el-button
            type="text"
            class="scene-menu-toggle"
            :icon="projectMenuCollapsed ? 'el-icon-arrow-right' : 'el-icon-arrow-left'"
            :title="projectMenuCollapsed ? '展开项目栏' : '折叠项目栏'"
            @click="projectMenuCollapsed = !projectMenuCollapsed"
          />
        </div>
        <!-- 折叠态：菜单区域竖排显示「项目：当前项目名」 -->
        <div v-if="projectMenuCollapsed" class="collapsed-project-name" :title="activeProjectTitle">项目<span class="collapsed-project-colon">：</span>{{ activeProjectTitle }}</div>
        <el-menu ref="projectMenu" :default-active="activeProjectKey" :default-openeds="defaultOpenedProjects" unique-opened @select="handleMenuSelect" @open="handleProjectOpen">
          <el-submenu
            v-for="item in visibleProjects"
            :key="String(item.id)"
            :index="String(item.id)"
            class="scene-project-submenu"
          >
            <template slot="title">
              <i class="el-icon-folder" @click="handleProjectTitleClick(item)"></i>
              <span class="scene-project-name" @click="handleProjectTitleClick(item)">{{ item.title }}</span>
            </template>
            <el-menu-item v-if="loadingProjects[item.id]" :index="'loading-' + item.id" disabled class="scene-submenu-tip">
              <i class="el-icon-loading"></i> 加载中...
            </el-menu-item>
            <template v-else-if="scenesMap[item.id] && scenesMap[item.id].length">
              <el-menu-item
                v-for="scene in scenesMap[item.id]"
                :key="'scene-' + scene.id"
                :index="'scene-' + scene.id"
                class="scene-project-item"
              >
                <i v-if="scene.icon" class="scene-item-icon">
                  <svg-icon :icon-class="scene.icon"/>
                </i>
                <i v-else class="el-icon-monitor"></i>
                <span slot="title" class="scene-project-name">{{ scene.title }}</span>
              </el-menu-item>
            </template>
            <el-menu-item v-else-if="scenesMap[item.id]" :index="'empty-' + item.id" disabled class="scene-submenu-tip">
              暂无场景
            </el-menu-item>
          </el-submenu>
        </el-menu>
      </aside>
      <div class="scene-content">
        <!-- 选中场景时：直接内嵌渲染 -->
        <template v-if="selectedScene">
          <div class="scene-content-header">
            <div class="scene-header-title">
              <h2>{{ selectedScene.title }}</h2>
              <el-button
                v-if="!quickMenuMode"
                type="text"
                :icon="scenePreviewEdit ? 'el-icon-unlock' : 'el-icon-lock'"
                :style="scenePreviewEdit ? '' : 'color: silver'"
                :title="scenePreviewEdit ? '退出编辑' : '进入编辑'"
                @click="$refs.inlineScenePreview && $refs.inlineScenePreview.openEdit()"
                v-hasPermi="['system:scene:edit']"
              />
            </div>
            <el-button
              class="scene-mobile-back"
              size="mini"
              icon="el-icon-arrow-left"
              @click="selectedScene = null"
            >返回</el-button>
          </div>
          <ScenePreview ref="inlineScenePreview" :key="selectedScene.id" :scene-id="selectedScene.id" preview-only @edit-change="scenePreviewEdit = $event" />
        </template>

        <!-- 未选中场景时：显示卡片列表 -->
        <template v-else>
          <div class="scene-content-header">
            <div>
              <h2>{{ searchMode ? '搜索结果' : activeProjectTitle }}</h2>
              <span>{{ searchMode ? `找到 ${searchGroups.reduce((sum, g) => sum + g.scenes.length, 0)} 个匹配场景` : `共 ${total} 个场景` }}</span>
            </div>
          </div>
          <!-- 搜索结果：按项目分组展示匹配场景 -->
          <div v-if="searchMode" v-loading="loading" class="scene-search-results">
            <div v-for="group in searchGroups" :key="group.projectId" class="search-group">
              <div class="search-group-title">
                <i class="el-icon-folder-opened"></i>
                {{ group.projectTitle }}
                <span class="search-group-count">{{ group.scenes.length }}</span>
              </div>
              <div class="search-group-items">
                <div
                  v-for="scene in group.scenes"
                  :key="scene.id"
                  class="search-scene-item"
                  @click="selectSearchScene(scene)"
                >
                  <div class="search-scene-icon">
                    <svg-icon v-if="scene.icon" :icon-class="scene.icon"/>
                    <i v-else class="el-icon-monitor"></i>
                  </div>
                  <span class="search-scene-title">{{ scene.title }}</span>
                  <dict-tag
                    :options="dict.type.sys_normal_disable"
                    :value="scene.status"
                  />
                  <i class="el-icon-arrow-right search-scene-arrow"></i>
                </div>
              </div>
            </div>
            <el-empty v-if="!searchGroups.length" description="未找到匹配的场景" />
          </div>
          <div v-else v-loading="loading">
            <div v-if="tableList.length" class="scene-cards">
              <el-card v-for="sceneItem in tableList" :key="sceneItem.id" class="scene-card" shadow="never">
                <div class="scene-card-heading">
                  <el-checkbox
                    v-if="selectionMode"
                    :value="ids.includes(sceneItem.id)"
                    @change="checked => toggleSceneSelection(sceneItem, checked)"
                  />
                  <div class="scene-card-icon">
                    <svg-icon v-if="sceneItem.icon" :icon-class="sceneItem.icon"/>
                    <i v-else class="el-icon-monitor"></i>
                  </div>
                  <div class="scene-card-title">{{ sceneItem.title }}</div>
                  <dict-tag
                    class="scene-card-status"
                    :options="dict.type.sys_normal_disable"
                    :value="sceneItem.status"
                  />
                </div>
                <div class="scene-card-description">{{ sceneItem.remark || '暂无描述' }}</div>
                <div class="scene-card-footer">
                  <div class="scene-card-meta">
                    <span>ID: {{ sceneItem.id }}</span>
                    <span v-if="sceneItem.createTime">{{ parseTime(sceneItem.createTime, '{y}-{m}-{d}') }}</span>
                  </div>
                  <div class="scene-card-actions">
                    <el-button size="mini" type="text" icon="el-icon-info" @click="openScenePreview(sceneItem)">查看</el-button>
                    <el-button
                      v-if="!quickMenuMode"
                      size="mini"
                      type="text"
                      icon="el-icon-edit-outline"
                      @click="handleEdit(sceneItem)"
                      v-hasPermi="['system:scene:edit']"
                    >编辑</el-button>
                  </div>
                </div>
              </el-card>
            </div>
            <el-empty v-else-if="!loading" description="暂无场景" />
            <pagination
              v-show="total > 0"
              :total="total"
              :page.sync="queryParams.pageNum"
              :limit.sync="queryParams.pageSize"
              @pagination="getList"
            />
          </div>
        </template>
      </div>
    </div>
    <el-dialog title="创建/编辑场景" :visible.sync="open">
      <el-form ref="createForm" :model="scene" :rules="rules" label-width="100px" label-position="right">
        <el-form-item label="场景名称：" prop="title">
          <el-input v-model="scene.title" placeholder="请输入场景名称" />
        </el-form-item>
        <el-form-item label="场景图标" prop="icon">
          <el-popover
            placement="bottom-start"
            width="460"
            trigger="click"
            @show="$refs['iconSelect'].reset()"
          >
            <IconSelect ref="iconSelect" @selected="selected" />
            <el-input slot="reference" v-model="scene.icon" placeholder="点击选择图标" readonly>
              <svg-icon
                v-if="scene.icon"
                slot="prefix"
                :icon-class="scene.icon"
                class="el-input__icon"
                style="height: 32px;width: 16px;"
              />
              <i v-else slot="prefix" class="el-icon-search el-input__icon" />
            </el-input>
          </el-popover>
        </el-form-item>
        <InputTableSelect  :queryId="scene.project" showColumn="title" label="所属项目" table="project" @selectDone="editProjectDone" prop="project"/>
        <el-form-item label="视图列表：" prop="viewType">
          <el-select
            v-model="scene.viewType"
            multiple
            placeholder="视图类型"
            style="width: 100%;"
            clearable
          >
            <el-option
              v-for="dict in dict.type.iot_scene_type"
              :key="dict.value"
              :label="dict.label"
              :value="dict.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="自定义视图">
          <el-select
            class="custom-view-select"
            v-model="scene.customViewNames"
            multiple
            filterable
            allow-create
            default-first-option
            clearable
            style="width: 100%;"
            placeholder="输入名称后按回车添加标签"
          />
          <div class="custom-view-tip">每个标签会生成一个独立视图，可分别上传 AI 生成的 HTML 页面。</div>
        </el-form-item>
        <el-form-item label="是否禁用：" prop="status">
          <el-radio-group v-model="scene.status">
            <el-radio
                v-for="dict in dict.type.sys_normal_disable"
                :key="dict.value"
                :label="dict.value"
            >{{dict.label}}</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="备注：" prop="remark">
          <el-input v-model="scene.remark" rows="4" type="textarea" placeholder="请输入内容" />
        </el-form-item>
      </el-form>
      <div slot="footer" class="dialog-footer">
        <el-button size="mini" type="primary" @click="submitForm">确 定</el-button>
        <el-button size="mini" @click="cancel">取 消</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import InputTableSelect from "@/components/InputTableSelect";
import { queryObject, getObject, delObject, createObject, updateObject } from "@/api/iot/table";
import {validateCheck} from "@/assets/js/iot";
import IconSelect from "@/components/IconSelect/index.vue";
import ScenePreview from "./edit.vue";

export default {
  name: "Scene",
  dicts: [
    'sys_normal_disable',
    'iot_scene_type'
  ],
  components: {
    IconSelect,
    InputTableSelect,
    ScenePreview
  },
  data() {
    return {
      table: 'scene',
      desc: '场景',
      // 遮罩层
      loading: true,
      // 选中数组
      ids: [],
      // 场景快捷菜单进入（URL 带 ids）：纯查看模式，隐藏搜索栏与增删改工具栏
      quickMenuMode: false,
      selectionMode: false,
      // 非多个禁用
      multiple: true,
      // 显示搜索条件（顶部搜索区含所属项目筛选，默认展开）
      showSearch: true,
      // 总条数
      total: 0,
      // 表格数据
      tableList: [],
      scene: { },
      project: {},
      projectList: [],
      // 左侧项目栏是否折叠
      projectMenuCollapsed: false,
      // 按项目过滤：有值时左侧只显示该项目
      filterProjectId: '',
      // 从项目进入时锁定项目，与其它页面一致
      projectLocked: false,
      // el-menu 的 default-openeds 只在挂载时生效，切换过滤时通过改 key 重建菜单
      menuKey: 0,
      scenesMap: {},
      loadingProjects: {},
      defaultOpenedProjects: [],
      selectedScene: null,
      scenePreviewEdit: false,
      // 场景名搜索：跨项目匹配结果，按项目分组展示
      searchMode: false,
      searchGroups: [],
      sceneQuery: {},
      open: false,
      // 查询参数
      queryParams: {
        pageNum: 1,
        pageSize: 10,
        title: ''
      },
      // 表单参数
      form: {},
      // 表单校验
      rules: {
        title: [
          { required: true, message: "场景名称不能为空", trigger: "blur" }
        ],
        project: [
          { self: this, validator: validateCheck,required: true, message: "项目不能为空", trigger: "blur" }
        ],
        viewType: [
          { required: true, message: "场景视图不能为空", trigger: "blur" }
        ]
      }
    };
  },
  computed: {
    mobileProjectId: {
      get() {
        return this.project.id || '';
      },
      set(value) {
        const target = this.projectList.find(item => String(item.id) === String(value));
        if (!target) return;
        this.filterProjectId = target.id;
        this.handleProjectFilter(value);
      }
    },
    activeProjectKey() {
      return this.project.id ? String(this.project.id) : '';
    },
    activeProjectTitle() {
      return this.project.title || '项目';
    },
    getProjectTitle() {
      return id => {
        const found = this.projectList.find(item => String(item.id) === String(id));
        return found ? found.title : '项目 ' + id;
      };
    },
    // 仅包含已确认有场景的项目（场景未加载完成前不包含，避免闪烁）
    projectsWithScenes() {
      return this.projectList.filter(item => (this.scenesMap[String(item.id)] || []).length > 0);
    },
    visibleProjects() {
      const hasScenes = item => (this.scenesMap[String(item.id)] || []).length > 0;
      if (this.filterProjectId === '' || this.filterProjectId === undefined || this.filterProjectId === null) {
        return this.projectList.filter(hasScenes);
      }
      return this.projectList.filter(item => String(item.id) === String(this.filterProjectId) && hasScenes(item));
    }
  },
  async created() {
    // 场景快捷菜单进入：URL 带 ids（如 ?ids=21,22,23,24），直接定位并预览这几个场景，
    // 复用场景列表页的现代展示风格，与其它页面保持一致。
    const quickIds = this.$route.query.ids;
    if (quickIds) {
      this.quickMenuMode = true;
      this.showSearch = false;
      await this.initFromQuickMenu(quickIds);
      return;
    }
    // 从项目进入时，默认按当前项目过滤，并选中、展开该项目
    const current = await this.$store.dispatch('settings/ResolveProject');
    if (current) {
      this.project = current;
      this.filterProjectId = current.id;
      this.projectLocked = true;
    }
    this.getProjects();
    this.getList();
  },
  methods: {
    getProjects() {
      const pageSize = 100;
      const projects = [];
      const projectIds = new Set();
      const loadPage = pageNum => queryObject('project', { pageNum, pageSize }).then(response => {
        const rows = Array.isArray(response.rows) ? response.rows : [];
        const newProjects = rows.filter(item => {
          const id = String(item.id);
          if (projectIds.has(id)) {
            return false;
          }
          projectIds.add(id);
          return true;
        });
        projects.push(...newProjects);

        const total = Number(response.total);
        const hasLoadedAll = (total > 0 && projects.length >= total) || rows.length === 0 || newProjects.length === 0;
        if (!hasLoadedAll) {
          return loadPage(pageNum + 1);
        }
        this.projectList = projects;
        projects.forEach(item => this.loadProjectScenes(String(item.id)));
        if (!this.project.id && projects.length) {
          this.project = projects[0];
          this.queryParams.pageNum = 1;
          this.getList(); // getList 成功后会同步 scenesMap，第一个项目不需要额外加载
        }
      });
      return loadPage(1).catch(() => {
        this.$modal.msgError('项目列表加载失败');
      });
    },
    // 场景快捷菜单进入：按 ids 定位场景——加载所有项目构建左侧树，
    // 切到目标场景所属项目并预览第一个场景；ids 无匹配时回退正常列表。
    async initFromQuickMenu(ids) {
      this.loading = true;
      let scenes = [];
      try {
        const res = await getObject('scene', ids);
        const data = res && res.data;
        scenes = Array.isArray(data) ? data.filter(Boolean) : (data ? [data] : []);
      } catch (e) {
        scenes = [];
      }
      if (!scenes.length) {
        this.loading = false;
        this.$modal.msgError('快捷菜单中的场景不存在');
        // 回退正常列表
        const current = await this.$store.dispatch('settings/ResolveProject');
        if (current) {
          this.project = current;
          this.filterProjectId = current.id;
        }
        this.getProjects();
        this.getList();
        return;
      }
      // 解析场景的 viewType（与正常列表一致，供预览 tab 使用）
      scenes.forEach(item => {
        if (item.viewType && typeof item.viewType === 'string') {
          try { item.viewType = JSON.parse(item.viewType); } catch (e) { item.viewType = []; }
        } else if (!Array.isArray(item.viewType)) {
          item.viewType = [];
        }
      });
      // 定位到第一个场景所属项目：先占位，避免 getProjects 内部以默认项目抢先 getList
      const targetProjectId = scenes[0].project;
      if (targetProjectId !== undefined && targetProjectId !== null) {
        this.project = { id: targetProjectId };
        this.filterProjectId = targetProjectId;
        this.projectLocked = true;
      }
      await this.getProjects();
      if (targetProjectId !== undefined && targetProjectId !== null) {
        const target = this.projectList.find(item => String(item.id) === String(targetProjectId));
        if (target) this.project = target;
      }
      // 用 queryObjectProjectScenes 加载项目完整列表并预览目标场景；
      // 若该项目场景接口失败，仍用 ids 查到的场景直接预览。
      this.queryObjectProjectScenes(this.project.id, scenes[0]);
    },
    /** 查询列表 */
    getList() {
      this.loading = true;
      this.ids = [];
      this.multiple = true;
      const queryParams = {
        pageNum : this.queryParams.pageNum,
        pageSize: this.queryParams.pageSize,
        project: this.project.id
      };
      queryParams['title[like]'] = this.queryParams.title;
      this.sceneQuery = {
        project: this.project.id,
        'title[like]': this.queryParams.title
      };
      queryObject(this.table, queryParams).then(response => {
        this.tableList = response.rows || [];
        this.total = response.total || 0;
        this.loading = false;
        // 同步更新左侧树对应项目的场景列表
        if (this.project.id) {
          this.$set(this.scenesMap, String(this.project.id), this.tableList);
        }
      }).catch(() => {
        this.loading = false;
        this.tableList = [];
        this.total = 0;
        this.$modal.msgError('场景列表加载失败');
      });
    },
    // 选择图标
    selected(name) {
      this.scene.icon = name;
    },
    /** 搜索按钮操作 */
    handleQuery() {
      this.queryParams.pageNum = 1;
      const title = (this.queryParams.title || '').trim();
      if (title) {
        // 按场景名搜索：跨所有项目查找，结果按项目分组展示
        this.searchSceneByName(title);
      } else {
        this.exitSearchMode();
        this.getList();
      }
    },
    // 退出搜索结果模式，回到正常的项目场景列表
    exitSearchMode() {
      this.searchMode = false;
      this.searchGroups = [];
    },
    // 跨项目按名称查找场景，结果按项目分组；点击某个场景再由 selectSearchScene 定位并打开
    searchSceneByName(title) {
      this.loading = true;
      queryObject('scene', { pageNum: 1, pageSize: 200, 'title[like]': title }).then(response => {
        this.loading = false;
        const rows = response.rows || [];
        this.selectedScene = null;
        if (!rows.length) {
          this.searchGroups = [];
          this.searchMode = true;
          return;
        }
        // 按所属项目分组，保持后端返回顺序
        const groupMap = new Map();
        rows.forEach(scene => {
          const pid = String(scene.project);
          if (!groupMap.has(pid)) groupMap.set(pid, []);
          groupMap.get(pid).push(scene);
        });
        this.searchGroups = Array.from(groupMap, ([pid, scenes]) => ({
          projectId: pid,
          projectTitle: this.getProjectTitle(pid),
          scenes
        }));
        this.searchMode = true;
      }).catch(() => {
        this.loading = false;
        this.$modal.msgError('场景搜索失败');
      });
    },
    // 点击搜索结果中的场景：定位到所属项目，加载该项目列表并打开预览
    selectSearchScene(scene) {
      const projectId = scene.project;
      const target = this.projectList.find(item => String(item.id) === String(projectId));
      if (target) {
        this.filterProjectId = target.id;
        this.project = target;
      } else {
        this.filterProjectId = projectId;
        this.project = { id: projectId };
      }
      this.exitSearchMode();
      this.selectedScene = null;
      this.queryObjectProjectScenes(projectId, scene);
    },
    // 加载指定项目的完整场景列表，同步左侧树与右侧列表后打开目标场景
    queryObjectProjectScenes(projectId, scene) {
      const open = fullScene => {
        this.loading = false;
        this.openScenePreview(fullScene);
      };
      this.loading = true;
      queryObject('scene', { pageNum: 1, pageSize: 200, project: projectId }).then(res => {
        const list = res.rows || [];
        this.$set(this.scenesMap, String(projectId), list);
        this.tableList = list;
        this.total = res.total !== undefined ? res.total : list.length;
        open(list.find(item => String(item.id) === String(scene.id)) || scene);
      }).catch(() => open(scene));
    },
    toggleSceneSelection(sceneItem, checked) {
      const selected = new Set(this.ids);
      if (checked) {
        selected.add(sceneItem.id);
      } else {
        selected.delete(sceneItem.id);
      }
      this.ids = Array.from(selected);
      this.sceneQuery = { ids: this.ids.join(',') };
      this.multiple = this.ids.length === 0;
    },
    startSelection() {
      this.selectionMode = true;
      this.ids = [];
      this.multiple = true;
    },
    cancelSelection() {
      this.selectionMode = false;
      this.ids = [];
      this.multiple = true;
    },
    openScenePreview(row) {
      this.selectedScene = row;
      this.scenePreviewEdit = false;
    },
    handleEdit(row) {
      const scene = JSON.parse(JSON.stringify(row));
      scene['viewType'] = JSON.parse(scene.viewType);
      const customViews = scene.viewType.filter(item => item.indexOf('custom:') === 0);
      scene.viewType = scene.viewType.filter(item => item.indexOf('custom:') !== 0);
      scene.customViewNames = customViews
        .map(item => this.decodeCustomViewName(item.slice('custom:'.length)));
      this.scene = scene;
      // this.project = { id : row.project };
      this.open = true;
    },
    openDialog() {
      this.scene = { status : "0", viewType : [], customViewNames: [], project: this.project.id };
      this.open = true;
    },
    decodeCustomViewName(encodedName) {
      try {
        return decodeURIComponent(encodedName);
      } catch (error) {
        return encodedName;
      }
    },
    cancel() {
      this.open = false;
    },
    /** 提交按钮 */
    submitForm: function() {
      this.$refs["createForm"].validate(valid => {
        if (valid) {
          const viewType = (this.scene.viewType || []).filter(item => item !== '__custom_view__');
          const customViewNames = Array.from(new Set(
            (this.scene.customViewNames || []).map(name => name.trim()).filter(Boolean)
          ));
          viewType.push(...customViewNames.map(name => 'custom:' + encodeURIComponent(name)));
          this.scene.viewType = JSON.stringify(viewType);
          const scenePayload = { ...this.scene };
          delete scenePayload.customViewNames;
          if (this.scene.id !== undefined) {
            updateObject(this.table, scenePayload).then(response => {
              this.open = false;
              this.getList();
              this.$modal.msgSuccess("更新成功");
            });
          } else {
            createObject(this.table, scenePayload).then(response => {
              this.open = false;
              this.getList();
              this.$modal.msgSuccess("创建成功");
            });
          }
        }
      });
    },
    /** 删除按钮操作 */
    handleDelete(row) {
      const rowId = row && row.id;
      if (rowId === undefined && this.ids.length === 0) {
        return;
      }
      const ids = rowId !== undefined ? rowId : this.ids;
      const table = this.table;
      this.$modal.confirm('是否确认删除'+this.desc+'ID为"' + ids + '"的数据项？').then(function() {
        return delObject(table, ids);
      }).then(() => {
        this.cancelSelection();
        this.selectedScene = null;
        this.getList();
        this.$modal.msgSuccess("删除成功");
      }).catch(() => {});
    },
    /** 导出按钮操作 */
    handleExport() {
      this.download('system/export/'+ this.table, {
        ...this.queryParams,
        project: this.project.id,
      }, this.desc+`_${new Date().getTime()}.xlsx`)
    },
    editProjectDone(project) {
      this.scene.project = project.id;
    },
    handleMenuSelect(index) {
      if (index.startsWith('scene-')) {
        // 点击场景条目
        const sceneId = index.slice('scene-'.length);
        // 从所有已加载的 scenesMap 里找到对应场景对象
        let found = null;
        for (const pid of Object.keys(this.scenesMap)) {
          found = (this.scenesMap[pid] || []).find(s => String(s.id) === String(sceneId));
          if (found) break;
        }
        if (found) this.openScenePreview(found);
      }
      // 场景 tip 条目（loading/empty）不做任何处理
    },
    handleProjectFilter(projectId) {
      if (this.searchMode) this.exitSearchMode();
      if (projectId !== '' && projectId !== undefined && projectId !== null) {
        const target = this.projectList.find(item => String(item.id) === String(projectId));
        if (target && String(this.project.id) !== String(target.id)) {
          this.selectedScene = null;
          this.project = target;
          this.queryParams.pageNum = 1;
          this.getList();
        }
      }
      // 展开当前选中的项目；清空过滤时恢复显示全部项目，保持当前项目不变
      // 折叠所有项目（不重建菜单，避免重绘时节点闪现）
      this.$nextTick(() => {
        const menu = this.$refs.projectMenu;
        if (menu) {
          [...menu.openedMenus].forEach(index => menu.closeMenu(index));
        }
      });
    },
    handleProjectTitleClick(item) {
      this.selectedScene = null;
      if (this.project.id !== item.id) {
        this.project = item;
        this.queryParams.pageNum = 1;
        this.getList();
      }
    },
    handleProjectOpen(index) {
      // el-submenu 展开时：懒加载该项目场景（切换右侧在 handleProjectTitleClick 里处理）
      if (index.startsWith('scene-')) return;
      const projectId = index;
      this.loadProjectScenes(projectId);
    },
    loadProjectScenes(projectId) {
      if (this.scenesMap[projectId] !== undefined) return;
      this.$set(this.loadingProjects, projectId, true);
      queryObject('scene', { pageNum: 1, pageSize: 200, project: projectId }).then(response => {
        this.$set(this.scenesMap, projectId, response.rows || []);
      }).catch(() => {
        this.$set(this.scenesMap, projectId, []);
      }).finally(() => {
        this.$set(this.loadingProjects, projectId, false);
      });
    }
  }
};
</script>

<style lang="scss" scoped>
.scene-layout {
  display: flex;
  min-height: 420px;
  gap: 16px;
}

.scene-mobile-project {
  display: none;
}

.scene-header-title {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.scene-header-title h2 {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scene-mobile-back {
  display: none;
  flex: 0 0 auto;
}

::v-deep .scene-toolbar-actions {
  float: right;
}

.scene-project-menu {
  display: flex;
  min-height: 0;
  flex-direction: column;
  width: 248px;
  flex: 0 0 248px;
  padding: 6px;
  overflow: hidden;
  border: 1px solid rgba(127, 127, 127, 0.14);
  border-radius: 10px;

  ::v-deep .el-menu {
    min-height: 0;
    flex: 1;
    background: transparent;
    overflow-x: hidden;
    overflow-y: auto;
    border-right: 0;
  }

  ::v-deep .el-menu-item.scene-project-item {
    display: flex;
    align-items: center;
    gap: 12px;
    height: 44px;
    margin: 2px 0;
    padding: 0 12px !important;
    border-radius: 6px;
    line-height: 44px;
    font-size: 13px;
    position: relative;
    transition: background-color 0.18s ease, color 0.18s ease;

    > i {
      position: relative;
      z-index: 1;
      flex: 0 0 20px;
      margin: 0;
      color: #86868b;
      background-color: var(--ui-surface-raised, #fff);
      font-size: 16px;
      text-align: center;
    }

    > .el-menu-item__title {
      overflow: hidden;
      min-width: 0;
      flex: 1;
    }

    .scene-project-name {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &.scene-project-all {
      margin-bottom: 8px;
    }
  }

  ::v-deep .el-menu-item.scene-project-item:not(.is-active):hover {
    background-color: rgba(127, 127, 127, 0.08);
  }

  ::v-deep .el-menu-item.scene-project-item.is-active > i {
    color: currentColor;
  }

  // 子菜单中的树形连线需要向上溢出到父节点行；滚动容器只保留在最外层菜单。
  ::v-deep .el-submenu.scene-project-submenu > .el-menu {
    overflow: visible;
  }

  // 项目 submenu 标题行
  ::v-deep .el-submenu.scene-project-submenu > .el-submenu__title {
    display: flex;
    align-items: center;
    gap: 8px;
    height: 44px;
    margin: 2px 0;
    padding: 0 12px !important;
    border-radius: 6px;
    line-height: 44px;
    font-size: 13px;

    > i.el-icon-folder {
      color: #86868b;
      font-size: 16px;
    }

    .scene-project-name {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    &:hover {
      background-color: rgba(127, 127, 127, 0.08);
    }
  }

  // 展开时先从父图标下缘画出连接段，避免子菜单高度动画裁切首节点的上延线。
  ::v-deep .el-submenu.scene-project-submenu.is-opened > .el-submenu__title::after {
    content: '';
    position: absolute;
    left: 23px;
    top: calc(50% + 8px);
    width: 1px;
    height: calc(50% - 6px);
    background: rgba(127, 127, 127, 0.4);
    pointer-events: none;
  }

  // 场景条目（submenu 内的 menu-item）缩进
  ::v-deep .el-submenu.scene-project-submenu .el-menu-item.scene-project-item {
    padding-left: 32px !important;
    height: 38px;
    line-height: 38px;
    font-size: 12px;

    .scene-item-icon {
      font-style: normal;
      font-size: 15px;
      flex: 0 0 18px;
    }
  }

  // 子节点竖线贯穿同级节点，横线连接到节点图标。
  ::v-deep .el-submenu.scene-project-submenu > .el-menu .el-menu-item {
    position: relative;
    padding-left: 40px !important;

    &::before,
    &::after {
      content: '';
      position: absolute;
      background: rgba(127, 127, 127, 0.4);
      pointer-events: none;
    }

    &::before {
      left: 23px;
      top: -2px;
      bottom: -2px;
      width: 1px;
    }

    // 横线
    &::after {
      left: 23px;
      top: 50%;
      width: 28px;
      height: 1px;
    }

    &:last-child::before {
      bottom: 50%;
    }
  }

  ::v-deep .el-menu-item.scene-submenu-tip {
    padding-left: 32px !important;
    height: 32px;
    line-height: 32px;
    font-size: 12px;
    color: #86868b !important;
    cursor: default;
  }

  .scene-submenu-loading,
  .scene-submenu-empty {
    padding: 8px 32px;
    font-size: 12px;
    color: #c0c4cc;
  }
}

.scene-project-menu-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 4px 6px 8px;
  padding: 8px 8px 12px;
  border-bottom: 1px solid rgba(127, 127, 127, 0.14);
  color: inherit;
  font-size: 14px;
  font-weight: 500;
}

.scene-menu-toggle {
  padding: 2px;
  font-size: 15px;
  color: #86868b;

  &:hover {
    color: var(--current-color, #0071e3);
  }
}

// 折叠态：侧栏收成窄条，只留标题与展开按钮
// 菜单用 visibility 隐藏而非 v-show(display:none)，保留 el-menu 内部展开状态，
// 否则再次展开时树的展开节点会丢失、显示不全
.scene-project-menu.is-collapsed {
  width: 44px;
  flex-basis: 44px;
  padding: 6px 4px;
  align-items: center;

  .scene-project-menu-title {
    justify-content: center;
    width: 100%;
    margin: 4px 0 8px;
    padding: 8px 0 12px;
  }

  // 折叠态顶部只留折叠按钮，「项目」二字移到下面与项目名一起竖排显示
  .scene-menu-label {
    display: none;
  }

  .collapsed-project-name {
    writing-mode: vertical-rl;
    letter-spacing: 2px;
    color: #6e6e73;
    font-size: 13px;
    text-align: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    // 竖排模式下全角冒号默认会被旋转成「横躺」的两点，
    // 单独 upright 让冒号恢复上下两点的竖排形态（不影响项目名里的英文/数字）
    .collapsed-project-colon {
      text-orientation: upright;
    }
  }

  ::v-deep .el-menu {
    visibility: hidden;
  }
}

.scene-content {
  min-width: 0;
  flex: 1;

  // 内嵌预览下，让视图 tab 紧贴标题栏，和未选中时的场景列表一样紧凑
  ::v-deep .scene-preview-container {
    padding: 0;
  }
}

.scene-content-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 50px;
  margin: 0 0 14px;
  padding: 0 2px 12px;
  border-bottom: 1px solid rgba(127, 127, 127, 0.14);

  h2 {
    margin: 0;
    font-size: 18px;
    font-weight: 500;
    line-height: 24px;
  }

  span {
    display: block;
    margin-top: 4px;
    color: #86868b;
    font-size: 12px;
  }
}

.custom-view-tip {
  margin-top: 4px;
  color: #86868b;
  font-size: 12px;
  line-height: 1.5;
}

// 场景名搜索结果：按项目分组，每组内场景可点开预览
.scene-search-results {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.search-group-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(127, 127, 127, 0.14);
  font-size: 14px;
  font-weight: 500;
  color: var(--current-color, #0071e3);

  .search-group-count {
    font-size: 12px;
    font-weight: 400;
    color: #86868b;
  }
}

.search-group-items {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.search-scene-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 6px;
  border: 1px solid transparent;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease;

  &:hover {
    background: var(--current-color-ring, rgba(0, 113, 227, 0.08));
    border-color: var(--current-color, #0071e3);
  }
}

.search-scene-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  font-size: 16px;
  color: #86868b;
}

.search-scene-title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-scene-arrow {
  color: #c0c4cc;
  font-size: 13px;
}

.scene-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 12px;
}

.scene-card {
  min-width: 0;
  border-radius: 7px;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;

  &:hover {
    border-color: #c6e2ff;
    box-shadow: 0 3px 12px rgba(0, 0, 0, 0.06);
  }

  ::v-deep .el-card__body {
    padding: 12px 14px;
  }
}

.scene-card-heading {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8px;
}

.scene-card-icon {
  display: flex;
  width: 32px;
  height: 32px;
  flex: 0 0 32px;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: rgba(0, 113, 227, 0.08);
  color: var(--current-color, #0071e3);
  font-size: 16px;
}

.scene-card-title {
  overflow: hidden;
  min-width: 0;
  flex: 1;
  font-size: 14px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.scene-card-status {
  flex: 0 0 auto;
  font-size: 11px;

  ::v-deep .el-tag {
    height: 20px;
    padding: 0 6px;
    font-size: 11px;
    line-height: 18px;
  }
}

.scene-card-description {
  overflow: hidden;
  height: 18px;
  margin-top: 8px;
  color: #86868b;
  font-size: 12px;
  line-height: 18px;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}

.scene-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(127, 127, 127, 0.12);
}

.scene-card-meta {
  display: flex;
  min-width: 0;
  flex: 1;
  gap: 8px;
  color: #86868b;
  font-size: 11px;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.scene-card-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 4px;

  ::v-deep .el-button {
    margin: 0;
    padding: 4px 2px;
  }
}

::v-deep .scene-preview-dialog {
  .el-dialog__body {
    padding: 0;
  }
}

::v-deep .scene-preview-dialog--maximized .scene-preview-container {
  height: calc(100vh - 54px);
}

.scene-preview-title {
  display: flex;
  align-items: center;
  gap: 6px;
}

::v-deep .scene-preview-maximize {
  position: absolute;
  top: 20px;
  right: 50px;
  height: 16px;
  margin: 0;
  padding: 0;
  font-size: 16px;
  line-height: 16px;
}

@media (max-width: 768px) {
  .scene-project-filter { display: none; }

  ::v-deep .scene-preview-dialog {
    width: 96% !important;
  }

  .scene-layout {
    flex-direction: column;
    min-height: 0;
  }

  .scene-mobile-project {
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 4px 0 12px;
  }

  .scene-mobile-project-label {
    flex: 0 0 auto;
    color: var(--ui-text-secondary);
    font-size: 13px;
  }

  .scene-mobile-project .el-select {
    flex: 1;
    min-width: 0;
  }

  .scene-project-menu {
    display: none;
  }

  .scene-content-header {
    margin-top: 4px;
    align-items: center;
    gap: 8px;
  }

  .scene-header-title {
    flex: 1;
    flex-wrap: nowrap;
    gap: 6px;
  }

  .scene-header-title h2 { flex: 1; }

  .scene-mobile-back {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    height: 28px;
    margin: 0;
    padding: 0 9px;
    font-size: 13px;
    line-height: 1;
    white-space: nowrap;
  }

  .scene-cards {
    grid-template-columns: 1fr;
  }

  .scene-project-menu-title {
    margin-bottom: 8px;
    padding: 4px 8px 10px;
  }
}

</style>

<style lang="scss">
.hideSidebar .scene-project-menu .el-submenu.scene-project-submenu > .el-submenu__title::after {
  left: 11px !important;
}

.hideSidebar .scene-project-menu .el-submenu.scene-project-submenu > .el-menu .el-menu-item::before,
.hideSidebar .scene-project-menu .el-submenu.scene-project-submenu > .el-menu .el-menu-item::after {
  left: 11px !important;
}

.hideSidebar .scene-project-menu .el-submenu.scene-project-submenu > .el-menu .el-menu-item::after {
  width: 40px !important;
}
</style>

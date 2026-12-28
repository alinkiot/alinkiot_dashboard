import defaultSettings from '@/settings'
import { siteInfo} from '@/api/login'
import { getProject } from "@/api/iot/system";
import { queryObject } from '@/api/iot/table'
// Apple 主题预设与内置主题生成逻辑统一维护在 @/utils/builtinThemes
import { appleThemePresets, buildBuiltinThemes } from '@/utils/builtinThemes'

const { sidebarWidth, titleSize, theme, headerBgColor, rightToolbarColor, bodyBgColor, sideTheme, showSettings, topNav, tagsView, fixedHeader, sidebarLogo, dynamicTitle } = defaultSettings

// Known old (non-Apple) color values that should be migrated
const oldColors = new Set([
  '#0071e3', '#1890FF', '#11A983', '#1B2965', '#063F30', '#AF52DE',
  '#EBEBEB', '#FFFFFF', '#000000',
  '#1e2233', '#141825', '#252a3d', '#e8eaf4', '#2997ff',
  '#3a5ba0', '#1e3468', '#1e3a5f'
])

// 已保存的森林绿配置（后端 config 表或 localStorage）里的旧色值，
// 自动迁移到工业青绿预设，避免主题背景已换、强调色仍是旧绿的情况。
const OLD_GREEN_COLORS = {
  theme: '#34c759',
  headerBgColor: '#1a2a1e',
  bodyBgColor: '#121e15',
  rightToolbarColor: '#dceadc'
}

function migrateGreenToIndustrial(themeObj) {
  if (!themeObj || themeObj.sideTheme !== 'theme-green') return
  const preset = appleThemePresets['theme-green']
  Object.keys(OLD_GREEN_COLORS).forEach(key => {
    const value = themeObj[key]
    if (typeof value === 'string' && value.toLowerCase() === OLD_GREEN_COLORS[key]) {
      themeObj[key] = preset[key]
    }
  })
}

// 已保存的旧午夜蓝配置里的色值，自动迁移到路曜深蓝青光预设。
// 与 theme-green 的迁移同理：只认恰好等于旧值的字段，用户自定义色不受影响。
const OLD_MIDNIGHT_COLORS = {
  theme: '#4267c4',
  headerBgColor: '#111D42',
  bodyBgColor: '#0C1535',
  rightToolbarColor: '#dce4f8'
}

function migrateMidnightToCyan(themeObj) {
  if (!themeObj || themeObj.sideTheme !== 'theme-dark-blue') return
  const preset = appleThemePresets['theme-dark-blue']
  Object.keys(OLD_MIDNIGHT_COLORS).forEach(key => {
    const value = themeObj[key]
    if (typeof value === 'string' && value.toLowerCase() === OLD_MIDNIGHT_COLORS[key].toLowerCase()) {
      themeObj[key] = preset[key]
    }
  })
}

// 已保存的旧明亮白配置里的色值，自动迁移到 highway-command 明亮蓝白预设。
const OLD_LIGHT_COLORS = {
  theme: '#0071e3',
  headerBgColor: '#fbfbfd',
  bodyBgColor: '#f5f5f7',
  rightToolbarColor: '#1d1d1f'
}

function migrateLightToDayBlue(themeObj) {
  if (!themeObj || themeObj.sideTheme !== 'theme-light') return
  const preset = appleThemePresets['theme-light']
  Object.keys(OLD_LIGHT_COLORS).forEach(key => {
    const value = themeObj[key]
    if (typeof value === 'string' && value.toLowerCase() === OLD_LIGHT_COLORS[key].toLowerCase()) {
      themeObj[key] = preset[key]
    }
  })
}

// 已保存的旧深空黑配置里的色值，自动迁移到 letu-smart 科技蓝预设。
const OLD_DARK_COLORS = {
  theme: '#2997ff',
  headerBgColor: '#1d1d1f',
  bodyBgColor: '#1d1d1f',
  rightToolbarColor: '#f5f5f7'
}

function migrateDarkToTechBlue(themeObj) {
  if (!themeObj || themeObj.sideTheme !== 'theme-dark') return
  const preset = appleThemePresets['theme-dark']
  Object.keys(OLD_DARK_COLORS).forEach(key => {
    const value = themeObj[key]
    if (typeof value === 'string' && value.toLowerCase() === OLD_DARK_COLORS[key].toLowerCase()) {
      themeObj[key] = preset[key]
    }
  })
}

// 旧默认侧栏宽度迁移：260（最初） / 228（上一版）统一对齐到参考主题的 220
function migrateLegacySidebarWidth(themeObj) {
  if (!themeObj) return
  const w = Number(themeObj.sidebarWidth)
  if (w === 260 || w === 228) {
    themeObj.sidebarWidth = 220
  }
}

function applyAppleMigration(themeObj) {
  migrateGreenToIndustrial(themeObj)
  migrateMidnightToCyan(themeObj)
  migrateLightToDayBlue(themeObj)
  migrateDarkToTechBlue(themeObj)
  migrateLegacySidebarWidth(themeObj)
  const preset = appleThemePresets[themeObj.sideTheme]
  if (!preset) return
  // If header/body/toolbar colors are old values, replace with Apple presets
  if (oldColors.has(themeObj.headerBgColor)) {
    themeObj.headerBgColor = preset.headerBgColor
  }
  if (oldColors.has(themeObj.bodyBgColor)) {
    themeObj.bodyBgColor = preset.bodyBgColor
  }
  if (oldColors.has(themeObj.rightToolbarColor)) {
    themeObj.rightToolbarColor = preset.rightToolbarColor
  }
  // Migrate old primary accent colors to theme-appropriate Apple accent
  if (['#0071e3', '#1890FF'].includes(themeObj.theme)) {
    themeObj.theme = preset.theme
  }
  // Ensure fixedHeader is true for frosted glass effect
  if (themeObj.fixedHeader === false) {
    themeObj.fixedHeader = true
  }
}

// 浏览器本地只记一个主题 id（字符串），不写后端、不改站点/项目配置
const THEME_STORAGE_KEY = 'layout-theme-id'

function readStoredThemeId() {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY)
    return v ? String(v) : undefined
  } catch (e) {
    return undefined
  }
}

const state = {
  title: '',
  theme: theme,
  titleSize: titleSize,
  sidebarWidth: sidebarWidth,
  headerBgColor: headerBgColor,
  rightToolbarColor: rightToolbarColor,
  bodyBgColor: bodyBgColor,
  sideTheme: sideTheme,
  showSettings: showSettings,
  topNav: topNav,
  tagsView: tagsView,
  fixedHeader: fixedHeader,
  sidebarLogo: sidebarLogo,
  dynamicTitle: dynamicTitle,
  project: undefined,
  // 当前项目的完整记录（含 id、title），从项目进入时由 ResolveProject 填充
  projectInfo: undefined,
  siteInfo: undefined,
  currentTheme: undefined,
  // 仅由「用户主动切换主题」递增；初始化/站点信息恢复主题不递增。
  // App.vue 监听此值播放主题切换光晕，保证动画不会在其它主题赋值场景误触发。
  themeSwitchSeq: 0
}
const mutations = {
  CHANGE_THEME: (state, theme) => {
    state.currentTheme = theme.id
    state.themeSwitchSeq += 1
    try {
      localStorage.setItem(THEME_STORAGE_KEY, String(theme.id))
    } catch (e) { /* 存储不可用时仅本次会话生效 */ }
    for(let key in defaultSettings){
      const value = theme[key]
      if(value){
        state[key] = value
      }else{
        state[key] = defaultSettings[key]
      }
    }
  },
  SET_SITE: (state, site) => {
    try {
      let defSetting = undefined;
      const layouts = site.layout_setting;
      const defTheme = site.theme;
      site.layout_setting = [];

      // 后端下发的主题（解析后）
      const backendThemes = [];
      if(layouts && layouts.length){
        layouts.map(layout => {
          const theme = JSON.parse(layout.configValue)
          if(theme){
            theme.id = layout.configId;
            theme.name = layout.configName;
            // Migrate old color values to Apple design presets
            applyAppleMigration(theme);
            backendThemes.push(theme)
          }
        })
      }

      // 叠加模式：内置五种始终存在（排在前面），后端下发的追加/覆盖
      // 去重规则：按 sideTheme 匹配，若后端存在同款，则以后端配置为准
      const merged = buildBuiltinThemes();
      backendThemes.forEach(bt => {
        const idx = merged.findIndex(m => m.sideTheme === bt.sideTheme)
        if(idx >= 0){
          merged[idx] = bt      // 后端同款覆盖内置
        }else{
          merged.push(bt)       // 后端新增主题追加
        }
      })

      // 默认选中主题：优先后端 site.theme 指定的那一个
      if(defTheme){
        defSetting = merged.find(m => m.id === defTheme) || undefined
      }

      {
        site.layout_setting = merged;

        defSetting = !defSetting && merged.length > 0 ? merged[0] : defSetting;
        // 用户自己选过主题时以本地缓存的主题 id 为准；不在可选列表里则忽略，沿用默认
        const storedId = readStoredThemeId()
        const stored = storedId ? merged.find(m => String(m.id) === storedId) : undefined
        if(stored){
          defSetting = stored
        }
        if(defSetting){
          state.currentTheme = defSetting.id
          for(let key in defaultSettings){
            const value = defSetting[key]
            if(value){
              state[key] = defSetting[key]
            }else{
              state[key] = defaultSettings[key]
            }
          }
        }
      }
    }catch (err){
      // 异常时同样兜底内置主题，保证顶栏主题下拉始终可用
      site.layout_setting = buildBuiltinThemes();
      console.log(site, err);
    }
    state.siteInfo = site
  },
  CHANGE_SETTING: (state, { key, value }) => {
    console.log('change_setting', {key, value});
    // 设置抽屉里点主题卡片走的是 changeSetting('sideTheme')，同样算主动切换
    if (key === 'sideTheme' && value !== state.sideTheme) {
      state.themeSwitchSeq += 1
    }
    if (state.hasOwnProperty(key)) {
      state[key] = value
    }
  }
}

// 同一项目只查询一次，避免多个页面同时初始化时重复请求
let projectPromise = null
let projectPromiseName

const actions = {
  // 把 URL 里的项目标识解析成项目记录。未从项目进入、或查询失败时返回 undefined，调用方按不过滤处理
  ResolveProject({ state }) {
    const name = state.project
    if (!name) {
      state.projectInfo = undefined
      return Promise.resolve(undefined)
    }
    if (projectPromise && projectPromiseName === name) {
      return projectPromise
    }
    projectPromiseName = name
    projectPromise = queryObject('project', { name, pageNum: 1, pageSize: 1 }).then(res => {
      const row = res && res.rows && res.rows.find(item => item.name === name)
      state.projectInfo = row
      if (!row) projectPromise = null
      return row
    }).catch(() => {
      projectPromise = null
      return undefined
    })
    return projectPromise
  },
  // 获取站点信息
  SiteInfo({ commit }, project) {
    return new Promise((resolve) => {
      state.project = getProject(project);
      siteInfo(project).then(res => {
        const site_info = res.data
        commit('SET_SITE', site_info)
        resolve(site_info)
      }).catch(() => {
        // 站点配置不存在（404）或请求失败，不阻断页面加载，当作空配置处理
        commit('SET_SITE', {})
        resolve({})
      })
    });
  },
  // 登录态下带 token 获取站点信息（含前端私密配置）；失败时回退为未登录的公开请求
  SiteInfoAuth({ commit, dispatch }, project) {
    return new Promise((resolve) => {
      state.project = getProject(project);
      siteInfo(project, true).then(res => {
        const site_info = res.data
        commit('SET_SITE', site_info)
        resolve(site_info)
      }).catch(() => {
        dispatch('SiteInfo', project).then(resolve)
      })
    });
  },
  // 修改布局设置
  changeSetting({ commit }, data) {
    commit('CHANGE_SETTING', data)
  },
  // 切换主题
  changeTheme({ commit }, theme) {
    commit('CHANGE_THEME', theme)
  },
  // 设置网页标题
  setTitle({ commit }, title) {
    state.title = title
  }
}

export default {
  namespaced: true,
  state,
  mutations,
  actions
}


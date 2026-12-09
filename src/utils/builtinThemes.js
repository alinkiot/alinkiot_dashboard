import defaultSettings from '@/settings'

// Apple 设计风格的内置主题预设：每种主题各自的强调色与背景风格
// 与 store/modules/settings.js 中的 appleThemePresets 保持一致
export const appleThemePresets = {
  'theme-light': { headerBgColor: '#e6effc', bodyBgColor: '#f2f6fc', rightToolbarColor: '#193351', theme: '#2861c4' },
  'theme-dark': { headerBgColor: '#1d1d1f', bodyBgColor: '#1d1d1f', rightToolbarColor: '#f5f5f7', theme: '#2997ff' },
  'theme-dark-blue': { headerBgColor: '#060b1a', bodyBgColor: '#060b1a', rightToolbarColor: '#dce6ff', theme: '#2bd4ff' },
  'theme-blue': { headerBgColor: '#0a2a5e', bodyBgColor: '#f5f5f7', rightToolbarColor: '#eaf3ff', theme: '#0071e3' },
  'theme-green': { headerBgColor: '#091614', bodyBgColor: '#0d1b1b', rightToolbarColor: '#d6f1e7', theme: '#6ce9b2' }
}

// 内容区为深色背景的主题：图表文字、地图样式需要切到暗色
export const DARK_THEMES = ['theme-dark', 'theme-dark-blue', 'theme-green']

// 高德地图样式：与仪表盘保持同一套映射。
// 科技蓝在大屏里是深色底，但在普通页面里内容区是浅色，所以普通页面用 normal。
const AMAP_STYLES = {
  'theme-light': 'amap://styles/normal',
  'theme-blue': 'amap://styles/blue',
  'theme-dark-blue': 'amap://styles/dark',
  'theme-dark': 'amap://styles/dark',
  'theme-green': 'amap://styles/dark'
}
export function amapStyle(sideTheme, { screen = false } = {}) {
  if (!screen && sideTheme === 'theme-blue') return 'amap://styles/normal'
  return AMAP_STYLES[sideTheme] || (screen ? 'amap://styles/blue' : 'amap://styles/normal')
}

export function isDarkTheme(sideTheme) {
  return DARK_THEMES.indexOf(sideTheme) > -1
}

// 内置主题的元信息（id/显示名/sideTheme/缩略图展示色 swatch）
export const BUILTIN_THEME_META = [
  { id: 'builtin-theme-light', name: '明亮蓝白', sideTheme: 'theme-light', swatch: '#f2f6fc' },
  { id: 'builtin-theme-dark', name: '深空黑', sideTheme: 'theme-dark', swatch: '#1d1d1f' },
  { id: 'builtin-theme-dark-blue', name: '深蓝青光', sideTheme: 'theme-dark-blue', swatch: '#060b1a' },
  { id: 'builtin-theme-blue', name: '科技蓝', sideTheme: 'theme-blue', swatch: '#2563EB' },
  { id: 'builtin-theme-green', name: '工业青绿', sideTheme: 'theme-green', swatch: '#091614' }
]

// 主题风格设置抽屉里的缩略图列表（name/title/color）
export function buildThemeLayouts() {
  return BUILTIN_THEME_META.map(meta => ({
    name: meta.sideTheme,
    title: meta.name,
    color: meta.swatch
  }))
}

// 生成内置主题的完整配置对象（供顶栏主题切换使用）
export function buildBuiltinThemes() {
  return BUILTIN_THEME_META.map(meta => {
    const preset = appleThemePresets[meta.sideTheme] || {}
    return {
      id: meta.id,
      name: meta.name,
      sideTheme: meta.sideTheme,
      theme: preset.theme,
      headerBgColor: preset.headerBgColor,
      bodyBgColor: preset.bodyBgColor,
      rightToolbarColor: preset.rightToolbarColor,
      topNav: defaultSettings.topNav,
      tagsView: defaultSettings.tagsView,
      fixedHeader: true,
      sidebarLogo: defaultSettings.sidebarLogo,
      dynamicTitle: defaultSettings.dynamicTitle,
      sidebarWidth: defaultSettings.sidebarWidth,
      titleSize: defaultSettings.titleSize
    }
  })
}

// 生成"config 表记录形状"的内置主题，供站点配置的默认主题选择器展示/合并
// 结构与后端 config 表（configKey=layout_setting）返回的记录保持一致
export function buildBuiltinThemeConfigRows() {
  return buildBuiltinThemes().map(theme => ({
    configId: theme.id,
    configName: theme.name,
    configKey: 'layout_setting',
    configValue: JSON.stringify(theme),
    remark: '系统内置主题',
    builtin: true
  }))
}

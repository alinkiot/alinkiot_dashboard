import defaultSettings from '@/settings'

// Apple 设计风格的内置主题预设：每种主题各自的强调色与背景风格
// 与 store/modules/settings.js 中的 appleThemePresets 保持一致
export const appleThemePresets = {
  'theme-light': { headerBgColor: '#e6effc', bodyBgColor: '#f2f6fc', rightToolbarColor: '#193351', theme: '#2861c4' },
  'theme-dark': { headerBgColor: '#050810', bodyBgColor: '#050810', rightToolbarColor: '#e9eff9', theme: '#3b82f6' },
  'theme-dark-blue': { headerBgColor: '#060b1a', bodyBgColor: '#060b1a', rightToolbarColor: '#dce6ff', theme: '#2bd4ff' },
  'theme-blue': { headerBgColor: '#0a2a5e', bodyBgColor: '#f5f5f7', rightToolbarColor: '#eaf3ff', theme: '#0071e3' },
  'theme-green': { headerBgColor: '#091614', bodyBgColor: '#0d1b1b', rightToolbarColor: '#d6f1e7', theme: '#6ce9b2' }
}

// 内容区为深色背景的主题：图表文字、地图样式需要切到暗色
export const DARK_THEMES = ['theme-dark', 'theme-dark-blue', 'theme-green']

// 高德地图样式：所有地图（仪表盘、设备详情、场景、地图选点）统一通过 amapStyle 取样式。
// 科技蓝的仪表盘与明亮蓝白样式一致，所以也用 normal。
const AMAP_STYLES = {
  'theme-light': 'amap://styles/normal',
  'theme-blue': 'amap://styles/normal',
  'theme-dark-blue': 'amap://styles/darkblue', // 极夜蓝
  'theme-dark': 'amap://styles/darkblue', // 极夜蓝
  'theme-green': 'amap://styles/fresh' // 草色青
}
export function amapStyle(sideTheme) {
  return AMAP_STYLES[sideTheme] || 'amap://styles/normal'
}

export function isDarkTheme(sideTheme) {
  return DARK_THEMES.indexOf(sideTheme) > -1
}

// 内置主题的元信息（id/显示名/sideTheme/缩略图展示色 swatch）
export const BUILTIN_THEME_META = [
  { id: 'builtin-theme-light', name: '明亮白', sideTheme: 'theme-light', swatch: '#f2f6fc' },
  { id: 'builtin-theme-dark', name: '星空黑', sideTheme: 'theme-dark', swatch: '#050810' },
  { id: 'builtin-theme-dark-blue', name: '科技蓝', sideTheme: 'theme-dark-blue', swatch: '#060b1a' },
  { id: 'builtin-theme-blue', name: '明亮蓝', sideTheme: 'theme-blue', swatch: '#2563EB' },
  { id: 'builtin-theme-green', name: '森林绿', sideTheme: 'theme-green', swatch: '#091614' }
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

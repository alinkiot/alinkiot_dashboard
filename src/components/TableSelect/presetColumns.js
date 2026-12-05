/**
 * 选择弹窗的列定义（按业务对象集中维护）
 *
 * 为什么要集中：同一个对象（比如「项目」）会在多个地方的选择弹窗里出现
 * —— 设备列表点「未关联」快捷关联、新增设备抽屉、场景表单、项目应用、数据大屏……
 * 以前每个页面各写一份，改一处就漏一处（比如去掉「项目标识」搜索，
 * 只改了列表页那份，抽屉里还是老样子）。
 *
 * 注意：必须用工厂函数导出、每次调用返回新数组。
 * TableSelect 会把搜索关键词直接写到 column 项的 value 上，
 * 如果多处共用同一个数组对象，A 弹窗里输入的关键词会串到 B 弹窗去。
 */

/**
 * 项目选择弹窗
 *
 * @param {Object}  [options]
 * @param {Boolean} [options.searchCompany=true] 是否提供「所属公司」搜索框。
 *        数据大屏等场景只按项目名称找人，传 false 关掉公司搜索（列本身仍展示）。
 */
export function projectColumns({ searchCompany = true } = {}) {
  return [
    {label: '项目ID', key: 'id'},
    // 项目标识只做展示，不参与搜索：按名称/公司找人更直观
    {label: '项目标识', key: 'name'},
    {label: '项目名称', key: 'title', isSearch: true, regx: true},
    searchCompany
      ? {label: '所属公司', key: 'company', isSearch: true, regx: true}
      : {label: '所属公司', key: 'company'}
  ];
}

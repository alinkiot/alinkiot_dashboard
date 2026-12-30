import store from '@/store'

// 账号类型（后端字符串）：0 管理员，1 租户主账号（项目管理员），2 子账号
export const ACCOUNT_ADMIN = '0';
export const ACCOUNT_TENANT_OWNER = '1';
export const ACCOUNT_SUB = '2';

function getAccountType() {
  const t = store.state.user && store.state.user.accountType;
  return t === undefined || t === null || t === '' ? '' : String(t);
}

/**
 * 是否平台管理员。
 * accountType 存在时严格按 accountType === '0'；
 * 旧后端或未升级环境没有 accountType 时，回退到原有判断（roles 含 admin，或拥有 *:*:*）。
 */
export function isAdmin() {
  const type = getAccountType();
  if (type) return type === ACCOUNT_ADMIN;
  const roles = (store.getters && store.getters.roles) || [];
  const perms = (store.getters && store.getters.permissions) || [];
  return roles.includes('admin') || perms.includes('*:*:*');
}

/**
 * 当前账号所属租户的 id（业务数据 owner 的取值）。
 * 租户主账号的 tenantId 等于自己的 userId；子账号是其主账号的 id；旧环境 getInfo 没有 tenantId 时回退到自己的 userId。
 */
export function currentOwnerId() {
  const tenantId = store.state.user && store.state.user.tenantId;
  if (tenantId !== undefined && tenantId !== null && tenantId !== '') return tenantId;
  return store.state.user ? store.state.user.id : undefined;
}

// 业务数据的 owner 是不是当前账号所属租户（子账号的数据 owner 是租户主账号，不能和自己的 userId 比较）
export function isOwnTenant(owner) {
  const own = currentOwnerId();
  if (own === undefined || own === null || owner === undefined || owner === null) return false;
  return String(owner) === String(own);
}

// 是否租户主账号（项目管理员）。没有 accountType 的环境返回 false
export function isTenantOwner() {
  return getAccountType() === ACCOUNT_TENANT_OWNER;
}

// 是否子账号。没有 accountType 的环境返回 false
export function isSubAccount() {
  return getAccountType() === ACCOUNT_SUB;
}

// 是否系统管理员：roles 含 sysadmin 且不含 admin。部门/岗位接口只给项目管理员，系统管理员不能调
export function isSysAdmin() {
  const roles = (store.getters && store.getters.roles) || [];
  return roles.includes('sysadmin') && !roles.includes('admin');
}

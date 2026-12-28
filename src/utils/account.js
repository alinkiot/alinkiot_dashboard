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

// 是否租户主账号（项目管理员）。没有 accountType 的环境返回 false
export function isTenantOwner() {
  return getAccountType() === ACCOUNT_TENANT_OWNER;
}

// 是否子账号。没有 accountType 的环境返回 false
export function isSubAccount() {
  return getAccountType() === ACCOUNT_SUB;
}

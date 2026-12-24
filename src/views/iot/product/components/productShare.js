import store from '@/store'

// 产品公共/私有共享：只有后端有 scope 列时才生效（青云、青云2 的产品对象没有该键）
export const SCOPE_PUBLIC = 'public';
export const SCOPE_PRIVATE = 'private';
export const CLONE_TIP = '这是他人共享的公共产品，只能查看。需要修改请先克隆。';

export const hasScopeKey = o => !!o && Object.prototype.hasOwnProperty.call(o, 'scope');

export function isAdmin() {
  const roles = (store.getters && store.getters.roles) || [];
  const perms = (store.getters && store.getters.permissions) || [];
  return roles.includes('admin') || perms.includes('*:*:*');
}

export function currentUserId() {
  return store.state.user.id;
}

export const FOREIGN_PRIVATE_TIP = '这是你名下设备在用的他人产品，只能查看。';

// 他人的产品（只读）：当前用户不是管理员、owner 不是当前用户，且后端有 scope 列（青云等旧环境没有，保持原行为）。
// 包含他人的公共产品，以及普通用户列表里「自己名下设备在用的」他人私有产品。归属按产品的 owner 判断。
export function isForeignPublic(product) {
  if (!product || !hasScopeKey(product) || isAdmin()) return false;
  const uid = currentUserId();
  if (uid === undefined || uid === null || product.owner === undefined || product.owner === null) return false;
  return String(product.owner) !== String(uid);
}

// 只有产品所有者或管理员可以改 scope
export function canChangeScope(product) {
  if (!product) return true;
  if (isAdmin()) return true;
  const uid = currentUserId();
  return product.owner === undefined || product.owner === null || String(product.owner) === String(uid);
}

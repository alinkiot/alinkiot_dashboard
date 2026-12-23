import request from '@/utils/request'

// TODO: 克隆接口路径未最终确定，只在这里改。假定 POST /system/product/clone/{id}，返回 { code:200, data:<新产品id> }
export const PRODUCT_CLONE_URL = '/system/product/clone/';

// 克隆产品：新产品归当前用户、私有。resolve 新产品 id（兼容 data 是 id 或 { id }）
export function cloneProduct(id) {
  return request({
    url: PRODUCT_CLONE_URL + id,
    method: 'post'
  }).then(res => {
    const d = res && res.data;
    const newId = d !== null && typeof d === 'object' ? d.id : d;
    if (newId === undefined || newId === null || newId === '') {
      return Promise.reject(new Error('克隆成功但未返回新产品ID'));
    }
    return newId;
  });
}

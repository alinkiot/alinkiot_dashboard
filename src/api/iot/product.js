import request from '@/utils/request'

// 克隆接口（后端 PR #28）：POST /system/product/clone/{id}，成功返回 data = 新产品 id（整数）。失败信息由请求拦截器原样提示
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

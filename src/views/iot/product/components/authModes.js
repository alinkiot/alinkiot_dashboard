// 认证方式：选项与说明的唯一来源（设置认证方式对话框、说明弹窗、新建表单提示共用）
export const AUTH_OPTIONS = [
  {value: 'product_secret', label: '一型一密', desc: '同一产品下所有设备共用产品密钥(pk/ps)。'},
  {value: 'device_secret', label: '一机一密', desc: '每台设备使用自己的设备密钥(dk/ds)。'},
  {value: 'addr_only', label: '地址认证', desc: '设备只凭设备地址(SN)登录，无密钥，安全性最低，仅用于协议本身不带密钥的设备。'}
];
export const AUTH_EXCLUSIVE_TIP = '三种方式互斥，选定后设备只能按该方式接入。';
export const AUTH_ADDR_RISK_TIP = '地址认证：设备仅凭地址登录，无密钥校验，风险由使用者自行承担';

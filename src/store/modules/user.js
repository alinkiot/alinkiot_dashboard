import { login, logout, getInfo } from '@/api/login'
import { wxLogin } from '@/api/iot/wx'
import { phoneLogin } from '@/api/iot/system'
import { getToken, setToken, removeToken } from '@/utils/auth'

const user = {
  state: {
    token: getToken(),
    id: undefined,
    name: '',
    avatar: '',
    roles: [],
    permissions: [],
    // 账号类型：'0' 管理员、'1' 租户主账号、'2' 子账号；旧后端没有该字段时为空串
    accountType: '',
    tenantId: undefined,
    parentId: undefined,
    expireTime: undefined,
    lifecycle: undefined
  },

  mutations: {
    SET_TOKEN: (state, token) => {
      state.token = token
    },
    SET_ID: (state, id) => {
      state.id = id
    },
    SET_NAME: (state, name) => {
      state.name = name
    },
    SET_AVATAR: (state, avatar) => {
      state.avatar = avatar
    },
    SET_ROLES: (state, roles) => {
      state.roles = roles
    },
    SET_PERMISSIONS: (state, permissions) => {
      state.permissions = permissions
    },
    SET_ACCOUNT: (state, account) => {
      state.accountType = account.accountType
      state.tenantId = account.tenantId
      state.parentId = account.parentId
      state.expireTime = account.expireTime
      state.lifecycle = account.lifecycle
    }
  },

  actions: {
    // 登录
    Login({ commit }, userInfo) {
      const username = userInfo.username.trim()
      const password = userInfo.password
      const code = userInfo.code
      const uuid = userInfo.uuid
      return new Promise((resolve, reject) => {
        login(username, password, code, uuid).then(res => {
          setToken(res.token)
          commit('SET_TOKEN', res.token)
          resolve()
        }).catch(error => {
          reject(error)
        })
      })
    },

    // 微信登录
    WxLogin({ commit }, wechatSession) {
      return new Promise((resolve, reject) => {
        wxLogin(wechatSession).then(res => {
          if(res.exists){
            setToken(res.token)
            commit('SET_TOKEN', res.token)
          }
          resolve(res)
        }).catch(error => {
          reject(error)
        })
      })
    },

    // 手机号登录
    PhoneLogin({ commit }, UserInfo) {
      console.log(UserInfo);
      return new Promise((resolve, reject) => {
        phoneLogin(UserInfo).then(res => {
          if(res.exists){
            setToken(res.token)
            commit('SET_TOKEN', res.token)
          }
          resolve(res)
        }).catch(error => {
          reject(error)
        })
      })
    },

    // 获取用户信息
    GetInfo({ commit, state }) {
      return new Promise((resolve, reject) => {
        getInfo().then(res => {
          const user = res.user
          const avatar = (user.avatar == "" || user.avatar == null) ? require("@/assets/images/profile.png") : process.env.VUE_APP_BASE_API + user.avatar;
          if (res.roles && res.roles.length > 0) { // 验证返回的roles是否是一个非空数组
            commit('SET_ROLES', res.roles)
            commit('SET_PERMISSIONS', res.permissions)
          } else {
            commit('SET_ROLES', ['ROLE_DEFAULT'])
          }
          // 新字段缺失（旧后端）时降级：accountType 置空，由 utils/account 回退到 roles 判断
          commit('SET_ACCOUNT', {
            accountType: user.accountType === undefined || user.accountType === null ? '' : String(user.accountType),
            tenantId: user.tenantId,
            parentId: user.parentId,
            expireTime: user.expireTime,
            lifecycle: user.lifecycle
          })
          commit('SET_ID', user.userId)
          commit('SET_NAME', user.userName)
          commit('SET_AVATAR', avatar)
          resolve(res)
        }).catch(error => {
          reject(error)
        })
      })
    },

    // 退出系统
    LogOut({ commit, state }) {
      return new Promise((resolve, reject) => {
        logout(state.token).then(() => {
          commit('SET_TOKEN', '')
          commit('SET_ROLES', [])
          commit('SET_PERMISSIONS', [])
          commit('SET_ACCOUNT', {})
          removeToken()
          resolve()
        }).catch(error => {
          reject(error)
        })
      })
    },

    // 前端 登出
    FedLogOut({ commit }) {
      return new Promise(resolve => {
        commit('SET_TOKEN', '')
        commit('SET_ACCOUNT', {})
        removeToken()
        resolve()
      })
    }
  }
}

export default user

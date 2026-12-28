<template>
  <auth-shell
    :title="title"
    :logo="logo"
    :def-logo="defLogo"
    :copyright="copyright"
    :loading="loadInfo"
    eyebrow="SIGN IN"
    :headline="['登录平台，', '管理你的设备与数据。']"
    desc="汇聚设备接入、实时监测与历史数据，随时掌握项目运行状态。"
    :features="['设备与数据统一管理', '实时监测与历史追溯', '告警与报表']"
  >
      <div v-if="isWxLogin && wxLoginBox">
        <el-divider></el-divider>
        <bindWechat @bindDone="bindWxDone" @onclose="stopWechat"/>
      </div>
      <el-tabs v-model="activeName" v-else>
        <el-tab-pane v-for="item in loginTypes" :key="item"
                     :label="item ==='username_login'?'帐号登录':'手机登录'"
                     :name="item" v-if="item!=='wechat_login'">
          <el-form ref="loginForm" :model="loginForm" :rules="loginRules" class="login-form" v-if="item==='username_login'">
            <el-form-item prop="username">
              <el-input
                v-model="loginForm.username"
                type="text"
                auto-complete="off"
                placeholder="请输入账号"
              >
                <svg-icon slot="prefix" icon-class="user" class="el-input__icon input-icon" />
              </el-input>
            </el-form-item>
            <el-form-item prop="password">
              <el-input
                v-model="loginForm.password"
                type="password"
                auto-complete="off"
                placeholder="请输入密码"
                :show-password="true"
                @keyup.enter.native="handleLogin"
              >
                <svg-icon slot="prefix" icon-class="password" class="el-input__icon input-icon" />
              </el-input>
            </el-form-item>
            <el-form-item prop="code" v-if="captchaEnabled">
              <el-input
                v-model="loginForm.code"
                auto-complete="off"
                placeholder="验证码"
                style="width: 63%"
                @keyup.enter.native="handleLogin"
              >
                <svg-icon slot="prefix" icon-class="validCode" class="el-input__icon input-icon" />
              </el-input>
              <div class="login-code">
                <img :src="codeUrl" @click="getSiteInfo" class="login-code-img"/>
              </div>
            </el-form-item>
            <el-checkbox v-model="loginForm.rememberMe" style="margin:0px 0px 25px 0px;">记住密码</el-checkbox>
            <el-form-item style="width:100%;">
              <el-button
                :loading="loading"
                size="medium"
                type="primary"
                style="width:100%;"
                @click.native.prevent="handleLogin"
              >
                <span v-if="!loading">登 录</span>
                <span v-else>登 录 中...</span>
              </el-button>
            </el-form-item>
          </el-form>
          <el-form ref="loginPhoneForm" :model="loginPhoneForm" :rules="loginPhoneRules" class="login-form" v-if="item ==='phone_login'">
            <el-form-item prop="phone">
              <el-input
                v-model="loginPhoneForm.phone"
                type="text"
                prefix-icon="el-icon-mobile"
                auto-complete="off"
                placeholder="请输入手机号"
              >
              </el-input>
            </el-form-item>
            <el-form-item prop="verifyCode">
              <el-input
                v-model="loginPhoneForm.verifyCode"
                type="text"
                auto-complete="off"
                placeholder="请输入验证码"
                prefix-icon="el-icon-message"
                @keyup.enter.native="handlePhoneLogin"
              >
                <el-button slot="append" @click="getPhoneCode">{{phoneCodeTitle}}</el-button>
              </el-input>
            </el-form-item>
            <el-form-item style="width:100%;">
              <el-button
                :loading="loading"
                size="medium"
                type="primary"
                style="width:100%;"
                @click.native.prevent="handlePhoneLogin"
              >
                <span v-if="!loading">登 录</span>
                <span v-else>登 录 中...</span>
              </el-button>
            </el-form-item>
          </el-form>
        </el-tab-pane>
      </el-tabs>
      <el-row style="float: right;" v-if="!wxLoginBox">
        <el-button v-if="isWxLogin" type="text" class="go-btn" @click="openWxLogin">微信登录</el-button>
        <el-button v-if="isRegister" type="text" class="go-btn" @click="openRegister({})">立即注册</el-button>
      </el-row>
  </auth-shell>
</template>

<script>
import Cookies from "js-cookie";
import { encrypt, decrypt } from '@/utils/jsencrypt'
import bindWechat from "@/components/BindWechat";
import { wxBind } from "@/api/iot/wx";
import { get_phoneCode } from '@/api/iot/system'
import { updateUserProfile } from '@/api/system/user'
import AuthShell from "@/components/AuthShell/index.vue";

export default {
  name: "Login",
  components:{AuthShell, bindWechat },
  data() {
    return {
      title : process.env.VUE_APP_TITLE,
      defLogo: require("@/assets/logo/logo.png"),
      logo : undefined,
      phoneCodeTitle: '获取验证码',
      timer: null,
      activeName: "",
      codeUrl: "",
      wxLoginBox: false,
      loginForm: {
        username: "",
        password: "",
        rememberMe: false,
        code: "",
        uuid: ""
      },
      loginPhoneForm: {
        phone: "",
        verifyCode: ""
      },
      loginRules: {
        username: [{ required: true, trigger: "blur", message: "请输入您的账号" }],
        password: [{ required: true, trigger: "blur", message: "请输入您的密码" }],
        code: [{ required: true, trigger: "change", message: "请输入验证码" }]
      },
      loginPhoneRules: {
        phone: [{ required: true, trigger: "blur", message: "请输入您的手机号码" }],
        verifyCode: [{ required: true, trigger: "change", message: "请输入验证码" }]
      },
      loadInfo: false,
      loading: false,
      // 验证码开关
      captchaEnabled: true,
      // 注册开关
      isRegister: false,
      isWxLogin: false,
      copyright: '',
      redirect: undefined,
      loginTypes: []
    };
  },
  watch: {
    $route: {
      handler: function(route) {
        this.redirect = route.query && route.query.redirect;
      },
      immediate: true
    }
  },
  created() {
    // 不再清除 layout-theme-id：用户在头像旁切换的主题需要在退出登录/重新打开后保持
    this.getSiteInfo();
    this.getCookie();
  },
  methods: {
    stopWechat() {
      this.wxLoginBox = false;
    },
    async getSiteInfo() {
      this.loadInfo = true;
      const project = this.$route.params.project;
      const data = await this.$store.dispatch("settings/SiteInfo", project);
      this.loadInfo = false;
      this.loginTypes = data.loginTypes ? data.loginTypes : ['username_login'];
      this.activeName = this.loginTypes[0];
      this.captchaEnabled = data.captchaEnabled;
      this.isRegister = data.isRegister;
      this.logo = data.logo ? data.logo : this.defLogo;
      this.title = data['site_title'] ? data['site_title'] : process.env.VUE_APP_TITLE;
      this.copyright = data.copyright;
      this.isWxLogin = this.loginTypes.includes('wechat_login');
      if (this.captchaEnabled) {
        this.codeUrl = "data:image/gif;base64," + data.img;
        this.loginForm.uuid = data.uuid;
      }

    },
    goNext() {
      let index = '/';
      if (this.$route.params.project) {
        index = '/' + this.$route.params.project + '/index';
      }
      const path = this.redirect || index;
      this.$router.push({path: path}).catch(() => {
      });
    },
    getPhoneCode() {
      if(this.loginPhoneForm.phone.length > 0 && ! this.timer){
        get_phoneCode(this.loginPhoneForm.phone).then(res => {
          this.$notify({
            title: '成功',
            message: '验证码已经发送到您手机，请查收',
            type: 'success'
          })
          let seconds = res.data.expire ? res.data.expire : 1 * 60;
          const that = this;
          this.timer = setInterval(function(){
            seconds = seconds - 1;
            if(seconds === 0){
              clearInterval(that.timer);
              that.phoneCodeTitle = "获取验证码";
              that.timer = null;
            }else {
              that.phoneCodeTitle = "等待(" + seconds + "秒)";
            }
          }, 1000);
        })
      }
    },
    getCookie() {
      const username = Cookies.get("username");
      const password = Cookies.get("password");
      const rememberMe = Cookies.get('rememberMe')
      this.loginForm = {
        username: username === undefined ? this.loginForm.username : username,
        password: password === undefined ? this.loginForm.password : decrypt(password),
        rememberMe: rememberMe === undefined ? false : Boolean(rememberMe)
      };
    },
    handleLogin() {
      this.$refs.loginForm[0].validate(valid => {
        if (valid) {
          this.loading = true;
          if (this.loginForm.rememberMe) {
            Cookies.set("username", this.loginForm.username, { expires: 30 });
            Cookies.set("password", encrypt(this.loginForm.password), { expires: 30 });
            Cookies.set('rememberMe', this.loginForm.rememberMe, { expires: 30 });
          } else {
            Cookies.remove("username");
            Cookies.remove("password");
            Cookies.remove('rememberMe');
          }
          this.$store.dispatch("Login", this.loginForm).then(() => {
            const query = this.$route.query;
            if(query.wechatSession){
              wxBind(query.wechatSession).then(res => {
                this.$modal.msgSuccess("微信绑定成功");
                this.goNext();
              });
            }else if (query.phone){
              updateUserProfile({phonenumber : query.phone}).then(res => {
                this.$modal.msgSuccess(query.phone +" 绑定成功");
                this.goNext();
              });
            } else{
              this.goNext();
            }
          }).catch(() => {
            this.loading = false;
            if (this.captchaEnabled) {
              this.getSiteInfo();
            }
          });
        }
      });
    },
    handlePhoneLogin() {
      this.$refs.loginPhoneForm[0].validate(valid => {
        if (valid) {
          this.loading = true;
          this.$store.dispatch("PhoneLogin", this.loginPhoneForm).then((response) => {
            if(response.exists){
              this.goNext();
            }else{
              this.$modal.msgWarning("没有绑定的用户，正在前往注册页面");
              const that = this;
              setTimeout(function(){
                that.openRegister({phone: that.loginPhoneForm.phone});
              }, 1000)
            }
          }).catch(() => {
            this.loginPhoneForm.verifyCode = '';
            this.loading = false;
          });
        }
      });
    },
    openWxLogin() {
      this.wxLoginBox = true;
    },
    openRegister(query) {
      let path = '/register';
      if(this.$route.params.project){
        path = '/' + this.$route.params.project + '/register';
      }
      this.$router.push({
        path: path,
        query: query
      });
    },
    bindWxDone(data) {
      this.wxLoginBox = false;
      this.loading = true;
      this.$store.dispatch("WxLogin", data.wechatSession).then(response => {
        if(response.exists){
          this.goNext();
        }else{
          this.$modal.msgWarning("没有绑定的用户，请先注册");
          this.openRegister({ wechatSession : data.wechatSession });
        }
      }).catch(() => {
        this.loading = false;
      });
    }
  }
};
</script>

<style rel="stylesheet/scss" lang="scss">

@keyframes fadeSlideUp {
  from {
    opacity: 0;
    transform: translateY(30px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.login-form {
  // 「输入框 + 获取验证码」：按钮区与输入框同高、同底色、同边框，合成一个整体
  .el-input-group {
    display: flex;
    align-items: stretch;
    .el-input__inner {
      flex: 1;
      min-width: 0;
      border-top-right-radius: 0;
      border-bottom-right-radius: 0;
    }
    .el-input-group__append {
      // Element 默认 width:1px，在 flex 里会被压缩，导致按钮文字显示不全
      flex: 0 0 auto;
      width: auto;
      min-width: 112px;
      justify-content: center;
      overflow: visible;
      display: flex;
      align-items: center;
      box-sizing: border-box;
      height: 48px;
      padding: 0 16px;
      background: color-mix(in srgb, var(--login-accent, #ffffff) 10%, rgba(255, 255, 255, 0.04));
      border: 1px solid color-mix(in srgb, var(--login-accent, #ffffff) 25%, rgba(255, 255, 255, 0.1));
      border-left: none;
      border-radius: 0 10px 10px 0;
      color: var(--login-accent, #2997ff);
      .el-button {
        margin: 0;
        padding: 0;
        height: 100%;
        border: none;
        background: transparent;
        color: inherit;
        font-size: 14px;
        line-height: 1;
        white-space: nowrap;
        overflow: visible;
      }
    }
  }
  .el-checkbox__label {
    color: rgba(255, 255, 255, 0.55);
  }
}

// 登录卡内的 Tab：默认样式是浅色主题配色，放在深色毛玻璃卡上几乎看不清
.auth-card {
  .el-tabs__header {
    margin-bottom: 24px;
  }
  .el-tabs__nav-wrap::after {
    height: 1px;
    background-color: rgba(255, 255, 255, 0.1);
  }
  .el-tabs__item {
    height: 36px;
    line-height: 36px;
    font-size: 14px;
    color: rgba(255, 255, 255, 0.5);

    &.is-active {
      color: var(--login-text, #f5f5f7);
      font-weight: 500;
    }
    &:hover {
      color: rgba(255, 255, 255, 0.78);
    }
  }
  .el-tabs__active-bar {
    height: 2px;
    border-radius: 1px;
    background-color: var(--login-accent, #0071e3);
  }
}
.login-tip {
  font-size: 13px;
  text-align: center;
  color: rgba(255, 255, 255, 0.35);
}
.login-code {
  width: 33%;
  height: 48px;
  float: right;
  img {
    cursor: pointer;
    vertical-align: middle;
    height: 48px;
    max-width: 100%;
    border-radius: 8px;
    object-fit: cover;
  }
}
.login-code-img {
  height: 48px;
  border-radius: 8px;
}
.link-type{
  margin-left: 4px;
  font-size: 14px;
}

.go-btn {
  color: var(--login-accent, #2997ff);
  font-size: 13px;
}

.auth-shell.theme-light,
.auth-shell.theme-blue {
  .login-form {
    .el-input-group__append {
      background: color-mix(in srgb, var(--login-accent, #0071e3) 6%, rgba(0, 0, 0, 0.02));
      border-color: color-mix(in srgb, var(--login-accent, #0071e3) 25%, rgba(0, 0, 0, 0.1));
      color: var(--login-accent, #0071e3);
    }
    .el-checkbox__label {
      color: rgba(0, 0, 0, 0.55);
    }
  }

  // 浅底卡片上的 Tab 换回深色文字
  .el-tabs__nav-wrap::after {
    background-color: rgba(0, 0, 0, 0.08);
  }
  .el-tabs__item {
    color: rgba(0, 0, 0, 0.5);
    &.is-active {
      color: #1d1d1f;
    }
    &:hover {
      color: rgba(0, 0, 0, 0.75);
    }
  }
}

</style>

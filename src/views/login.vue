<template>
  <auth-shell
    :title="title"
    :logo="logo"
    :def-logo="defLogo"
    :copyright="copyright"
    :loading="loadInfo"
    eyebrow="IOT PLATFORM"
    :headline="['登录平台，', '管理你的设备与数据。']"
    desc="汇聚设备接入、实时监测与历史数据，随时掌握项目运行状态。"
    :features="['设备与数据统一管理', '实时监测与历史追溯', '告警与报表']"
    card-eyebrow="SIGN IN"
    card-title="登录平台"
  >
      <div v-if="isWxLogin && wxLoginBox">
        <el-divider></el-divider>
        <bindWechat @bindDone="bindWxDone" @onclose="stopWechat"/>
      </div>
      <el-tabs v-model="activeName" v-else>
        <el-tab-pane v-for="item in loginTypes" :key="item"
                     :label="item ==='username_login'?'帐号登录':'手机登录'"
                     :name="item" v-if="item!=='wechat_login'">
          <el-form ref="loginForm" :model="loginForm" :rules="loginRules" label-position="top" class="login-form" v-if="item==='username_login'">
            <el-form-item label="账号" prop="username">
              <el-input
                v-model="loginForm.username"
                type="text"
                auto-complete="off"
                placeholder="请输入账号"
              >
              </el-input>
            </el-form-item>
            <el-form-item label="密码" prop="password">
              <el-input
                v-model="loginForm.password"
                type="password"
                auto-complete="off"
                placeholder="请输入密码"
                :show-password="true"
                @keyup.enter.native="handleLogin"
              >
              </el-input>
            </el-form-item>
            <el-form-item label="验证码" prop="code" v-if="captchaEnabled">
              <el-input
                v-model="loginForm.code"
                auto-complete="off"
                placeholder="验证码"
                style="width: 63%"
                @keyup.enter.native="handleLogin"
              >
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
          <el-form ref="loginPhoneForm" :model="loginPhoneForm" :rules="loginPhoneRules" label-position="top" class="login-form" v-if="item ==='phone_login'">
            <el-form-item label="手机号" prop="phone">
              <el-input
                v-model="loginPhoneForm.phone"
                type="text"
                auto-complete="off"
                placeholder="请输入手机号"
              >
              </el-input>
            </el-form-item>
            <el-form-item label="验证码" prop="verifyCode">
              <el-input
                v-model="loginPhoneForm.verifyCode"
                type="text"
                auto-complete="off"
                placeholder="请输入验证码"
                @keyup.enter.native="handlePhoneLogin"
              >
                <el-button slot="append" @click="getPhoneCode">{{phoneCodeTitle}}</el-button>
              </el-input>
            </el-form-item>
            <el-form-item class="login-submit-item" style="width:100%;">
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
// 外壳、输入框、按钮、Tab 样式都在 AuthShell；这里只放登录页独有的验证码图片
.login-code {
  width: 33%;
  float: right;
  img {
    cursor: pointer;
    vertical-align: middle;
    height: 100%;
    max-width: 100%;
    border-radius: 7px;
    object-fit: cover;
  }
}
// 登录按钮与上一项之间留出校验提示（绝对定位）的位置，避免错误提示压在按钮上
.login-submit-item { margin-top: 22px !important; }
.login-code-img {
  height: 46px;
  border-radius: 7px;
}
@media (max-height: 800px), (max-width: 760px) {
  .login-code-img { height: 38px; }
}
@media (max-width: 760px) {
  .login-code-img { height: 40px; }
  .login-code { width: 34%; }
  .login-submit-item { margin-top: 20px !important; }
}
</style>

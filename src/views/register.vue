<template>
  <div :class="'register ' + sideTheme" :style="rootCss">
    <theme-picker style="visibility: hidden; width: 0px;" />
    <el-form ref="registerForm" :style="'background-color:'+bgColor+';color:'+hdColor" :model="registerForm" :rules="registerRules" class="register-form" v-loading="loadInfo">
      <div style="margin-bottom: 10px;">
        <div style="width: 20%; display: inline-block;">
          <el-image v-if="logo" :src="logo" fit="contain" class="logo-img">
            <el-image  slot="error" :src="defLogo" fit="contain" class="logo-img"/>
          </el-image>
        </div>
        <div class="title">{{title}}</div>
      </div>
      <el-button type="text" class="reg-title">用户注册</el-button>
      <el-form-item prop="username">
        <el-input v-model="registerForm.username" type="text" auto-complete="off" placeholder="账号">
          <svg-icon slot="prefix" icon-class="user" class="el-input__icon input-icon" />
        </el-input>
      </el-form-item>
      <el-form-item prop="phone">
        <el-input v-model="registerForm.phone" type="text" maxlength="11" auto-complete="off" placeholder="手机号（用于商务联系）">
          <svg-icon slot="prefix" icon-class="phone" class="el-input__icon input-icon" />
        </el-input>
      </el-form-item>
      <el-form-item prop="password">
        <el-input
          v-model="registerForm.password"
          type="password"
          auto-complete="off"
          :show-password="true"
          placeholder="密码"
          @keyup.enter.native="handleRegister"
        >
          <svg-icon slot="prefix" icon-class="password" class="el-input__icon input-icon" />
        </el-input>
      </el-form-item>
      <el-form-item prop="confirmPassword">
        <el-input
          v-model="registerForm.confirmPassword"
          type="password"
          auto-complete="off"
          placeholder="确认密码"
          @keyup.enter.native="handleRegister"
        >
          <svg-icon slot="prefix" icon-class="password" class="el-input__icon input-icon" />
        </el-input>
      </el-form-item>
      <el-form-item prop="nickName">
        <el-input v-model="registerForm.nickName" type="text" maxlength="30" auto-complete="off" placeholder="公司/显示名（选填）" @keyup.enter.native="handleRegister">
          <svg-icon slot="prefix" icon-class="user" class="el-input__icon input-icon" />
        </el-input>
      </el-form-item>
      <el-form-item style="width:100%;">
        <el-button
          :loading="loading"
          size="medium"
          type="primary"
          style="width:100%;"
          @click.native.prevent="handleRegister"
        >
          <span v-if="!loading">注 册</span>
          <span v-else>注 册 中...</span>
        </el-button>
        <div style="float: right;margin-top: 10px">
          <el-button type="text" @click="goLogin({})">返回登录</el-button>
        </div>
      </el-form-item>
    </el-form>
    <!--  底部  -->
    <div class="el-register-footer">
      <span>{{copyright}}</span>
    </div>
  </div>
</template>

<script>
import { register } from "@/api/login";
import ThemePicker from "@/components/ThemePicker/index.vue";


export default {
  name: "Register",
  components: {ThemePicker},
  computed: {
    theme() {
      return this.$store.state.settings.theme;
    },
    sideTheme() {
      return this.$store.state.settings.sideTheme;
    },
    bgColor() {
      return this.$store.state.settings.headerBgColor;
    },
    hdColor() {
      return this.$store.state.settings.rightToolbarColor;
    },
    // 把当前项目的主题色注入为 CSS 变量，供光晕/顶部高光条跟随项目主题变化
    rootCss() {
      const accent = this.theme || '#0071e3';
      return this.bgCss +
        ';--current-color:' + accent +
        ';--reg-accent:' + accent + ';';
    }
  },
  data() {
    const equalToPassword = (rule, value, callback) => {
      if (this.registerForm.password !== value) {
        callback(new Error("两次输入的密码不一致"));
      } else {
        callback();
      }
    };
    return {
      title : process.env.VUE_APP_TITLE,
      defLogo: require("@/assets/logo/logo.png"),
      logo : undefined,
      bgCss : '',
      registerForm: {
        username: "",
        password: "",
        confirmPassword: "",
        phone: "",
        nickName: ""
      },
      registerRules: {
        username: [
          { required: true, trigger: "blur", message: "请输入您的账号" },
          { min: 2, max: 20, message: '用户账号长度必须介于 2 和 20 之间', trigger: 'blur' }
        ],
        password: [
          { required: true, trigger: "blur", message: "请输入您的密码" },
          { min: 5, max: 20, message: '用户密码长度必须介于 5 和 20 之间', trigger: 'blur' }
        ],
        confirmPassword: [
          { required: true, trigger: "blur", message: "请再次输入您的密码" },
          { required: true, validator: equalToPassword, trigger: "blur" }
        ],
        phone: [
          { required: true, trigger: "blur", message: "请输入手机号（用于商务联系）" },
          { pattern: /^1[3-9]\d{9}$/, message: "请输入正确的 11 位手机号", trigger: "blur" }
        ],
        nickName: [
          { max: 30, message: "公司/显示名不能超过 30 个字符", trigger: "blur" }
        ]
      },
      loadInfo: false,
      loading: false,
      copyright: ''
    };
  },
  created() {
    const q = this.$route.query.phone;
    if (q && /^1[3-9]\d{9}$/.test(q)) this.registerForm.phone = q;
    this.getSiteInfo();
  },
  methods: {
    goLogin(query) {
      let path = '/login';
      if(this.$route.params.project){
        path = '/' + this.$route.params.project + '/login';
      }
      this.$router.push({
        path: path,
        query: query
      });
    },
    async getSiteInfo() {
      this.loadInfo = true;
      const project = this.$route.params.project;
      const data = await this.$store.dispatch("settings/SiteInfo", project);
      const bgPath = (data.background && data.background !== '') ? data.background : '/images/bg.jpg';
      this.bgCss = "backgroundImage: linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url('" + bgPath + "'); background-color: #000;"
      this.logo = data.logo ? data.logo : this.defLogo;
      this.title = data['site_title'] ? data['site_title'] : process.env.VUE_APP_TITLE;
      this.copyright = data.copyright;
      this.loadInfo = false;
    },
    handleRegister() {
      this.$refs.registerForm.validate(valid => {
        if (valid) {
          this.loading = true;
          // 注册没有验证码；nickName 为空时不传，由后端缺省为用户名
          const f = this.registerForm;
          const body = {
            username: f.username.trim(),
            password: f.password,
            confirmPassword: f.confirmPassword,
            phone: f.phone.trim()
          };
          if (f.nickName && f.nickName.trim()) body.nickName = f.nickName.trim();
          register(body).then(res => {
            const query = this.$route.query;
            const username = this.registerForm.username;
            this.$alert("您的账号 " + username + " 已注册成功", '系统提示', {
              dangerouslyUseHTMLString: true,
              type: 'success'
            }).then(() => {
              this.goLogin(query);
            }).catch(() => {});
          }).catch(() => {
            // 错误信息（手机号已注册、用户名已存在、操作过于频繁、注册已关闭等）由请求拦截器按后端 msg 弹出
            this.loading = false;
          })
        }
      });
    }
  }
};
</script>

<style rel="stylesheet/scss" lang="scss">
.logo-img{
  width: 56px;
  height: 56px;
  object-fit: contain;
  vertical-align: middle;
  filter: drop-shadow(0 6px 16px rgba(0, 0, 0, 0.3));
  animation: regLogoRise 0.8s cubic-bezier(0.16, 1, 0.3, 1) 0.1s both;
}
.register {
  position: relative;
  background-color: #000000;
  background-position: center center;
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  background-size: cover;
  // 窄屏留边距，避免注册卡贴到屏幕两侧
  padding: 20px;
  overflow: hidden;

  // 氛围光晕：与登录页一致，主题色柔光缓慢漂移
  &::before,
  &::after {
    content: '';
    position: absolute;
    z-index: 0;
    border-radius: 50%;
    pointer-events: none;
    filter: blur(80px);
    opacity: 0.5;
  }
  &::before {
    width: 46vw;
    height: 46vw;
    max-width: 640px;
    max-height: 640px;
    top: -12%;
    left: -8%;
    background: radial-gradient(circle, var(--current-color, #3b82f6), transparent 70%);
    animation: regFloatGlowA 18s ease-in-out infinite alternate;
  }
  &::after {
    width: 40vw;
    height: 40vw;
    max-width: 560px;
    max-height: 560px;
    bottom: -14%;
    right: -6%;
    background: radial-gradient(circle, var(--reg-accent, #0071e3), transparent 70%);
    animation: regFloatGlowB 22s ease-in-out infinite alternate;
  }
}

@keyframes regFloatGlowA {
  from { transform: translate3d(0, 0, 0) scale(1); }
  to   { transform: translate3d(8%, 10%, 0) scale(1.15); }
}
@keyframes regFloatGlowB {
  from { transform: translate3d(0, 0, 0) scale(1.1); }
  to   { transform: translate3d(-10%, -8%, 0) scale(1); }
}
.title {
  display: inline-block;
  font-size: 32px;
  font-weight: 500;
  vertical-align: middle;
  letter-spacing: -0.025em;
  color: inherit;
}

.register-form {
  // 大屏固定 460px；窄屏占满可用宽度（受 .register 的 20px 边距约束），方便输入
  position: relative;
  z-index: 1;
  width: 460px;
  max-width: 100%;
  border-radius: 20px;
  background: rgba(29, 29, 31, 0.82);
  backdrop-filter: saturate(180%) blur(24px);
  -webkit-backdrop-filter: saturate(180%) blur(24px);
  padding: 52px 44px 28px 44px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.06) inset,
    0 20px 60px rgba(0, 0, 0, 0.45),
    0 8px 24px rgba(0, 0, 0, 0.3);
  animation: regCardEnter 0.7s cubic-bezier(0.16, 1, 0.3, 1) both;
  overflow: hidden;

  // 顶部一条品牌色渐变高光，与登录页呼应
  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, transparent, var(--current-color, #2997ff), var(--reg-accent, #0071e3), transparent);
    opacity: 0.9;
  }
  .el-input {
    height: 48px;
    input {
      height: 48px;
      background: rgba(255, 255, 255, 0.06);
      border-color: rgba(255, 255, 255, 0.1);
      color: #f5f5f7;
      border-radius: 10px;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
      &:focus {
        border-color: #2997ff;
        box-shadow: 0 0 0 3px rgba(41, 151, 255, 0.24);
      }
      &::placeholder {
        color: rgba(255, 255, 255, 0.35);
      }
    }
  }
  .input-icon {
    height: 48px;
    width: 14px;
    margin-left: 2px;
    color: rgba(255, 255, 255, 0.55);
  }
  .el-button--primary {
    height: 48px;
    border-radius: 10px;
    font-size: 16px;
    font-weight: 500;
    letter-spacing: 0;
    background: #0071e3;
    border-color: #0071e3;
    transition: background-color 0.15s ease, border-color 0.15s ease;
    &:hover {
      background-color: #0077ed;
      border-color: #0077ed;
    }
  }
  .reg-title {
    color: #2997ff;
    font-size: 17px;
    font-weight: 500;
  }
}

// 窄屏适当收紧内边距，把空间让给输入框
@media screen and (max-width: 480px) {
  .register-form {
    padding: 36px 24px 20px;
  }
}

@keyframes regCardEnter {
  from { opacity: 0; transform: translateY(24px) scale(0.98); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}

@keyframes regLogoRise {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}



.register-tip {
  font-size: 13px;
  text-align: center;
  color: rgba(255, 255, 255, 0.35);
}
.el-register-footer {
  height: 40px;
  line-height: 40px;
  position: fixed;
  bottom: 0;
  width: 100%;
  text-align: center;
  color: rgba(255, 255, 255, 0.35);
  font-size: 12px;
  letter-spacing: 0.01em;
}

.register.theme-light,
.register.theme-blue {
  .register-form {
    border-color: rgba(0, 0, 0, 0.08);
    box-shadow:
      0 1px 0 rgba(255, 255, 255, 0.7) inset,
      0 20px 60px rgba(0, 0, 0, 0.18),
      0 8px 24px rgba(0, 0, 0, 0.1);
    .el-input input {
      background: rgba(0, 0, 0, 0.03);
      border-color: rgba(0, 0, 0, 0.1);
      color: #1d1d1f;
      &:focus {
        border-color: #0071e3;
      }
      &::placeholder {
        color: rgba(0, 0, 0, 0.35);
      }
    }
    .input-icon {
      color: rgba(0, 0, 0, 0.45);
    }
  }
  .el-register-footer {
    color: rgba(255, 255, 255, 0.55);
  }
}

</style>

<template>
  <div :class="['register', sideTheme, { 'has-bg': hasBg }]" :style="rootCss">
    <theme-picker style="visibility: hidden; width: 0px;" />
    <div class="reg-layout">
      <section class="reg-story">
        <div class="reg-brand">
          <el-image v-if="logo" :src="logo" fit="contain" class="reg-logo">
            <el-image slot="error" :src="defLogo" fit="contain" class="reg-logo" />
          </el-image>
          <div class="reg-name">{{title}}</div>
        </div>
        <p class="reg-eyebrow">CREATE ACCOUNT</p>
        <h1 class="reg-headline">创建账号，<br>开始接入你的项目。</h1>
        <p class="reg-desc">注册后即可登录平台，管理设备、查看实时与历史数据。</p>
        <div class="reg-features">
          <span>设备与数据统一管理</span>
          <span>实时监测与历史追溯</span>
          <span>告警与报表</span>
        </div>
      </section>
      <el-form ref="registerForm" :style="'color:'+hdColor" :model="registerForm" :rules="registerRules" class="register-form" v-loading="loadInfo">
        <p class="reg-eyebrow">REGISTER</p>
        <h2 class="reg-title">用户注册</h2>
        <el-form-item prop="username">
          <el-input v-model="registerForm.username" type="text" auto-complete="off" placeholder="账号（2-20 位）">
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
            placeholder="密码（5-20 位）"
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
        <el-form-item class="reg-actions">
          <el-button
            :loading="loading"
            size="medium"
            type="primary"
            class="reg-submit"
            @click.native.prevent="handleRegister"
          >
            <span v-if="!loading">注 册</span>
            <span v-else>注 册 中...</span>
          </el-button>
          <div class="reg-back">
            已有账号？<el-button type="text" @click="goLogin({})">返回登录</el-button>
          </div>
        </el-form-item>
      </el-form>
    </div>
    <!--  底部  -->
    <div class="el-register-footer">
      <span>{{copyright}}</span>
    </div>
  </div>
</template>

<script>
import { register } from "@/api/login";
import ThemePicker from "@/components/ThemePicker/index.vue";
import { ensureContrastWithWhite, mixWithWhite, toRgba } from '@/utils/contrast'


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
    // 与登录页同一套取值：把当前主题配色注入为 CSS 变量
    rootCss() {
      const accent = this.theme || '#0071e3'
      const accentStrong = ensureContrastWithWhite(accent)
      const accentFocus = mixWithWhite(accent, 0.35)
      return this.bgCss +
        ';--login-accent:' + accentStrong +
        ';--current-color:' + accent +
        ';--current-color-focus:' + accentFocus +
        ';--current-color-ring:' + toRgba(accentFocus, 0.26) +
        ';--login-panel:' + (this.bgColor || '#1d1d1f') +
        ';--login-text:' + (this.hdColor || '#f5f5f7') + ';'
    },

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
      bgCss : '',
      hasBg: false,
      defLogo: require("@/assets/logo/logo.png"),
      logo : undefined,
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
      // 站点配置了背景图才铺图；否则只显示主题底色 + 网格光晕
      const bgPath = data.background && data.background !== '' ? data.background : '';
      this.hasBg = !!bgPath;
      this.bgCss = bgPath ? "backgroundImage: linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url('" + bgPath + "'); background-color: #000;" : '';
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
// 配色全部来自系统主题变量（--login-accent / --login-panel / --login-text / --current-color*），与登录页同源
.register {
  position: relative;
  min-height: 100%;
  height: 100%;
  overflow-y: auto;
  padding: 36px max(24px, 6vw) 60px;
  // 无背景图：主题底色；有背景图：由内联 bgCss 覆盖为图片
  background-color: var(--login-panel, #1d1d1f);
  background-position: center center;
  background-size: cover;
  --reg-fg: var(--login-text, #f5f5f7);
  display: flex;
  align-items: center;
  justify-content: center;
}
.register.has-bg { --reg-fg: #f5f5f7; }
.register, .reg-layout, .register-form { box-sizing: border-box; }
// 细网格 + 左下径向光晕：全部用主题主色加透明度；叠在背景图之上时降低强度
.register::before {
  content: '';
  position: fixed;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    repeating-linear-gradient(90deg, transparent 0 59px, color-mix(in srgb, var(--current-color, #3b82f6) 9%, transparent) 59px 60px),
    radial-gradient(ellipse at 15% 70%, color-mix(in srgb, var(--current-color, #3b82f6) 32%, transparent), transparent 65%);
}
.register.has-bg::before { opacity: 0.6; }
.reg-layout, .el-register-footer { position: relative; z-index: 1; }
.el-register-footer { position: absolute; }
.reg-layout {
  width: 100%;
  max-width: 1080px;
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 440px);
  align-items: center;
  gap: 6vw;
}
// 品牌区直接坐在背景图（带 40% 黑色遮罩）上，文字用白色系
.reg-story {
  min-width: 0;
  color: var(--reg-fg);
  animation: regFadeUp 0.6s ease both;
}
.reg-brand {
  display: flex;
  align-items: center;
  gap: 14px;
}
.reg-logo {
  width: 48px;
  height: 48px;
  flex: none;
  object-fit: contain;
  filter: drop-shadow(0 6px 16px rgba(0, 0, 0, 0.3));
}
.reg-name {
  font-size: 26px;
  font-weight: 500;
  line-height: 1.2;
  letter-spacing: -0.02em;
  word-break: break-all;
}
.reg-eyebrow {
  margin: 0;
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--current-color, #2997ff);
}
.reg-story .reg-eyebrow { margin-top: 56px; }
.register.has-bg .reg-story { text-shadow: 0 1px 8px rgba(0, 0, 0, 0.45); }
.register.has-bg .reg-story .reg-eyebrow { color: #fff; }
.reg-headline {
  margin: 18px 0;
  font-size: clamp(30px, 3.6vw, 46px);
  line-height: 1.3;
  font-weight: 600;
  color: var(--reg-fg);
}
.reg-desc {
  max-width: 440px;
  margin: 0;
  line-height: 1.9;
  color: color-mix(in srgb, var(--reg-fg) 72%, transparent);
}
.reg-features {
  display: grid;
  gap: 14px;
  margin-top: 32px;
  color: color-mix(in srgb, var(--reg-fg) 72%, transparent);
  span {
    border-left: 3px solid var(--current-color, #2997ff);
    padding-left: 14px;
  }
}

.register-form {
  position: relative;
  min-width: 0;
  padding: 36px;
  border-radius: 20px;
  background: color-mix(in srgb, var(--login-panel, #1d1d1f) 82%, transparent);
  backdrop-filter: saturate(180%) blur(24px);
  -webkit-backdrop-filter: saturate(180%) blur(24px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.06) inset,
    0 20px 60px rgba(0, 0, 0, 0.45),
    0 8px 24px rgba(0, 0, 0, 0.3);
  overflow: hidden;
  animation: regFadeUp 0.6s ease 0.08s both;
  &::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
    background: linear-gradient(90deg, transparent, var(--login-accent, #0071e3), var(--current-color, #3b82f6), transparent);
    opacity: 0.9;
  }
  .reg-title {
    margin: 12px 0 24px;
    font-size: 25px;
    font-weight: 500;
    color: var(--login-text, #f5f5f7);
  }
  .reg-eyebrow { color: var(--login-accent, #0071e3); }
  .el-form-item { margin-bottom: 20px; }
  .el-input {
    height: 48px;
    input {
      height: 48px;
      background: color-mix(in srgb, var(--login-accent, #ffffff) 10%, rgba(255, 255, 255, 0.04));
      border-color: color-mix(in srgb, var(--login-accent, #ffffff) 25%, rgba(255, 255, 255, 0.1));
      color: var(--login-text, #f5f5f7);
      border-radius: 10px;
      transition: border-color 0.3s, box-shadow 0.3s;
      &:focus {
        border-color: var(--current-color-focus, #2997ff);
        box-shadow: 0 0 0 3px var(--current-color-ring, rgba(41, 151, 255, 0.2));
      }
      &::placeholder { color: rgba(255, 255, 255, 0.35); }
    }
  }
  .input-icon {
    height: 48px;
    width: 14px;
    margin-left: 2px;
    color: rgba(255, 255, 255, 0.55) !important;
  }
  .reg-submit {
    width: 100%;
    height: 48px;
    border-radius: 10px;
    font-size: 16px;
    font-weight: 500;
    background: var(--login-accent, #0071e3);
    border-color: var(--login-accent, #0071e3);
    &:hover, &:focus {
      background: var(--login-accent, #0071e3);
      border-color: var(--login-accent, #0071e3);
      filter: brightness(1.1);
    }
  }
  .reg-back {
    margin-top: 12px;
    text-align: right;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.55);
    .el-button--text { color: var(--current-color-focus, #2997ff); padding: 0 0 0 4px; }
  }
}

.el-register-footer {
  height: 40px;
  line-height: 40px;
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  text-align: center;
  color: color-mix(in srgb, var(--reg-fg) 55%, transparent);
  font-size: 12px;
}

// 浅色系主题：卡片换白底深字（与登录页一致）
.register.theme-light,
.register.theme-blue {
  .register-form {
    background: rgba(255, 255, 255, 0.9);
    border-color: rgba(0, 0, 0, 0.08);
    box-shadow:
      0 1px 0 rgba(255, 255, 255, 0.7) inset,
      0 20px 60px rgba(0, 0, 0, 0.18),
      0 8px 24px rgba(0, 0, 0, 0.1);
    color: #1d1d1f !important;
    .reg-title { color: #1d1d1f; }
    .el-input input {
      background: color-mix(in srgb, var(--login-accent, #0071e3) 6%, rgba(0, 0, 0, 0.02));
      border-color: color-mix(in srgb, var(--login-accent, #0071e3) 25%, rgba(0, 0, 0, 0.1));
      color: #1d1d1f;
      &:focus { border-color: var(--login-accent, #0071e3); }
      &::placeholder { color: rgba(0, 0, 0, 0.35); }
    }
    .input-icon { color: rgba(0, 0, 0, 0.45) !important; }
    .reg-back { color: rgba(0, 0, 0, 0.55); }
    .reg-back .el-button--text { color: var(--login-accent, #0071e3); }
  }
}

@keyframes regFadeUp {
  from { opacity: 0; transform: translateY(14px); }
  to   { opacity: 1; transform: translateY(0); }
}
@media (prefers-reduced-motion: reduce) {
  .reg-story, .register-form { animation: none; }
}

@media screen and (max-width: 768px) {
  .register { padding: 24px 20px 56px; align-items: flex-start; }
  .reg-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
    max-width: 480px;
  }
  .reg-story .reg-eyebrow,
  .reg-desc,
  .reg-features { display: none; }
  .reg-headline { margin: 20px 0 0; font-size: 28px; }
  .register-form { padding: 28px 20px 20px; }
}
</style>

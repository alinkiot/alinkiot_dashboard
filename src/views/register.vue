<template>
  <div class="register">
    <theme-picker style="visibility: hidden; width: 0px;" />
    <div class="reg-layout">
      <section class="reg-story">
        <div class="reg-brand">
          <el-image v-if="logo" :src="logo" fit="contain" class="logo-img">
            <el-image slot="error" :src="defLogo" fit="contain" class="logo-img" />
          </el-image>
          <div class="title">{{title}}</div>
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
      <el-form ref="registerForm" :model="registerForm" :rules="registerRules" class="register-form" v-loading="loadInfo">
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


export default {
  name: "Register",
  components: {ThemePicker},
  computed: {
    theme() {
      return this.$store.state.settings.theme;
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
// 视觉参考 highway-command / night-cyan：深蓝底 + 细竖线网格 + 青蓝高光 + 半透明面板
.register {
  --reg-bg: #060b1a;
  --reg-panel: rgba(16, 30, 66, 0.55);
  --reg-br: rgba(64, 120, 255, 0.22);
  --reg-txt: #dce6ff;
  --reg-sub: #99acd6;
  --reg-cyan: #2bd4ff;
  position: relative;
  min-height: 100%;
  height: 100%;
  overflow-y: auto;
  padding: 36px max(24px, 6vw) 60px;
  color: var(--reg-txt);
  background:
    repeating-linear-gradient(90deg, transparent 0 59px, rgba(43, 212, 255, 0.03) 59px 60px),
    radial-gradient(ellipse at 15% 70%, #163465, transparent 65%),
    var(--reg-bg);
  display: flex;
  align-items: center;
  justify-content: center;
}
.register, .reg-layout, .register-form { box-sizing: border-box; }
.reg-layout {
  width: 100%;
  max-width: 1080px;
  margin: auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 440px);
  align-items: center;
  gap: 6vw;
}
.reg-story {
  min-width: 0;
  animation: regFadeUp 0.6s ease both;
}
.reg-brand {
  display: flex;
  align-items: center;
  gap: 14px;
}
.logo-img {
  width: 48px;
  height: 48px;
  flex: none;
  object-fit: contain;
}
.title {
  font-size: 23px;
  font-weight: 700;
  letter-spacing: 2px;
  color: var(--reg-cyan);
  word-break: break-all;
}
.reg-eyebrow {
  margin: 0;
  font-size: 11px;
  letter-spacing: 2px;
  color: var(--reg-cyan);
}
.reg-story .reg-eyebrow { margin-top: 56px; }
.reg-headline {
  margin: 18px 0;
  font-size: clamp(30px, 3.6vw, 48px);
  line-height: 1.3;
  letter-spacing: 1px;
  font-weight: 700;
  color: #fff;
}
.reg-desc {
  max-width: 440px;
  margin: 0;
  line-height: 1.9;
  color: var(--reg-sub);
}
.reg-features {
  display: grid;
  gap: 14px;
  margin-top: 32px;
  color: var(--reg-sub);
  span {
    border-left: 3px solid var(--reg-cyan);
    padding-left: 14px;
  }
}

.register-form {
  position: relative;
  min-width: 0;
  padding: 36px;
  border: 1px solid var(--reg-br);
  border-radius: 14px;
  background: var(--reg-panel);
  box-shadow: inset 0 1px 0 rgba(43, 212, 255, 0.13), 0 16px 48px rgba(0, 0, 0, 0.3);
  animation: regFadeUp 0.6s ease 0.08s both;
  .reg-title {
    margin: 12px 0 24px;
    font-size: 25px;
    font-weight: 700;
    color: #fff;
  }
  .el-form-item { margin-bottom: 20px; }
  .el-form-item__error { color: #ff7a87; }
  .el-input {
    height: 44px;
    input {
      height: 44px;
      background: rgba(6, 11, 26, 0.55);
      border: 1px solid var(--reg-br);
      border-radius: 8px;
      color: var(--reg-txt);
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
      &:focus {
        border-color: var(--reg-cyan);
        box-shadow: 0 0 0 2px rgba(43, 212, 255, 0.2);
      }
      &::placeholder { color: rgba(153, 172, 214, 0.65); }
    }
    .el-input__suffix { color: var(--reg-sub); }
  }
  .input-icon {
    height: 44px;
    width: 14px;
    margin-left: 2px;
    color: var(--reg-sub);
  }
  .reg-submit {
    width: 100%;
    height: 44px;
    border-radius: 8px;
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 2px;
    color: #060b1a;
    background: var(--reg-cyan);
    border-color: var(--reg-cyan);
    transition: filter 0.15s ease;
    &:hover, &:focus { filter: brightness(1.1); color: #060b1a; background: var(--reg-cyan); border-color: var(--reg-cyan); }
    &.is-loading { opacity: 0.8; }
  }
  .reg-back {
    margin-top: 12px;
    text-align: right;
    font-size: 13px;
    color: var(--reg-sub);
    .el-button--text { color: var(--reg-cyan); padding: 0 0 0 4px; }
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
  color: var(--reg-sub);
  font-size: 12px;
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
  .register-form { padding: 24px 20px; }
}
</style>

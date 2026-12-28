<template>
  <auth-shell
    :title="title"
    :logo="logo"
    :def-logo="defLogo"
    :copyright="copyright"
    :loading="loadInfo"
    eyebrow="CREATE ACCOUNT"
    :headline="['创建账号，', '开始接入你的项目。']"
    desc="注册后即可登录平台，管理设备、查看实时与历史数据。"
    :features="['设备与数据统一管理', '实时监测与历史追溯', '告警与报表']"
  >
    <el-form ref="registerForm" :model="registerForm" :rules="registerRules" class="register-form">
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
  </auth-shell>
</template>

<script>
import { register } from "@/api/login";
import AuthShell from "@/components/AuthShell/index.vue";


export default {
  name: "Register",
  components: {AuthShell},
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
// 背景 / 品牌区 / 卡片外壳 / 输入框与按钮基础样式都在 AuthShell；这里只放注册页独有的部分
.register-form {
  .reg-eyebrow {
    margin: 0;
    font-size: 11px;
    letter-spacing: 2px;
    color: var(--login-accent, #0071e3);
  }
  .reg-title {
    margin: 12px 0 24px;
    font-size: 25px;
    font-weight: 500;
    color: var(--login-text, #f5f5f7);
  }
  .reg-submit { width: 100%; letter-spacing: 2px; }
  .reg-back {
    margin-top: 12px;
    text-align: right;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.55);
    .el-button--text { color: var(--current-color-focus, #2997ff); padding: 0 0 0 4px; }
  }
}
.auth-shell.theme-light,
.auth-shell.theme-blue {
  .register-form {
    .reg-title { color: #1d1d1f; }
    .reg-back { color: rgba(0, 0, 0, 0.55); }
    .reg-back .el-button--text { color: var(--login-accent, #0071e3); }
  }
}
</style>

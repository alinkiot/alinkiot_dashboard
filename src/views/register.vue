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
    card-eyebrow="REGISTER"
    card-title="用户注册"
  >
    <el-form ref="registerForm" :model="registerForm" :rules="registerRules" label-position="top" class="register-form">
      <div v-if="inviteCode && inviteState === 'valid'" class="reg-invite ok">你将加入「{{ inviteTenant }}」的子账号</div>
      <div v-else-if="inviteCode && inviteState === 'invalid'" class="reg-invite bad">
        邀请链接无效或已过期，<a href="javascript:;" @click="toPlain">去普通注册</a>
      </div>
      <el-form-item label="账号" prop="username">
        <el-input v-model="registerForm.username" type="text" auto-complete="off" placeholder="账号（2-20 位）">
        </el-input>
      </el-form-item>
      <el-form-item label="手机号" prop="phone">
        <el-input v-model="registerForm.phone" type="text" maxlength="11" auto-complete="off" placeholder="手机号">
        </el-input>
      </el-form-item>
      <el-form-item label="密码" prop="password">
        <el-input
          v-model="registerForm.password"
          type="password"
          auto-complete="off"
          :show-password="true"
          placeholder="密码（5-20 位）"
          @keyup.enter.native="handleRegister"
        >
        </el-input>
      </el-form-item>
      <el-form-item label="确认密码" prop="confirmPassword">
        <el-input
          v-model="registerForm.confirmPassword"
          type="password"
          auto-complete="off"
          placeholder="确认密码"
          @keyup.enter.native="handleRegister"
        >
        </el-input>
      </el-form-item>
      <el-form-item label="公司/显示名" prop="nickName">
        <el-input v-model="registerForm.nickName" type="text" maxlength="30" auto-complete="off" placeholder="公司/显示名（选填）" @keyup.enter.native="handleRegister">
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
import { register, checkInvite } from "@/api/login";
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
          { required: true, trigger: "blur", message: "请输入手机号" },
          { pattern: /^1[3-9]\d{9}$/, message: "请输入正确的 11 位手机号", trigger: "blur" }
        ],
        nickName: [
          { max: 30, message: "公司/显示名不能超过 30 个字符", trigger: "blur" }
        ]
      },
      inviteCode: '',
      inviteState: '', // '' 校验中 | valid | invalid
      inviteTenant: '',
      loadInfo: false,
      loading: false,
      copyright: ''
    };
  },
  created() {
    const q = this.$route.query.phone;
    if (q && /^1[3-9]\d{9}$/.test(q)) this.registerForm.phone = q;
    this.getSiteInfo();
    const inv = this.$route.query.invite;
    this.inviteCode = typeof inv === 'string' ? inv.trim() : '';
    if (this.inviteCode) this.verifyInvite();
  },
  methods: {
    verifyInvite() {
      const code = this.inviteCode;
      checkInvite(code).then(res => {
        const d = res && res.data;
        if (code !== this.inviteCode) return;
        if (d && d.valid === true) {
          this.inviteTenant = d.tenantName || '';
          this.inviteState = 'valid';
        } else this.inviteState = 'invalid';
      }).catch(() => {
        if (code === this.inviteCode) this.inviteState = 'invalid';
      });
    },
    // 去掉 invite 参数，改走普通注册
    toPlain() {
      const query = Object.assign({}, this.$route.query);
      delete query.invite;
      this.inviteCode = '';
      this.inviteState = '';
      this.$router.replace({ path: this.$route.path, query });
    },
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
          if (this.inviteCode) body.inviteCode = this.inviteCode;
          register(body).then(res => {
            const query = Object.assign({}, this.$route.query);
            delete query.invite;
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
// 外壳、输入框、按钮样式都在 AuthShell；这里只放注册页独有的「返回登录」行
.register-form {
  .reg-invite {
    margin-bottom: 8px;
    padding: 4px 10px;
    font-size: 12px;
    line-height: 1.5;
    border-radius: 4px;
    &.ok { color: var(--cyan) !important; background: rgba(43, 212, 255, 0.1); }
    &.bad { color: var(--red) !important; background: rgba(255, 77, 94, 0.1); a { color: var(--cyan) !important; } }
  }
  .reg-back {
    margin-top: 12px;
    text-align: right;
    font-size: 12px;
    color: var(--sub);
  }
}
@media (max-width: 760px) {
  .register-form .reg-invite { padding: 4px 8px; margin-bottom: 4px; word-break: break-all; }
  .register-form .reg-back { margin-top: 8px; }
}
</style>

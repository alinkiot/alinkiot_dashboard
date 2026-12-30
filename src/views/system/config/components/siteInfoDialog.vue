<template>
  <div>
    <el-form-item label="站点名称:" prop="site_name">
      <el-input v-model="site.site_name" placeholder="请输入站点名称（如 AlinkIoT）" />
    </el-form-item>
    <el-form-item label="副标题:" prop="site_subtitle">
      <el-input v-model="site.site_subtitle" placeholder="请输入副标题（如 智慧物联网平台）" />
    </el-form-item>
    <el-form-item label="菜单样式:" prop="menuStyle">
      <el-radio-group v-model="site.menuStyle">
        <el-radio label="collapse">折叠式</el-radio>
        <el-radio label="expand">展开式（全部展示）</el-radio>
      </el-radio-group>
    </el-form-item>
    <el-form-item label="Logo:" prop="logo">
      <ImageUpload :limit=1 @input="handleLogoFile" :value="site.logo" />
    </el-form-item>
    <el-form-item label="设为默认:" prop="isDefault">
      <el-switch
        v-model="site.isDefault"
        active-color="#34c759"
        inactive-color="#ff3b30">
      </el-switch>
    </el-form-item>
    <el-form-item label="开启注册:" prop="isRegister">
      <el-switch
        v-model="site.isRegister"
        active-color="#34c759"
        inactive-color="#ff3b30">
      </el-switch>
    </el-form-item>
    <el-form-item label="开启验证码:" prop="captchaEnabled">
      <el-switch
        v-model="site.captchaEnabled"
        active-color="#34c759"
        inactive-color="#ff3b30">
      </el-switch>
    </el-form-item>
    <el-form-item label="登录方式:" prop="loginTypes">
      <el-select v-model="site.loginTypes" multiple style="width: 100%;" clearable>
        <el-option
          v-for="item in options"
          :key="item.value"
          :label="item.label"
          :value="item.value"
        />
      </el-select>
    </el-form-item>
    <el-form-item label="背景图:" prop="background">
      <ImageUpload :limit=1 @input="handleFile" :value="site.background" />
    </el-form-item>
    <InputTableSelect
      label="默认主题"
      showColumn="configName"
      :queryId="site.theme"
      :queryParams="query"
      table="config"
      @selectDone="selectThemeDone"
      prop="theme"
    />
    <el-form-item label="版权信息:" prop="copyright">
      <el-input v-model="site.copyright" placeholder="请输入版权信息" />
    </el-form-item>
    <el-form-item label="帮助链接:" prop="site_help">
      <el-input v-model="site.site_help" placeholder="请输入帮助链接" />
    </el-form-item>
    <div style="text-align: right;">
      <el-button v-if="canSave" type="primary" @click="submitForm">保存</el-button>
    </div>
  </div>
</template>
<script>
import savePerm from "./savePerm";

import InputTableSelect from "@/components/InputTableSelect/index.vue";

export default {
  mixins: [savePerm],
  components: {InputTableSelect},
  props: {
    form: {
      type: Object,
      require: true
    },
    project: {
      type: Object,
      default: function() { return {} }
    }
  },
  data() {
    return {
      query: {
        configKey : 'layout_setting',
        project: this.project.name
      },
      options : [
        { label : "帐号登录", value : "username_login"},
        { label : "手机号登录", value : "phone_login"},
        { label : "微信登录", value : "wechat_login"}
      ],
      site :{
        loginTypes : [
          'username_login'
        ],
        isDefault: false,
        isRegister: false,
        captchaEnabled: false,
        copyright: '',
        background: '',
        site_name: '',
        site_subtitle: '',
        menuStyle: 'collapse'
      }
    };
  },
  created() {
    if(this.form.configValue!== undefined && this.form.configValue !== ''){
      const options = JSON.parse(this.form.configValue);
      if(options){
        // 用 Object.assign 合并到 data 里已声明的响应式对象，不要整体替换。
        // 否则 menuStyle / site_name / site_subtitle 这些后加属性在 Vue2 下不是响应式的，
        // 单选框会出现「点了选不上」的现象。
        Object.assign(this.site, options);
      }
    }
    // 兼容旧配置：以前只有 site_title（值为"智慧物联网平台"），Logo 主标题写死 AlinkIoT。
    // 现在拆分出 site_name（站点名称/主标题）与 site_subtitle（副标题）两个可配置项。
    // 旧配置首次打开时补齐默认值，保证回显与改造前一致；site_title 原样保留，
    // 因为登录页 / 文档标题 / 数据大屏仍在使用它，避免影响那些地方。
    if (!this.site.site_name) {
      this.site.site_name = 'AlinkIoT'
    }
    if (!this.site.site_subtitle) {
      this.site.site_subtitle = this.site.site_title || ''
    }
    // 菜单样式缺省为折叠式；旧配置没有该字段时按折叠式处理
    if (!this.site.menuStyle) {
      this.site.menuStyle = 'collapse'
    }
  },
  methods: {
    selectThemeDone(config) {
      console.log(config);
      this.site.theme = config.configId
    },
    handleLogoFile(path){
      this.site.logo = path;
    },
    handleFile(path){
      this.site.background = path;
    },
    submitForm: function() {
      this.form.configValue = JSON.stringify(this.site);
      this.$emit('submit')
    }
  }
};
</script>
<style lang="scss" scoped>

.pre-img {
  width: 40%;
  padding-left: 10px;
}

</style>

<template>
  <div class="app-container">
    <el-row :gutter="20">
      <el-col :span="6" :xs="24">
        <el-card class="profile-card" shadow="never" :body-style="{ padding: '0' }">
          <div class="profile-cover"></div>
          <div class="profile-body">
            <div class="profile-avatar">
              <userAvatar :user="user" />
            </div>
            <div class="profile-identity">
              <div class="profile-name">{{ user.nickName || user.userName }}</div>
            </div>
            <ul class="profile-info">
              <li class="profile-info__item">
                <span class="profile-info__label"><svg-icon icon-class="peoples" /> 用户ID</span>
                <span class="profile-info__value">{{ user.userId }}</span>
              </li>
              <li class="profile-info__item">
                <span class="profile-info__label"><svg-icon icon-class="user" /> 用户名</span>
                <span class="profile-info__value">{{ user.userName }}</span>
              </li>
              <li class="profile-info__item" v-if="user.dept">
                <span class="profile-info__label"><svg-icon icon-class="tree" /> 部门</span>
                <span class="profile-info__value">{{ user.dept.deptName }} / {{ postGroup }}</span>
              </li>
              <li class="profile-info__item">
                <span class="profile-info__label"><svg-icon icon-class="peoples" /> 角色</span>
                <span class="profile-info__value">{{ roleGroup }}</span>
              </li>
            </ul>
          </div>
        </el-card>
      </el-col>
      <el-col :span="18" :xs="24">
          <el-tabs v-model="activeTab">
            <el-tab-pane label="基本资料" name="userinfo">
              <userInfo :user="user" />
            </el-tab-pane>
            <el-tab-pane label="修改密码" name="resetPwd">
              <resetPwd :user="user" />
            </el-tab-pane>
            <el-tab-pane label="第三方绑定" name="thirdBind">
              <el-card class="bind-card" shadow="never">
                <div class="bind-card__body">
                  <div class="bind-card__icon">
                    <svg-icon icon-class="wechat" class="bind-wechat-icon" />
                  </div>
                  <div class="bind-card__content">
                    <div class="bind-item bind-item--title">微信绑定</div>
                    <template v-if="user.wechat">
                      <div class="bind-item">登录名：{{user.userName}}</div>
                      <el-button type="info" size="mini" @click="unBindWechat">解除绑定</el-button>
                    </template>
                    <div class="bind-item" v-else>
                      <el-button type="primary" size="mini" @click="bindWechat">立即绑定</el-button>
                    </div>
                  </div>
                </div>
              </el-card>
            </el-tab-pane>
          </el-tabs>
      </el-col>
    </el-row>
    <el-dialog
      :show-close="false"
      :close-on-click-modal="false"
      :close-on-press-escape="false"
      title="微信绑定" :visible.sync="bindBox"  width="450px">
        <bindWechat @bindDone="bindWxDone" @onclose="bindBox=false"/>
    </el-dialog>
  </div>
</template>

<script>
import userAvatar from "./userAvatar";
import userInfo from "./userInfo";
import resetPwd from "./resetPwd";
import {wxUnBind, wxBind } from "@/api/iot/wx";
import bindWechat from "@/components/BindWechat";
import { getUserProfile } from "@/api/system/user";
import { siteInfo } from "@/api/login";


export default {
  name: "Profile",
  components: { userAvatar, userInfo, resetPwd, bindWechat },
  data() {
    return {
      user: {},
      roleGroup: {},
      postGroup: {},
      activeTab: "userinfo",
      bindBox: false,
      showBindBox: false
    };
  },
  created() {
    siteInfo().then(res => {
      // site_login 是后端按站点配置下发的字符串，未配置时为 undefined。
      // 直接 .includes 会抛 TypeError，整页白屏，这里做一次兜底。
      const loginTypes = (res.data && res.data.site_login) || '';
      this.showBindBox = String(loginTypes).includes('wechat_login');
    });
    this.getUser();
  },
  methods: {
    getUser() {
      getUserProfile().then(response => {
        this.user = response.data;
        this.roleGroup = response.roleGroup;
        this.postGroup = response.postGroup;
      });
    },
    bindWechat() {
      this.bindBox = true;
    },
    bindWxDone(data) {
      this.bindBox = false;
      wxBind(data.wechatSession).then(response => {
        this.getUser();
      });
    },
    unBindWechat() {
      this.$modal.confirm('确认解绑？').then(function() {
        return wxUnBind();
      }).then(() => {
        this.getUser();
        this.$modal.msgSuccess("解绑成功");
      }).catch(() => {});
    }
  }
};
</script>
<style lang="scss" scoped>
/* ===== 个人信息资料卡 ===== */
.profile-card {
  overflow: hidden;
}

.profile-cover {
  height: 96px;
  // 底色跟随当前主题色，叠一层白色高光渐变，明亮/暗色/绿色主题下都协调
  background-color: var(--current-color, #2156a4);
  background-image: linear-gradient(135deg, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0) 60%);
}

.profile-body {
  padding: 0 20px 20px;
}

.profile-avatar {
  position: relative;
  z-index: 1;
  margin-top: -52px;
  display: flex;
  justify-content: center;
  // 头像组件根节点包裹，给它加白色圆环底座
  ::v-deep .user-info-head {
    box-sizing: content-box;
    border: 4px solid var(--ui-surface, #fff);
    border-radius: 50%;
    background: var(--ui-surface, #fff);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.14);
  }
  ::v-deep .img-circle {
    border-radius: 50%;
  }
}

.profile-identity {
  text-align: center;
  margin-top: 8px;
}

.profile-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--ui-text-primary, #1d1d1f);
  line-height: 1.4;
}

.profile-info {
  list-style: none;
  margin: 18px 0 0;
  padding: 0;
}

.profile-info__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 0;
  border-bottom: 1px solid var(--ui-border, rgba(0, 0, 0, 0.08));
  font-size: 13px;

  &:last-child {
    border-bottom: none;
  }
}

.profile-info__label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ui-text-secondary, #6e6e73);
  white-space: nowrap;

  .svg-icon {
    color: var(--ui-text-secondary, #6e6e73);
    font-size: 15px;
  }
}

.profile-info__value {
  color: var(--ui-text-primary, #1d1d1f);
  font-weight: 500;
  text-align: right;
  word-break: break-all;
}

.bind-card {
  width: 100%;
  max-width: 400px;
  font-weight: 500;
  //background-color: #44d7b6;
  //color: white;
}

.bind-item {
  padding: 4px 0;
}

.bind-card__body {
  display: flex;
  align-items: center;
  gap: 16px;
}

.bind-card__icon {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 80px;
  height: 80px;
  border-radius: 8px;
  background: var(--ui-surface-2, #f5f5f7);
}

.bind-card__content {
  flex: 1;
  min-width: 0;
}

.bind-item--title {
  font-weight: 600;
}

.bind-wechat-icon {
  width: 44px;
  height: 44px;
  color: #09bb07;
}

</style>

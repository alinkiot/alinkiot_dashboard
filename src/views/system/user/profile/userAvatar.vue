<template>
  <div>
    <div class="user-info-head" @click="editCropper()">
      <el-image v-bind:src="options.img" class="img-circle img-lg">
        <div slot="error" class="image-slot">
          <el-image :src="defAvatar" class="img-circle img-lg"/>
        </div>
      </el-image>
    </div>
    <el-dialog :title="title" :visible.sync="open" width="720px" append-to-body custom-class="avatar-dialog" @opened="modalOpened" @close="closeDialog">
      <div class="avatar-editor">
        <div class="avatar-editor__crop">
          <vue-cropper
            ref="cropper"
            :img="options.img"
            :info="true"
            :autoCrop="options.autoCrop"
            :autoCropWidth="options.autoCropWidth"
            :autoCropHeight="options.autoCropHeight"
            :fixedBox="options.fixedBox"
            @realTime="realTime"
            v-if="visible"
          />
        </div>
        <div class="avatar-editor__preview">
          <div class="avatar-upload-preview">
            <img :src="previews.url" :style="previews.img" />
          </div>
        </div>
      </div>
      <div class="avatar-editor__actions">
        <el-upload action="#" :http-request="requestUpload" :show-file-list="false" :before-upload="beforeUpload">
          <el-button size="small">选择
            <i class="el-icon-upload el-icon--right"></i>
          </el-button>
        </el-upload>
        <el-button-group>
          <el-button icon="el-icon-plus" size="small" @click="changeScale(1)"></el-button>
          <el-button icon="el-icon-minus" size="small" @click="changeScale(-1)"></el-button>
          <el-button icon="el-icon-refresh-left" size="small" @click="rotateLeft()"></el-button>
          <el-button icon="el-icon-refresh-right" size="small" @click="rotateRight()"></el-button>
        </el-button-group>
        <el-button type="primary" size="small" @click="uploadImg()">提 交</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import store from "@/store";
import { VueCropper } from "vue-cropper";
import {updateUserProfile, uploadAvatar} from "@/api/system/user";

export default {
  components: { VueCropper },
  props: {
    user: {
      type: Object
    }
  },
  data() {
    return {
      defAvatar: require("@/assets/images/profile.png"),
      // 是否显示弹出层
      open: false,
      // 是否显示cropper
      visible: false,
      // 弹出层标题
      title: "修改头像",
      filename: '',
      options: {
        img: store.getters.avatar, //裁剪图片的地址
        autoCrop: true, // 是否默认生成截图框
        autoCropWidth: 200, // 默认生成截图框宽度
        autoCropHeight: 200, // 默认生成截图框高度
        fixedBox: true // 固定截图框大小 不允许改变
      },
      previews: {}
    };
  },
  methods: {
    // 编辑头像
    editCropper() {
      this.open = true;
    },
    // 打开弹出层结束时的回调
    modalOpened() {
      this.visible = true;
    },
    // 覆盖默认的上传行为
    requestUpload() {
    },
    // 向左旋转
    rotateLeft() {
      this.$refs.cropper.rotateLeft();
    },
    // 向右旋转
    rotateRight() {
      this.$refs.cropper.rotateRight();
    },
    // 图片缩放
    changeScale(num) {
      num = num || 1;
      this.$refs.cropper.changeScale(num);
    },
    // 上传预处理
    beforeUpload(file) {
      if (file.type.indexOf("image/") == -1) {
        this.$modal.msgError("文件格式错误，请上传图片类型,如：JPG，PNG后缀的文件。");
      } else {
        this.filename = file.name;
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
          this.options.img = reader.result;
        };
      }
    },
    // 上传图片
    uploadImg() {
      this.$refs.cropper.getCropBlob(data => {
        let formData = new FormData();
        formData.append("file", data, this.filename);
        uploadAvatar(formData).then(response => {
          this.open = false;
          const path = '/' + response.path;
          const data = {
            userId: this.user.userId,
            avatar: path
          };
          updateUserProfile(data).then(response => {
            this.options.img = process.env.VUE_APP_BASE_API + path;
            store.commit('SET_AVATAR', this.options.img);
            this.visible = false;
            this.$modal.msgSuccess("修改成功");
          });
        });
      });
    },
    // 实时预览
    realTime(data) {
      this.previews = data;
    },
    // 关闭窗口
    closeDialog() {
      this.options.img = store.getters.avatar
      this.visible = false;
    }
  }
};
</script>
<style scoped lang="scss">
.user-info-head {
  position: relative;
  display: block;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  overflow: hidden;
  cursor: pointer;

  .el-image {
    display: block;
  }
}

// 用 flex 居中 + 号，不依赖 line-height
.user-info-head:hover:after {
  content: '+';
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #eee;
  background: rgba(0, 0, 0, 0.5);
  font-size: 32px;
  font-weight: 300;
  line-height: 1;
  border-radius: 50%;
}

// 弹窗已 append-to-body，不再受个人卡片层叠上下文影响；以下为弹窗内部布局
.avatar-editor {
  display: flex;
  gap: 16px;
  align-items: stretch;

  &__crop {
    position: relative;
    flex: 1 1 0;
    min-width: 0;
    height: 350px;
  }

  &__preview {
    flex: 0 0 240px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  // 覆盖全局 alinkiot.scss 里依赖旧栅格的绝对定位写法
  .avatar-upload-preview {
    position: relative;
    top: auto;
    transform: none;
    flex: none;
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-top: 12px;

    ::v-deep .el-upload {
      display: inline-block;
    }
  }
}

@media (max-width: 767px) {
  .avatar-editor {
    flex-direction: column;

    &__crop {
      flex: none;
      width: 100%;
      height: 280px;
    }

    &__preview {
      flex: none;
    }
  }

  .avatar-editor__actions {
    justify-content: center;
  }
}
</style>

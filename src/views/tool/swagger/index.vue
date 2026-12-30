<template>
  <div class="swagger-frame">
    <i-frame :src="url" />
  </div>
</template>
<script>
import iFrame from "@/components/iFrame/index";
import request from "@/utils/request";
import { getToken } from "@/utils/auth";
export default {
  name: "Swagger",
  components: { iFrame },
  data() {
    return {
      url: "/swagger-ui/index.html"
    };
  },
  created(){
    this.onMessage = (e) => {
      // 只接受同源 iframe 的消息
      if (e.origin !== window.location.origin) return;
      const data = e.data;
      if(data && data.type === 'swagger' && data.event === 'done'){
        // 接口定义现在需要登录：由父页面用带 Authorization 头的 request 取 JSON，再把 spec 对象交给 iframe 里的 swagger-ui。
        // token 只通过同源 postMessage 传给 iframe（供“Try it out”请求加头），不拼进 URL
        request({ url: '/swagger/default.json', method: 'get' }).then(spec => {
          const myFrame = document.getElementById('myFrame');
          if (!myFrame || !myFrame.contentWindow) return;
          myFrame.contentWindow.postMessage({
            type : 'swagger',
            spec : spec,
            token : getToken()
          }, window.location.origin);
        }).catch(() => {});
      }
    };
    window.addEventListener("message", this.onMessage);
  },
  beforeDestroy() {
    window.removeEventListener("message", this.onMessage);
  }
};
</script>

<style lang="scss" scoped>
// Swagger UI 是后端直出的第三方页面，不跟随前端主题。
// 与其硬改它的内部样式（升级即失效），不如把它当成"内嵌文档"：
// 白底 + 圆角 + 描边，让它读起来像一张嵌进来的 A4 纸，而不是"页面坏了"。
.swagger-frame {
  margin: 16px;
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}
</style>

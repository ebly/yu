import { createApp } from "vue";
import { createPinia } from "pinia";
import ElementPlus from "element-plus";
import zhCn from "element-plus/es/locale/lang/zh-cn";
import "element-plus/dist/index.css";
import * as Icons from "@element-plus/icons-vue";
import App from "./App.vue";
import router from "./router.js";
import { setUnauthorizedHandler } from "./api.js";
import "./styles.css";

const app = createApp(App);
app.use(createPinia());
app.use(router);
app.use(ElementPlus, { locale: zhCn, size: "default" });
for (const [name, comp] of Object.entries(Icons)) {
  app.component(name, comp);
}
setUnauthorizedHandler(() => {
  if (router.currentRoute.value.path !== "/login") {
    router.replace({ path: "/login", query: { redirect: router.currentRoute.value.fullPath } });
  }
});
app.mount("#app");

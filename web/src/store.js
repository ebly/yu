import { defineStore } from "pinia";
import { api, getToken, setToken, clearToken } from "./api.js";

const TAGS_KEY = "ekadmin_tags";

export const useAppStore = defineStore("app", {
  state: () => ({
    token: getToken(),
    user: null,
    site: { title: "鱼店助手", version: "管理员版" },
    info: {},
    collapsed: false,
    tags: JSON.parse(localStorage.getItem(TAGS_KEY) || "[{\"path\":\"/index\",\"title\":\"主页\"}]"),
  }),
  actions: {
    async login(account, password) {
      const { data } = await api.post("/login", { account, password });
      this.token = data.token;
      setToken(data.token);
      this.user = data.user;
      return data;
    },
    logout() {
      this.token = "";
      this.user = null;
      clearToken();
      localStorage.removeItem(TAGS_KEY);
    },
    async fetchProfile() {
      const { data } = await api.get("/user/info");
      this.user = data.userInfo;
      if (data.site) this.site = data.site;
      try {
        const r = await api.get("/setting/admin/yudianinfo");
        this.info = r.data;
      } catch (e) { /* ignore */ }
      return this.user;
    },
    addTag(tag) {
      if (!tag || !tag.path || tag.path.startsWith("/login")) return;
      if (tag.path.startsWith("/product/add_product")) return; // 编辑页不进入标签栏
      const exist = this.tags.find((t) => t.path === tag.path);
      if (!exist) {
        this.tags.push({ path: tag.path, title: tag.title });
        this.persistTags();
      }
    },
    removeTag(path) {
      this.tags = this.tags.filter((t) => t.path !== path);
      if (!this.tags.length) this.tags = [{ path: "/index", title: "主页" }];
      this.persistTags();
    },
    closeOtherTags(path) {
      this.tags = this.tags.filter((t) => t.path === path || t.path === "/index");
      this.persistTags();
    },
    persistTags() {
      localStorage.setItem(TAGS_KEY, JSON.stringify(this.tags));
    },
  },
});

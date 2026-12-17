<template>
  <div class="shell" :class="{ collapsed }">
    <!-- 顶栏 -->
    <header class="topbar">
      <div class="tb-left">
        <button class="icon-btn" title="展开/收起菜单" @click="store.collapsed = !store.collapsed">
          <el-icon :size="18"><Fold v-if="!store.collapsed" /><Expand v-else /></el-icon>
        </button>
        <div class="crumb">
          <span class="crumb-home" @click="router.push('/index')">首页</span>
          <template v-if="route.path !== '/index'">
            <el-icon class="crumb-sep"><ArrowRight /></el-icon>
            <span class="crumb-cur">{{ route.meta.title }}</span>
          </template>
        </div>
      </div>
      <div class="tb-right">
        <div class="ver-btn" @click="router.push('/vipbenefits/vipbenefits')">
          <span>{{ store.site.version || "管理员版" }}</span>
          <em v-if="isAdmin" class="admin-badge">管理员</em>
          <em v-else>升级</em>
        </div>
        <button class="icon-btn" title="刷新当前页" @click="reloadPage">
          <el-icon :size="17"><Refresh /></el-icon>
        </button>
        <el-dropdown trigger="click" @command="onUserCommand">
          <div class="user-chip">
            <span class="avatar">{{ avatarText }}</span>
            <span class="uname">{{ store.user?.real_name || store.user?.account || "管理员" }}</span>
            <el-icon><ArrowDown /></el-icon>
          </div>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="profile">{{ store.user?.account }}（{{ store.user?.email || "未绑定邮箱" }}）</el-dropdown-item>
              <el-dropdown-item divided command="password">修改密码</el-dropdown-item>
              <el-dropdown-item divided command="logout">退出登录</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <button class="icon-btn" title="布局配置" @click="drawer = true">
          <el-icon :size="17"><Setting /></el-icon>
        </button>
      </div>
    </header>

    <div class="body">
      <!-- 侧栏 -->
      <aside class="sider">
        <div class="brand" @click="router.push('/index')">
          <div class="logo">鱼</div>
          <div v-show="!store.collapsed" class="brand-text">
            <b>{{ store.site.title || "鱼店助手" }}</b>
            <span>智能发货管理系统</span>
          </div>
        </div>
        <el-scrollbar class="menu-scroll">
          <el-menu :default-active="activeMenu" :collapse="store.collapsed" :default-openeds="openeds" unique-opened router class="side-menu">
            <template v-for="m in menuTree" :key="m.path">
              <el-sub-menu v-if="m.children" :index="m.path">
                <template #title>
                  <el-icon><component :is="m.icon" /></el-icon>
                  <span>{{ m.title }}</span>
                </template>
                <template v-for="c in m.children" :key="c.path">
                  <el-menu-item :index="c.path">
                    <span>{{ c.title }}</span>
                    <em v-if="c.group" class="group-tag">{{ c.group }}</em>
                  </el-menu-item>
                </template>
              </el-sub-menu>
              <el-menu-item v-else :index="m.path">
                <el-icon><component :is="m.icon" /></el-icon>
                <template #title>{{ m.title }}</template>
              </el-menu-item>
            </template>
          </el-menu>
        </el-scrollbar>
      </aside>

      <!-- 主区域 -->
      <div class="main-wrap">
        <div v-if="store.tags.length" class="tags-bar">
          <span v-for="t in store.tags" :key="t.path" class="tag-pill" :class="{ active: t.path === activeMenu }" @click="router.push(t.path)">
            {{ t.title }}
            <el-icon v-if="t.path !== '/index'" class="tag-close" @click.stop="closeTag(t.path)"><Close /></el-icon>
          </span>
        </div>
        <main class="main">
          <router-view v-slot="{ Component }">
            <component :is="Component" :key="reloadKey + route.fullPath" />
          </router-view>
        </main>
      </div>
    </div>

    <!-- 右侧贴边“联系我们” -->
    <div class="kefu" @click="contactVisible = true">
      <div class="kefu-icon"><el-icon :size="20"><Service /></el-icon></div>
      <span>联系我们</span>
    </div>

    <!-- 系统提示弹窗 -->
    <el-dialog v-model="popupVisible" :title="popup.title || '系统提示'" width="440px" align-center :close-on-click-modal="false">
      <div class="popup-content">{{ popup.content }}</div>
      <template #footer>
        <div class="popup-foot">
          <el-checkbox v-model="popupNever">下次不再显示</el-checkbox>
          <el-button type="primary" @click="closePopup">好的</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 联系我们 -->
    <el-dialog v-model="contactVisible" title="联系我们" width="440px" align-center>
      <div class="contact-list">
        <div class="contact-row"><span>QQ 客服</span><b>{{ contact.qqService || "—" }}（{{ contact.qqServiceNote || "客服" }}）</b></div>
        <div class="contact-row"><span>QQ 群</span><b>{{ contact.qqGroup || "—" }}（{{ contact.qqGroupNote || "交流群" }}）</b></div>
        <div class="contact-row"><span>在线客服</span><b>{{ contact.onlineServiceUrl ? "已配置" : "未配置" }}</b></div>
        <div class="muted">自建演示环境：以上联系方式可在服务端 settings 中修改。</div>
      </div>
    </el-dialog>

    <!-- 修改密码 -->
    <el-dialog v-model="pwdVisible" title="修改密码" width="420px" align-center>
      <el-form label-width="80px">
        <el-form-item label="原密码"><el-input v-model="pwd.old_password" type="password" show-password placeholder="请输入原密码" /></el-form-item>
        <el-form-item label="新密码"><el-input v-model="pwd.new_password" type="password" show-password placeholder="至少 6 位" /></el-form-item>
        <el-form-item label="确认密码"><el-input v-model="pwd.confirm_password" type="password" show-password placeholder="再次输入新密码" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pwdVisible = false">取消</el-button>
        <el-button type="primary" :loading="pwdLoading" @click="savePwd">保存</el-button>
      </template>
    </el-dialog>

    <!-- 布局配置抽屉 -->
    <el-drawer v-model="drawer" title="布局配置" size="300px">
      <div class="layout-cfg">
        <div class="cfg-item">
          <span>侧边栏</span>
          <el-switch v-model="store.collapsed" active-text="收起" inactive-text="展开" inline-prompt />
        </div>
        <div class="cfg-item">
          <span>标签栏</span>
          <el-switch v-model="showTags" @change="toggleTags" />
        </div>
        <div class="cfg-item">
          <span>主题色</span>
          <el-color-picker v-model="themeColor" :predefine="['#2f6bff', '#16a34a', '#7c3aed', '#0ea5e9', '#f97316']" @change="applyTheme" />
        </div>
        <el-button class="mt16" style="width: 100%" @click="resetLayout">恢复默认</el-button>
      </div>
    </el-drawer>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { menuTree } from "../router.js";
import { useAppStore } from "../store.js";
import { api } from "../api.js";

const store = useAppStore();
const route = useRoute();
const router = useRouter();

const reloadKey = ref(0);
const drawer = ref(false);
const showTags = ref(true);
const themeColor = ref(localStorage.getItem("ekadmin_theme") || "#2f6bff");

const activeMenu = computed(() => route.meta.active || route.path);
const isAdmin = computed(() => Number(store.user?.is_admin || 0) === 1 || Number(store.user?.level || 0) >= 1);
const openeds = computed(() => {
  const group = menuTree.find((m) => m.children && m.children.some((c) => c.path === activeMenu.value));
  return ["/product", "/order", "/card", "/yushop", "/statistics", "/configuration", "/vipbenefits", "/community", group ? group.path : "/product"];
});
const avatarText = computed(() => {
  const n = store.user?.real_name || store.user?.account || "管";
  return n.slice(0, 1).toUpperCase();
});

watch(
  () => route.fullPath,
  () => {
    store.addTag({ path: activeMenu.value, title: route.meta.title || "页面" });
  },
  { immediate: true }
);

function closeTag(path) {
  const idx = store.tags.findIndex((t) => t.path === path);
  store.removeTag(path);
  if (activeMenu.value === path) {
    const next = store.tags[Math.max(0, idx - 1)] || store.tags[0];
    router.push(next.path);
  }
}
function reloadPage() {
  reloadKey.value++;
  ElMessage.success("页面已刷新");
}

/* 弹窗 / 联系方式 */
const popupVisible = ref(false);
const popupNever = ref(false);
const popup = reactive({ title: "系统提示", content: "" });
const contactVisible = ref(false);
const contact = reactive({});
const SESSION_KEY = "ekadmin_popup_dismissed";

async function loadLazy() {
  try {
    const { data } = await api.get("/system/contact_info");
    Object.assign(contact, data || {});
  } catch (e) { /* ignore */ }
  try {
    if (!sessionStorage.getItem(SESSION_KEY)) {
      const { data } = await api.get("/system/popup_content");
      if (data && (data.forceReminder || data.content)) {
        popup.title = data.title || "系统提示";
        popup.content = data.content || "";
        popupVisible.value = true;
      }
    }
  } catch (e) { /* ignore */ }
}
async function closePopup() {
  popupVisible.value = false;
  if (popupNever.value) {
    sessionStorage.setItem(SESSION_KEY, "1");
    try { await api.post("/system/popup_content/dismiss"); } catch (e) { /* ignore */ }
  }
}

/* 用户菜单 */
const pwdVisible = ref(false);
const pwdLoading = ref(false);
const pwd = reactive({ old_password: "", new_password: "", confirm_password: "" });
async function onUserCommand(cmd) {
  if (cmd === "logout") {
    store.logout();
    router.replace("/login");
  } else if (cmd === "password") {
    pwd.old_password = pwd.new_password = pwd.confirm_password = "";
    pwdVisible.value = true;
  } else if (cmd === "profile") {
    ElMessage.info(`当前登录账号：${store.user?.account || "-"}`);
  }
}
async function savePwd() {
  if (!pwd.old_password || !pwd.new_password) return ElMessage.warning("请填写完整");
  if (pwd.new_password !== pwd.confirm_password) return ElMessage.warning("两次输入的新密码不一致");
  pwdLoading.value = true;
  try {
    await api.post("/user/password", pwd);
    ElMessage.success("密码修改成功，请重新登录");
    pwdVisible.value = false;
    store.logout();
    router.replace("/login");
  } catch (e) {
    ElMessage.error(e.message);
  } finally {
    pwdLoading.value = false;
  }
}

/* 布局配置 */
function applyTheme(c) {
  if (!c) return;
  localStorage.setItem("ekadmin_theme", c);
  const el = document.documentElement;
  el.style.setProperty("--el-color-primary", c);
  el.style.setProperty("--el-color-primary-light-3", c + "aa");
  el.style.setProperty("--el-color-primary-light-5", c + "88");
  el.style.setProperty("--el-color-primary-light-7", c + "55");
  el.style.setProperty("--el-color-primary-light-8", c + "33");
  el.style.setProperty("--el-color-primary-light-9", c + "14");
}
function toggleTags(v) {
  document.querySelector(".tags-bar")?.style.setProperty("display", v ? "" : "none");
}
function resetLayout() {
  store.collapsed = false;
  themeColor.value = "#2f6bff";
  applyTheme("#2f6bff");
  showTags.value = true;
  toggleTags(true);
}

onMounted(async () => {
  applyTheme(themeColor.value);
  if (!store.user) {
    try { await store.fetchProfile(); } catch (e) { /* ignore */ }
  }
  loadLazy();
});
</script>

<style scoped>
.shell { min-height: 100vh; background: var(--app-bg); }
.topbar {
  position: fixed; top: 0; left: 0; right: 0; height: var(--app-header-h); z-index: 100;
  background: #fff; display: flex; align-items: center; justify-content: space-between; padding: 0 16px 0 8px;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.06); border-bottom: 1px solid #eef1f6;
}
.tb-left { display: flex; align-items: center; gap: 6px; min-width: 0; }
.tb-right { display: flex; align-items: center; gap: 8px; }
.icon-btn {
  width: 34px; height: 34px; border: 0; background: transparent; border-radius: 8px; cursor: pointer; color: #4b5563;
  display: inline-flex; align-items: center; justify-content: center;
}
.icon-btn:hover { background: #f1f4f9; color: var(--el-color-primary); }
.crumb { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #6b7280; margin-left: 4px; }
.crumb-home { cursor: pointer; } .crumb-home:hover { color: var(--el-color-primary); }
.crumb-sep { font-size: 11px; color: #9ca3af; }
.crumb-cur { color: #1f2937; font-weight: 600; font-size: 14px; }
.ver-btn {
  position: relative; display: flex; align-items: center; height: 30px; padding: 0 14px; border-radius: 8px;
  background: var(--el-color-primary); color: #fff; font-size: 13px; cursor: pointer; margin-right: 4px;
}
.ver-btn em {
  position: absolute; top: -10px; right: -8px; font-style: normal; font-size: 11px; background: #ff4d4f; color: #fff;
  padding: 1px 6px; border-radius: 8px 8px 8px 2px; line-height: 16px; box-shadow: 0 2px 6px rgba(255, 77, 79, 0.35);
  white-space: nowrap;
}
.ver-btn em.admin-badge { background: #16a34a; box-shadow: 0 2px 6px rgba(22, 163, 74, 0.35); }
.user-chip { display: flex; align-items: center; gap: 6px; cursor: pointer; padding: 4px 6px; border-radius: 8px; outline: none; }
.user-chip:hover { background: #f1f4f9; }
.avatar {
  width: 28px; height: 28px; border-radius: 50%; background: linear-gradient(135deg, #2f6bff, #7c9bff); color: #fff;
  display: inline-flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 600;
}
.uname { font-size: 13px; color: #1f2937; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.body { display: flex; padding-top: var(--app-header-h); min-height: 100vh; }
.sider {
  position: fixed; top: var(--app-header-h); bottom: 0; left: 0; width: 224px; background: #fff; z-index: 90;
  border-right: 1px solid #eef1f6; display: flex; flex-direction: column; transition: width 0.2s;
}
.collapsed .sider { width: 64px; }
.brand { display: flex; align-items: center; gap: 10px; padding: 14px 14px 10px; cursor: pointer; overflow: hidden; }
.logo {
  width: 34px; height: 34px; flex: none; border-radius: 9px; background: linear-gradient(135deg, #2f6bff, #6a8dff);
  color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(47, 107, 255, 0.3);
}
.brand-text { display: flex; flex-direction: column; line-height: 1.25; white-space: nowrap; }
.brand-text b { font-size: 14px; color: #111827; }
.brand-text span { font-size: 11px; color: #9ca3af; }
.menu-scroll { flex: 1; }
.side-menu { border-right: 0; padding: 4px 8px; }
.side-menu:not(.el-menu--collapse) { width: 100%; }
.side-menu :deep(.el-menu-item), .side-menu :deep(.el-sub-menu__title) { height: 42px; line-height: 42px; border-radius: 8px; margin: 2px 0; font-size: 13.5px; color: #374151; }
.side-menu :deep(.el-menu-item:hover), .side-menu :deep(.el-sub-menu__title:hover) { background: #f3f6fc; }
.side-menu :deep(.el-menu-item.is-active) { background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-weight: 600; }
.side-menu :deep(.el-sub-menu .el-menu-item) { min-width: 0; height: 38px; line-height: 38px; padding-left: 44px !important; font-size: 13px; }
.group-tag { font-style: normal; font-size: 11px; color: #9ca3af; margin-left: 6px; transform: scale(0.92); }
.main-wrap { flex: 1; margin-left: 224px; min-width: 0; display: flex; flex-direction: column; transition: margin-left 0.2s; }
.collapsed .main-wrap { margin-left: 64px; }
.tags-bar { display: flex; gap: 8px; padding: 10px 16px 0; flex-wrap: wrap; }
.tag-pill {
  display: inline-flex; align-items: center; gap: 4px; height: 28px; padding: 0 12px; border-radius: 6px; background: #fff;
  border: 1px solid #e5e9f2; color: #4b5563; font-size: 12.5px; cursor: pointer; user-select: none;
}
.tag-pill:hover { color: var(--el-color-primary); border-color: var(--el-color-primary-light-7); }
.tag-pill.active { background: var(--el-color-primary); border-color: var(--el-color-primary); color: #fff; }
.tag-close { font-size: 11px; border-radius: 50%; padding: 1px; }
.tag-close:hover { background: rgba(255, 255, 255, 0.25); }
.main { flex: 1; padding: 14px 16px 24px; min-width: 0; }

.kefu {
  position: fixed; right: 0; top: 52%; transform: translateY(-50%); background: #fff; border-radius: 12px 0 0 12px;
  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.12); padding: 10px 8px 10px 10px; display: flex; flex-direction: column; align-items: center; gap: 6px;
  cursor: pointer; z-index: 80; font-size: 11px; color: #4b5563; border: 1px solid #eef1f6; border-right: 0;
}
.kefu-icon { width: 34px; height: 34px; border-radius: 50%; background: linear-gradient(135deg, #ffb84d, #ff8a3d); color: #fff; display: flex; align-items: center; justify-content: center; }
.kefu span { writing-mode: vertical-rl; letter-spacing: 2px; }
.popup-content { white-space: pre-wrap; line-height: 1.8; color: #374151; font-size: 14px; }
.popup-foot { display: flex; align-items: center; justify-content: space-between; }
.contact-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px dashed #eef1f6; font-size: 13.5px; }
.contact-row span { color: #6b7280; }
.layout-cfg .cfg-item { display: flex; align-items: center; justify-content: space-between; padding: 12px 0; border-bottom: 1px dashed #eef1f6; }
@media (max-width: 900px) {
  .sider { width: 64px; }
  .main-wrap { margin-left: 64px; }
  .brand-text { display: none; }
}
</style>

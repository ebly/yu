<template>
  <div class="login-page">
    <div class="orb orb1"></div>
    <div class="orb orb2"></div>
    <div class="login-card">
      <div class="brand">
        <div class="logo">鱼</div>
        <div>
          <h1>鱼店助手</h1>
          <p>智能发货管理系统 · 自建版</p>
        </div>
      </div>
      <el-form :model="form" size="large" @keyup.enter="submit">
        <el-form-item>
          <el-input v-model="form.account" placeholder="请输入账号" clearable>
            <template #prefix><el-icon><User /></el-icon></template>
          </el-input>
        </el-form-item>
        <el-form-item>
          <el-input v-model="form.password" type="password" placeholder="请输入密码" show-password>
            <template #prefix><el-icon><Lock /></el-icon></template>
          </el-input>
        </el-form-item>
        <div class="row">
          <el-checkbox v-model="form.remember">记住账号</el-checkbox>
          <span class="muted">默认账号 admin / 123456</span>
        </div>
        <el-button type="primary" class="submit" :loading="loading" @click="submit">登 录</el-button>
      </el-form>
      <div class="foot">© {{ new Date().getFullYear() }} 鱼店助手 · 自建版 · Vue 3 + Node.js</div>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { useAppStore } from "../store.js";

const store = useAppStore();
const router = useRouter();
const route = useRoute();
const loading = ref(false);
const form = reactive({
  account: localStorage.getItem("ekadmin_last_account") || "admin",
  password: "",
  remember: true,
});

async function submit() {
  if (!form.account || !form.password) return ElMessage.warning("请输入账号和密码");
  loading.value = true;
  try {
    await store.login(form.account.trim(), form.password);
    if (form.remember) localStorage.setItem("ekadmin_last_account", form.account.trim());
    ElMessage.success("登录成功");
    await store.fetchProfile().catch(() => {});
    const redirect = route.query.redirect && String(route.query.redirect).startsWith("/") ? String(route.query.redirect) : "/index";
    router.replace(redirect);
  } catch (e) {
    ElMessage.error(e.message || "登录失败");
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh; display: flex; align-items: center; justify-content: center; position: relative; overflow: hidden;
  background: linear-gradient(140deg, #eef4ff 0%, #f6f7fb 45%, #eef1ff 100%);
}
.orb { position: absolute; border-radius: 50%; filter: blur(10px); opacity: 0.55; }
.orb1 { width: 420px; height: 420px; background: radial-gradient(circle at 30% 30%, #9db9ff, transparent 65%); top: -90px; left: -80px; }
.orb2 { width: 520px; height: 520px; background: radial-gradient(circle at 60% 40%, #c7b8ff, transparent 65%); bottom: -160px; right: -120px; }
.login-card {
  position: relative; width: 400px; max-width: calc(100vw - 32px); background: #fff; border-radius: 18px; padding: 34px 32px 22px;
  box-shadow: 0 24px 64px rgba(30, 58, 138, 0.14), 0 2px 6px rgba(30, 58, 138, 0.06);
}
.brand { display: flex; align-items: center; gap: 12px; margin-bottom: 26px; }
.logo {
  width: 46px; height: 46px; border-radius: 12px; background: linear-gradient(135deg, #2f6bff, #7c9bff); color: #fff;
  font-size: 22px; font-weight: 700; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 18px rgba(47, 107, 255, 0.3);
}
.brand h1 { margin: 0; font-size: 21px; color: #111827; letter-spacing: 1px; }
.brand p { margin: 3px 0 0; font-size: 12.5px; color: #6b7280; }
.row { display: flex; align-items: center; justify-content: space-between; margin: -4px 0 16px; font-size: 13px; }
.submit { width: 100%; height: 44px; font-size: 15px; border-radius: 10px; }
.foot { text-align: center; color: #9ca3af; font-size: 12px; margin-top: 22px; }
</style>

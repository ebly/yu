<template>
  <div class="pc-page">
    <div class="two-col">
      <div class="pc-card bind-card">
        <h3 class="pc-title"><i class="bar"></i>通知渠道绑定</h3>
        <div class="bind-status">
          <div class="bind-icon" :class="{ on: bind.bound }"><el-icon :size="26"><Bell /></el-icon></div>
          <div class="grow">
            <div class="bind-title">{{ bind.bound ? "已绑定通知渠道" : "尚未绑定通知渠道" }}</div>
            <div class="muted text-xs">{{ bind.bound ? `${bind.account} · 绑定时间 ${bind.bound_at}` : "绑定后可接收新订单、退款、库存不足等实时提醒" }}</div>
          </div>
          <el-button v-if="bind.bound" plain :loading="loading" @click="doUnbind">解除绑定</el-button>
          <el-button v-else type="primary" :loading="loading" @click="doBind">立即绑定</el-button>
        </div>
        <div class="muted text-xs mt12">演示环境：点击绑定会直接标记为已绑定，不会真正推送消息。</div>
      </div>
      <div class="pc-card">
        <h3 class="pc-title"><i class="bar"></i>通知开关</h3>
        <div class="flex-between">
          <span class="muted">已开启 {{ enabledCount }} / {{ items.length }} 项通知</span>
          <div class="flex">
            <el-button size="small" @click="toggleAll(1)">全部开启</el-button>
            <el-button size="small" @click="toggleAll(0)">全部关闭</el-button>
          </div>
        </div>
      </div>
    </div>

    <div class="pc-card">
      <h3 class="pc-title"><i class="bar"></i>通知项配置</h3>
      <div class="notify-grid">
        <div v-for="it in items" :key="it.k" class="notify-item">
          <div class="grow">
            <div class="notify-name">{{ it.name }}</div>
            <div class="muted text-xs">{{ it.descr }}</div>
          </div>
          <el-switch :model-value="it.enabled === 1" @change="(v) => toggleOne(it, v)" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { api } from "../../api.js";

const bind = reactive({ channel: "wechat", bound: 0, account: "", bound_at: "" });
const items = ref([]);
const loading = ref(false);
const enabledCount = computed(() => items.value.filter((i) => i.enabled === 1).length);

async function load() {
  try {
    const [b, n] = await Promise.all([api.get("/home/NotifyConfig/bind_info"), api.get("/home/NotifyConfig/notify_list")]);
    Object.assign(bind, b.data || {});
    items.value = n.data.list || [];
  } catch (e) { ElMessage.error(e.message); }
}
async function doBind() {
  loading.value = true;
  try { const { msg } = await api.post("/home/NotifyConfig/bind", { channel: "wechat", account: "管理员微信（演示）" }); ElMessage.success(msg || "绑定成功"); load(); }
  catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
async function doUnbind() {
  loading.value = true;
  try { const { msg } = await api.post("/home/NotifyConfig/unbind"); ElMessage.success(msg || "已解除绑定"); load(); }
  catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
async function toggleOne(it, v) {
  try {
    await api.post("/home/NotifyConfig/toggle_notify", { k: it.k, enabled: v ? 1 : 0 });
    it.enabled = v ? 1 : 0;
    ElMessage.success(v ? `已开启「${it.name}」` : `已关闭「${it.name}」`);
  } catch (e) { ElMessage.error(e.message); }
}
async function toggleAll(v) {
  try {
    const { msg } = await api.post("/home/NotifyConfig/toggle_all_notify", { enabled: v });
    ElMessage.success(msg || "操作成功");
    load();
  } catch (e) { ElMessage.error(e.message); }
}
onMounted(load);
</script>

<style scoped>
.two-col { display: grid; grid-template-columns: 1.15fr 1fr; gap: 14px; align-items: stretch; }
.bind-status { display: flex; align-items: center; gap: 14px; background: #f7f9fd; border: 1px solid #eef1f6; border-radius: 12px; padding: 16px; }
.bind-icon { width: 50px; height: 50px; border-radius: 14px; background: #e8ecf5; color: #94a3b8; display: flex; align-items: center; justify-content: center; flex: none; }
.bind-icon.on { background: linear-gradient(135deg, #2f6bff, #7c9bff); color: #fff; box-shadow: 0 8px 18px rgba(47, 107, 255, 0.28); }
.bind-title { font-weight: 600; font-size: 15px; margin-bottom: 4px; }
.notify-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
.notify-item { display: flex; align-items: center; gap: 12px; border: 1px solid #eef1f6; border-radius: 10px; padding: 12px 14px; background: #fcfdff; }
.notify-name { font-weight: 600; font-size: 13.5px; margin-bottom: 2px; }
@media (max-width: 1100px) { .two-col, .notify-grid { grid-template-columns: 1fr; } }
</style>

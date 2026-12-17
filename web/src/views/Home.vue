<template>
  <div class="home pc-page">
    <!-- 横幅 -->
    <div class="banner">
      <div class="banner-left">
        <div class="banner-badge">一站式智能化管理系统</div>
        <h2>鱼店助手自动发货管理系统</h2>
        <p>店铺 · 商品 · 订单 · 卡密 · 自动回复 · 数据统计，一站式管理你的虚拟商品生意</p>
        <div class="banner-welcome">欢迎使用 {{ store.site.title || "鱼店助手" }}</div>
      </div>
      <div class="banner-art">
        <div class="ring r1"></div><div class="ring r2"></div><div class="ring r3"></div>
        <div class="cube"><el-icon :size="46"><Box /></el-icon></div>
      </div>
    </div>

    <!-- 数据概览 -->
    <div class="stat-row">
      <div v-for="s in statCards" :key="s.label" class="stat-mini pc-card" @click="router.push(s.to)">
        <div class="sm-icon" :style="{ background: s.bg, color: s.color }"><el-icon :size="20"><component :is="s.icon" /></el-icon></div>
        <div>
          <div class="sm-num">{{ s.value }}</div>
          <div class="sm-label">{{ s.label }}</div>
        </div>
      </div>
    </div>

    <!-- 快捷入口 -->
    <div class="pc-card">
      <div class="card-head">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>快捷入口</h3>
        <span class="muted">点击卡片快速进入对应功能</span>
      </div>
      <div class="quick-grid">
        <div v-for="q in quicks" :key="q.title" class="quick-item" @click="router.push(q.to)">
          <div class="q-icon" :style="{ background: q.bg, color: q.color }"><el-icon :size="22"><component :is="q.icon" /></el-icon></div>
          <div class="q-title">{{ q.title }}</div>
          <div class="q-desc">{{ q.desc }}</div>
        </div>
      </div>
    </div>

    <!-- 通知公告 -->
    <div class="pc-card">
      <div class="card-head">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>系统通知公告</h3>
        <el-button text type="primary" @click="allVisible = true">查看全部 <el-icon><ArrowRight /></el-icon></el-button>
      </div>
      <div v-if="!notices.length" class="empty muted">暂无公告</div>
      <div v-for="n in notices.slice(0, 5)" :key="n.id" class="notice-item" @click="openNotice(n)">
        <div class="notice-head">
          <span class="notice-title">{{ n.title }}</span>
          <span v-if="n.isTop" class="tag tag-top">置顶</span>
          <span class="tag" :class="'lv-' + n.level">{{ levelText(n.level) }}</span>
          <span v-if="!n.is_read" class="dot-unread"></span>
          <span class="grow"></span>
          <span class="muted text-xs">{{ n.create_time?.slice(0, 16) }}</span>
        </div>
        <p class="notice-body ellipsis-2">{{ n.content }}</p>
      </div>
    </div>

    <el-dialog v-model="detailVisible" :title="current.title" width="560px" align-center>
      <div class="notice-detail">{{ current.content }}</div>
      <template #footer><el-button type="primary" @click="detailVisible = false">我知道了</el-button></template>
    </el-dialog>

    <el-dialog v-model="allVisible" title="全部公告" width="640px" align-center>
      <div v-for="n in notices" :key="n.id" class="all-item" @click="openNotice(n); allVisible = false">
        <div class="flex-between">
          <b>{{ n.title }}</b>
          <span class="muted text-xs">{{ n.create_time?.slice(0, 16) }}</span>
        </div>
        <p class="muted ellipsis" style="margin: 4px 0 0">{{ n.content }}</p>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { api } from "../api.js";
import { useAppStore } from "../store.js";

const router = useRouter();
const store = useAppStore();
const notices = ref([]);
const summary = ref({});
const detailVisible = ref(false);
const allVisible = ref(false);
const current = reactive({ title: "", content: "" });

const quicks = [
  { title: "店铺管理", desc: "绑定与管理闲鱼店铺", to: "/home/yushop", icon: "Shop", color: "#2f6bff", bg: "#eaf0ff" },
  { title: "我的商品", desc: "商品上下架与发货配置", to: "/product/product_list", icon: "Goods", color: "#16a34a", bg: "#e8f8ee" },
  { title: "订单管理", desc: "查看订单与手动发货", to: "/order/list", icon: "Tickets", color: "#f59e0b", bg: "#fff5e6" },
  { title: "卡卷管理", desc: "卡密库存与卡种管理", to: "/card/card_cdk", icon: "Ticket", color: "#8b5cf6", bg: "#f1ebff" },
  { title: "鱼店配置", desc: "自动发货 / 自动回复开关", to: "/configuration/yudian_config/2/113", icon: "Setting", color: "#0ea5e9", bg: "#e6f6fe" },
  { title: "运行日志", desc: "系统任务运行记录", to: "/configuration/operationlog", icon: "Document", color: "#64748b", bg: "#eef2f7" },
  { title: "模板管理", desc: "发货 / 通知消息模板", to: "/configuration/messagemt", icon: "Files", color: "#ec4899", bg: "#fdebf4" },
  { title: "统计查询", desc: "订单与商品数据统计", to: "/statistic/order", icon: "DataLine", color: "#14b8a6", bg: "#e4f8f5" },
  { title: "商品采集", desc: "采集店铺商品一键发布", to: "/product/productcollect", icon: "Download", color: "#f97316", bg: "#fff0e5" },
  { title: "智能回复", desc: "关键词自动回复配置", to: "/configuration/storereply", icon: "ChatLineSquare", color: "#a855f7", bg: "#f3ecff" },
  { title: "通知管理", desc: "绑定通知渠道与开关", to: "/configuration/notify", icon: "Bell", color: "#ef4444", bg: "#fdecec" },
];

const statCards = computed(() => [
  { label: "今日订单", value: summary.value.orders_today ?? "-", to: "/order/list", icon: "Tickets", color: "#2f6bff", bg: "#eaf0ff" },
  { label: "待发货订单", value: summary.value.pending_ship ?? "-", to: "/order/list", icon: "Van", color: "#f59e0b", bg: "#fff5e6" },
  { label: "在售商品", value: summary.value.on_sale ?? "-", to: "/product/product_list", icon: "Goods", color: "#16a34a", bg: "#e8f8ee" },
  { label: "可用卡密", value: summary.value.cards_unused ?? "-", to: "/card/card_cdk", icon: "Ticket", color: "#8b5cf6", bg: "#f1ebff" },
  { label: "管理店铺", value: summary.value.shops ?? "-", to: "/home/yushop", icon: "Shop", color: "#0ea5e9", bg: "#e6f6fe" },
  { label: "启用回复规则", value: summary.value.replies ?? "-", to: "/configuration/storereply", icon: "ChatLineSquare", color: "#ec4899", bg: "#fdebf4" },
]);

function levelText(lv) {
  return { update: "更新", danger: "重要", info: "普通", success: "成功" }[lv] || "普通";
}
async function openNotice(n) {
  current.title = n.title;
  current.content = n.content;
  detailVisible.value = true;
  if (!n.is_read) {
    n.is_read = 1;
    try { await api.post(`/home/notification/read/${n.id}`); } catch (e) { /* ignore */ }
  }
}

onMounted(async () => {
  try {
    const [{ data }, s] = await Promise.all([api.get("/home/notification"), api.get("/home/summary")]);
    notices.value = data || [];
    summary.value = s.data || {};
  } catch (e) { /* ignore */ }
});
</script>

<style scoped>
.banner {
  position: relative; overflow: hidden; border-radius: 14px; padding: 34px 36px; color: #fff; min-height: 200px;
  background: linear-gradient(115deg, #1b2a5e 0%, #243b8f 45%, #3457c9 100%);
  display: flex; align-items: center; justify-content: space-between; box-shadow: 0 10px 30px rgba(27, 42, 94, 0.25);
}
.banner::after { content: ""; position: absolute; inset: 0; background: radial-gradient(600px 200px at 85% 20%, rgba(124, 155, 255, 0.35), transparent 70%); pointer-events: none; }
.banner-badge { display: inline-block; font-size: 12px; padding: 3px 10px; border-radius: 20px; background: rgba(255, 255, 255, 0.14); margin-bottom: 12px; }
.banner h2 { margin: 0 0 10px; font-size: 30px; letter-spacing: 1px; font-weight: 700; }
.banner p { margin: 0 0 18px; opacity: 0.82; font-size: 13.5px; max-width: 560px; line-height: 1.7; }
.banner-welcome { font-size: 13px; opacity: 0.9; }
.banner-art { position: relative; width: 190px; height: 140px; flex: none; }
.ring { position: absolute; border-radius: 50%; border: 1.5px solid rgba(255, 255, 255, 0.25); }
.r1 { width: 130px; height: 130px; right: 20px; top: 5px; }
.r2 { width: 90px; height: 90px; right: 40px; top: 25px; border-color: rgba(255, 255, 255, 0.4); }
.r3 { width: 56px; height: 56px; right: 57px; top: 42px; background: rgba(255, 255, 255, 0.12); }
.cube { position: absolute; right: 57px; top: 42px; width: 56px; height: 56px; display: flex; align-items: center; justify-content: center; color: #dbe6ff; }

.stat-row { display: grid; grid-template-columns: repeat(6, 1fr); gap: 12px; }
.stat-mini { display: flex; align-items: center; gap: 12px; padding: 14px 16px; cursor: pointer; transition: transform 0.15s, box-shadow 0.15s; }
.stat-mini:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08); }
.sm-icon { width: 42px; height: 42px; border-radius: 11px; display: flex; align-items: center; justify-content: center; flex: none; }
.sm-num { font-size: 20px; font-weight: 700; color: #111827; line-height: 1.2; }
.sm-label { font-size: 12px; color: #6b7280; margin-top: 2px; }

.quick-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; }
.quick-item {
  border: 1px solid #eef1f6; border-radius: 12px; padding: 16px 14px; cursor: pointer; transition: all 0.15s; background: #fcfdff;
}
.quick-item:hover { border-color: var(--el-color-primary-light-7); box-shadow: 0 8px 20px rgba(47, 107, 255, 0.1); transform: translateY(-2px); background: #fff; }
.q-icon { width: 42px; height: 42px; border-radius: 11px; display: flex; align-items: center; justify-content: center; margin-bottom: 10px; }
.q-title { font-weight: 600; font-size: 14px; color: #1f2937; }
.q-desc { font-size: 12px; color: #9ca3af; margin-top: 4px; }

.notice-item { padding: 12px 0; border-bottom: 1px solid #f1f4f9; cursor: pointer; }
.notice-item:last-child { border-bottom: 0; }
.notice-head { display: flex; align-items: center; gap: 8px; }
.notice-title { font-weight: 600; color: #1f2937; }
.notice-body { margin: 6px 0 0; color: #6b7280; font-size: 13px; line-height: 1.6; white-space: pre-line; }
.tag { font-size: 11px; padding: 1px 7px; border-radius: 5px; background: #f1f4f9; color: #6b7280; }
.tag-top { background: #fff1f0; color: #ef4444; }
.tag.lv-update { background: #eaf0ff; color: #2f6bff; }
.tag.lv-danger { background: #fdecec; color: #dc2626; }
.tag.lv-info { background: #f1f4f9; color: #6b7280; }
.dot-unread { width: 6px; height: 6px; background: #ef4444; border-radius: 50%; display: inline-block; }
.notice-detail { white-space: pre-wrap; line-height: 1.9; color: #374151; }
.all-item { padding: 10px 12px; border-radius: 8px; cursor: pointer; }
.all-item:hover { background: #f5f8ff; }
@media (max-width: 1200px) { .stat-row { grid-template-columns: repeat(3, 1fr); } }
@media (max-width: 700px) { .stat-row { grid-template-columns: repeat(2, 1fr); } .banner-art { display: none; } }
</style>

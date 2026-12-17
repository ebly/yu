<template>
  <div class="pc-page">
    <div class="benefit-head">
      <h2>权益管理 · 管理员版</h2>
    </div>

    <div class="pc-card step-card">
      <div v-for="(s, i) in steps" :key="s.key" class="step" :class="{ active: step === s.key }" @click="step = s.key">
        <span class="step-no">{{ i + 1 }}</span>
        <span class="step-name">{{ s.label }}</span>
      </div>
    </div>

    <!-- 我的权益 -->
    <template v-if="step === 'mine'">
      <div class="pc-card">
        <h3 class="pc-title"><i class="bar"></i>我的当前权益</h3>
        <el-alert v-if="isAdmin" type="success" :closable="false" show-icon title="当前为管理员账号，已解锁全部功能，所有页面与配置项均可直接使用" class="mb12" />
        <div class="mine-grid">
          <div class="mine-box"><span>权益版本</span><b>{{ info.grade_text || "管理员版" }}</b></div>
          <div class="mine-box"><span>权益时间</span><b>{{ info.benefits_time || "永久有效" }}</b></div>
          <div class="mine-box"><span>店铺数量</span><b>{{ info.shop_count ?? 0 }}</b></div>
        </div>
        <div class="mine-foot">
          <template v-if="isAdmin">
            <el-tag type="success" effect="light" round>已解锁全部功能</el-tag>
            <span class="muted">管理员账号 · 无需升级</span>
          </template>
          <template v-else>
            <el-button type="primary" plain @click="step = 'upgrade'">立即升级</el-button>
            <span class="muted">升级获得更多高级功能</span>
          </template>
        </div>
      </div>

      <div class="pc-card">
        <h3 class="pc-title"><i class="bar"></i>功能权益对比</h3>
        <el-table :data="list" row-key="function" stripe>
          <el-table-column label="功能" prop="function" min-width="180" />
          <el-table-column label="免费版" width="120" align="center">
            <template #default="{ row }"><el-icon v-if="row.free === '1'" color="#16a34a" :size="18"><CircleCheckFilled /></el-icon><el-icon v-else color="#c0c6d0" :size="18"><CircleCloseFilled /></el-icon></template>
          </el-table-column>
          <el-table-column label="赞助版" width="120" align="center">
            <template #default="{ row }"><el-icon v-if="row.paid === '1'" color="#16a34a" :size="18"><CircleCheckFilled /></el-icon><el-icon v-else color="#c0c6d0" :size="18"><CircleCloseFilled /></el-icon></template>
          </el-table-column>
        </el-table>
      </div>
    </template>

    <!-- 升级权益 -->
    <div v-else-if="step === 'upgrade'" class="pc-card">
      <h3 class="pc-title"><i class="bar"></i>选择升级套餐</h3>
      <el-alert v-if="isAdmin" type="success" :closable="false" show-icon title="当前为管理员账号，已解锁全部功能，无需购买任何套餐" class="mb12" />
      <div class="plan-grid">
        <div v-for="p in plans" :key="p.name" class="plan" :class="{ hot: p.hot }">
          <div v-if="p.hot" class="plan-hot">推荐</div>
          <div class="plan-name">{{ p.name }}</div>
          <div class="plan-price"><small>¥</small>{{ p.price }}<span>/ {{ p.unit }}</span></div>
          <ul><li v-for="f in p.feats" :key="f">{{ f }}</li></ul>
          <el-button type="primary" :plain="!p.hot" style="width: 100%" :disabled="isAdmin" @click="upgrade(p)">{{ isAdmin ? "已解锁全部功能" : "立即升级" }}</el-button>
        </div>
      </div>
      <el-alert class="mt16" type="info" :closable="false" show-icon title="演示环境未接入真实支付，点击升级仅展示下单流程说明，不会产生扣费。" />
    </div>

    <!-- 权益介绍 -->
    <div v-else class="pc-card">
      <h3 class="pc-title"><i class="bar"></i>赞助版说明</h3>
      <div class="intro-list">
        <div v-for="(t, i) in intro" :key="i" class="intro-item">
          <div class="intro-no">{{ i + 1 }}</div>
          <div><b>{{ t.title }}</b><p class="muted">{{ t.desc }}</p></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";

const isAdmin = computed(() => Number(info.is_admin || 0) === 1);
const steps = [{ key: "mine", label: "我的权益" }, { key: "upgrade", label: "升级权益" }, { key: "intro", label: "权益介绍" }];
const step = ref("mine");
const list = ref([]);
const info = reactive({});
const plans = [
  { name: "月卡", price: 29.9, unit: "月", hot: false, feats: ["解锁全部赞助版功能", "单店铺授权", "有效期 30 天"] },
  { name: "季卡", price: 79, unit: "季", hot: true, feats: ["解锁全部赞助版功能", "支持多店铺管理", "有效期 90 天", "优先客服支持"] },
  { name: "年卡", price: 268, unit: "年", hot: false, feats: ["解锁全部赞助版功能", "支持多店铺管理", "有效期 365 天", "新功能优先体验"] },
];
const intro = [
  { title: "自动回复与 AI 智能回复", desc: "关键词自动回复、首次回复、AI 兜底回复，帮助店铺 7×24 小时及时响应买家。" },
  { title: "自动评价与自动上架", desc: "交易完成后自动好评，商品售罄或下架后自动重新上架，减少人工维护。" },
  { title: "多店铺管理", desc: "一个后台管理多个店铺，统一查看订单、商品与统计数据。" },
  { title: "商品采集与定时发布", desc: "采集来源店铺商品一键发布，支持定时上架。" },
  { title: "消息通知", desc: "新订单、退款、库存不足、商品下架等消息实时提醒。" },
];

async function load() {
  try {
    const { data } = await api.get("/home/vipbenefitsapi/0");
    list.value = data.list || [];
    Object.assign(info, data.info || {});
  } catch (e) { ElMessage.error(e.message); }
}
async function upgrade(p) {
  if (isAdmin.value) return ElMessage.success("当前为管理员账号，已解锁全部功能，无需升级");
  try {
    await ElMessageBox.alert(`您选择了「赞助版${p.name}」，价格 ¥${p.price}。演示环境未接入真实支付，如需上线请在服务端接入支付渠道后开放购买。`, "升级提示", { confirmButtonText: "我知道了" });
  } catch (e) { /* ignore */ }
}
onMounted(load);
</script>

<style scoped>
.benefit-head { border-radius: 14px; padding: 26px 20px; text-align: center; color: #fff; background: linear-gradient(120deg, #5b6ee8 0%, #7a5cf0 55%, #9b5de5 100%); box-shadow: 0 10px 26px rgba(122, 92, 240, 0.28); }
.benefit-head h2 { margin: 0; font-size: 24px; letter-spacing: 2px; }
.step-card { display: flex; padding: 0; overflow: hidden; }
.step { flex: 1; display: flex; align-items: center; justify-content: center; gap: 10px; padding: 18px 10px; cursor: pointer; color: #6b7280; position: relative; background: #f7f9fd; transition: all 0.15s; }
.step + .step { border-left: 1px solid #eef1f6; }
.step.active { background: #fff; color: #1f2937; font-weight: 600; }
.step.active::after { content: ""; position: absolute; left: 25%; right: 25%; bottom: 0; height: 3px; border-radius: 3px 3px 0 0; background: var(--el-color-primary); }
.step-no { width: 26px; height: 26px; border-radius: 50%; background: #cfe9f5; color: #0ea5e9; display: inline-flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 700; }
.step.active .step-no { background: var(--el-color-primary); color: #fff; }
.mine-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.mine-box { background: #f7f9fd; border-radius: 10px; padding: 22px 12px; text-align: center; display: flex; flex-direction: column; gap: 8px; }
.mine-box span { color: #6b7280; font-size: 13px; }
.mine-box b { color: var(--el-color-primary); font-size: 22px; line-height: 1.4; }
.mine-foot { display: flex; align-items: center; justify-content: center; gap: 12px; padding-top: 20px; border-top: 1px dashed #eef1f6; margin-top: 20px; }
.plan-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; }
.plan { position: relative; border: 1px solid #e8ecf3; border-radius: 12px; padding: 22px 20px; background: #fcfdff; }
.plan.hot { border-color: var(--el-color-primary); box-shadow: 0 10px 24px rgba(47, 107, 255, 0.12); background: #fff; }
.plan-hot { position: absolute; top: 12px; right: 12px; font-size: 11px; background: #ff4d4f; color: #fff; padding: 1px 8px; border-radius: 10px; }
.plan-name { font-size: 16px; font-weight: 700; }
.plan-price { font-size: 32px; font-weight: 700; color: #1f2937; margin: 10px 0 14px; }
.plan-price small { font-size: 16px; margin-right: 2px; }
.plan-price span { font-size: 13px; color: #9ca3af; font-weight: 400; }
.plan ul { margin: 0 0 18px; padding-left: 18px; color: #4b5563; line-height: 2; font-size: 13px; }
.intro-item { display: flex; gap: 12px; padding: 12px 0; border-bottom: 1px dashed #eef1f6; }
.intro-item:last-child { border-bottom: 0; }
.intro-no { width: 24px; height: 24px; flex: none; border-radius: 50%; background: var(--el-color-primary-light-9); color: var(--el-color-primary); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 12px; }
.intro-item p { margin: 4px 0 0; line-height: 1.7; }
@media (max-width: 900px) { .plan-grid, .mine-grid { grid-template-columns: 1fr; } }
</style>

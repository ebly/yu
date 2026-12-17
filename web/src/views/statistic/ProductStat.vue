<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <span class="muted">统计时间</span>
        <el-date-picker v-model="range" type="daterange" value-format="YYYY/MM/DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" :clearable="false" style="width: 280px" />
        <el-select v-model="account" style="width: 200px" @change="loadAll">
          <el-option v-for="s in accounts" :key="s.value" :label="s.label" :value="s.value" />
        </el-select>
        <el-button type="primary" @click="loadAll"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="setQuick(7)">近 7 天</el-button>
        <el-button @click="setQuick(30)">近 30 天</el-button>
      </div>
    </div>

    <div class="kpi-grid" v-if="basic">
      <div v-for="k in kpis" :key="k.key" class="pc-card kpi">
        <div class="kpi-label">{{ k.label }}</div>
        <div class="kpi-num" :style="{ color: k.color }">{{ formatNum(basic[k.key]?.num) }}</div>
        <div class="kpi-sub">较上周期 <b :class="Number(basic[k.key]?.percent) >= 0 ? 'up' : 'down'">{{ Number(basic[k.key]?.percent) >= 0 ? "↑" : "↓" }} {{ Math.abs(Number(basic[k.key]?.percent || 0)) }}%</b></div>
      </div>
    </div>

    <div class="pc-card">
      <h3 class="pc-title"><i class="bar"></i>商品支付趋势</h3>
      <VChart v-if="trendOption" :option="trendOption" :height="340" />
    </div>

    <div class="pc-card">
      <div class="flex-between mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>商品销售排行</h3>
        <el-radio-group v-model="sortField" size="small" @change="loadRanking">
          <el-radio-button value="total_num">按销量</el-radio-button>
          <el-radio-button value="pay_price">按销售额</el-radio-button>
          <el-radio-button value="order_num">按订单数</el-radio-button>
        </el-radio-group>
      </div>
      <el-table v-loading="rankLoading" :data="ranking" row-key="goods_id">
        <el-table-column label="排名" width="70" align="center">
          <template #default="{ $index }"><span class="rank" :class="{ top3: $index < 3 }">{{ $index + 1 }}</span></template>
        </el-table-column>
        <el-table-column label="商品信息" min-width="320">
          <template #default="{ row }">
            <div class="flex">
              <Thumb :src="row.image" size="sm" />
              <div>
                <div class="ellipsis-2" style="font-weight: 500; line-height: 1.45">{{ row.store_name }}</div>
                <div class="muted text-xs mt8">{{ row.goods_id }} · {{ row.nick_id }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="订单数" prop="order_num" width="90" align="center" />
        <el-table-column label="付款订单" prop="pay_num" width="96" align="center" />
        <el-table-column label="销量" prop="total_num" width="80" align="center" />
        <el-table-column label="销售额" width="110" align="right">
          <template #default="{ row }"><span class="price">{{ Number(row.pay_price).toFixed(2) }}</span></template>
        </el-table-column>
        <el-table-column label="退款单" prop="refund_num" width="90" align="center" />
        <el-table-column label="浏览 / 想要" width="120" align="center">
          <template #default="{ row }"><span class="muted text-xs">{{ row.browse }} / {{ row.cart }}</span></template>
        </el-table-column>
      </el-table>
      <div v-if="!ranking.length && !rankLoading" class="muted" style="text-align: center; padding: 24px 0">所选时间范围内暂无商品销售数据</div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import { api } from "../../api.js";
import VChart from "../../components/VChart.vue";
import Thumb from "../../components/Thumb.vue";

const pad = (n) => String(n).padStart(2, "0");
const dstr = (d) => `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
const end = new Date();
const start = new Date(Date.now() - 6 * 86400000);
const range = ref([dstr(start), dstr(end)]);
const account = ref("all");
const accounts = ref([{ value: "all", label: "全部" }]);
const basic = ref(null);
const trend = ref(null);
const ranking = ref([]);
const rankLoading = ref(false);
const sortField = ref("total_num");
const colors = ["#64a1f4", "#3edeb5", "#ffc653", "#fc7d6a"];

const kpis = [
  { key: "payPrice", label: "支付金额（元）", color: "#2f6bff" },
  { key: "pay", label: "支付订单数", color: "#16a34a" },
  { key: "totalOrders", label: "订单总数", color: "#f59e0b" },
  { key: "payOrders", label: "成交订单数", color: "#8b5cf6" },
  { key: "avgPrice", label: "客单价（元）", color: "#0ea5e9" },
  { key: "refundPrice", label: "退款金额（元）", color: "#ef4444" },
  { key: "refundOrders", label: "退款订单数", color: "#64748b" },
  { key: "goodsCount", label: "动销商品数", color: "#14b8a6" },
];

function formatNum(v) { const n = Number(v || 0); return Number.isInteger(n) ? n : n.toFixed(2); }
function dataParam() { return `${range.value[0]}-${range.value[1]}`; }
function setQuick(days) {
  const e = new Date();
  const s = new Date(Date.now() - (days - 1) * 86400000);
  range.value = [dstr(s), dstr(e)];
  loadAll();
}

const trendOption = computed(() => {
  if (!trend.value) return null;
  const s = trend.value.series || [];
  return {
    tooltip: { trigger: "axis" },
    legend: { data: s.map((x) => x.name), top: 0, icon: "roundRect", itemWidth: 14, itemHeight: 8 },
    grid: { left: 50, right: 50, top: 40, bottom: 30 },
    xAxis: { type: "category", data: trend.value.xAxis || [], axisLine: { lineStyle: { color: "#dfe5ef" } }, axisLabel: { color: "#6b7280" } },
    yAxis: [
      { type: "value", name: "金额", splitLine: { lineStyle: { color: "#f0f3f8" } }, axisLabel: { color: "#6b7280" } },
      { type: "value", name: "数量", splitLine: { show: false }, axisLabel: { color: "#6b7280" } },
    ],
    series: s.map((x, i) => ({
      name: x.name, type: x.type, smooth: true, yAxisIndex: x.yAxisIndex || 0,
      data: (x.data || []).map((v) => (typeof v === "string" && !isNaN(Number(v)) && x.type === "line" ? Number(v) : v)),
      barMaxWidth: 16, symbolSize: 5, itemStyle: { color: colors[i % colors.length] }, lineStyle: { width: 2.2 },
    })),
  };
});

async function loadAll() {
  const p = { data: dataParam(), account: account.value, xianyu: "true" };
  try {
    const [b, t] = await Promise.all([api.get("/statistic/product/get_basic", p), api.get("/statistic/product/get_trend", p)]);
    basic.value = b.data;
    trend.value = t.data;
  } catch (e) { ElMessage.error(e.message); }
  loadRanking();
}
async function loadRanking() {
  rankLoading.value = true;
  try {
    const { data } = await api.get("/statistic/product/get_product_ranking", {
      page: 1, limit: 100, data: dataParam(), account: account.value, xianyu: "true",
      sortType: sortField.value, sortField: sortField.value, sortOrder: "desc",
    });
    ranking.value = data.list || [];
  } catch (e) { ElMessage.error(e.message); } finally { rankLoading.value = false; }
}

onMounted(async () => {
  try {
    const { data } = await api.get("/statistic/product/get_shop_accounts");
    accounts.value = data || accounts.value;
  } catch (e) { /* ignore */ }
  loadAll();
});
</script>

<style scoped>
.kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.kpi { padding: 16px 18px; }
.kpi-label { color: #6b7280; font-size: 13px; }
.kpi-num { font-size: 26px; font-weight: 700; margin: 8px 0 10px; }
.kpi-sub { font-size: 12px; color: #9ca3af; border-top: 1px dashed #eef1f6; padding-top: 8px; }
.kpi-sub .up { color: #dc2626; } .kpi-sub .down { color: #16a34a; }
.rank { display: inline-flex; width: 24px; height: 24px; border-radius: 7px; align-items: center; justify-content: center; background: #f1f4f9; color: #6b7280; font-weight: 600; font-size: 12.5px; }
.rank.top3 { background: linear-gradient(135deg, #ffb84d, #ff8a3d); color: #fff; }
@media (max-width: 1100px) { .kpi-grid { grid-template-columns: repeat(2, 1fr); } }
</style>

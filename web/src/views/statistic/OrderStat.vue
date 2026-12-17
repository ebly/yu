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
        <el-button @click="setQuick('today')">今日</el-button>
        <el-button @click="setQuick('week')">近 7 天</el-button>
        <el-button @click="setQuick('month')">近 30 天</el-button>
      </div>
    </div>

    <div class="stat-banner">
      <div>
        <h3>经营数据统计</h3>
        <p>实时汇总所选时间范围内的订单量、销售额、退款与购买用户数据</p>
      </div>
      <el-button round @click="helpVisible = true">查看统计说明</el-button>
    </div>

    <div class="stat-grid" v-if="basic">
      <div class="pc-card s-card">
        <div class="sc-top"><span>订单总数</span><em>单</em></div>
        <div class="sc-num">{{ detailed?.order?.today ?? basic.order_volume }}</div>
        <div class="sc-row"><span>较昨日 <b :class="ratioClass(detailed?.order?.today_ratio)">{{ fmtRatio(detailed?.order?.today_ratio) }}</b></span><span>{{ detailed?.order?.total_name || "成交订单总量" }}：<b>{{ detailed?.order?.total || basic.order_volume }}</b></span></div>
      </div>
      <div class="pc-card s-card">
        <div class="sc-top"><span>销售金额</span><em>元</em></div>
        <div class="sc-num">{{ Number(detailed?.user?.today ?? basic.order_sales).toFixed(2) }}</div>
        <div class="sc-row"><span>较昨日 <b :class="ratioClass(detailed?.user?.today_ratio)">{{ fmtRatio(detailed?.user?.today_ratio) }}</b></span><span>{{ detailed?.user?.total_name || "销售总额" }}：<b>{{ detailed?.user?.total || basic.order_sales }}</b></span></div>
      </div>
      <div class="pc-card s-card">
        <div class="sc-top"><span>待发货 / 退款中</span><em>单</em></div>
        <div class="sc-num">{{ basic.pending_delivery }} <small>/ {{ basic.refunding }}</small></div>
        <div class="sc-row"><span>待发货订单 <b class="text-warning">{{ basic.pending_delivery }}</b></span><span>退款中订单 <b class="text-danger">{{ basic.refunding }}</b></span></div>
      </div>
      <div class="pc-card s-card">
        <div class="sc-top"><span>购买用户</span><em>人</em></div>
        <div class="sc-num">{{ detailed?.visits?.today ?? 0 }}</div>
        <div class="sc-row"><span>较昨日 <b :class="ratioClass(detailed?.visits?.today_ratio)">{{ fmtRatio(detailed?.visits?.today_ratio) }}</b></span><span>{{ detailed?.visits?.total_name || "总用户数" }}：<b>{{ detailed?.visits?.total ?? 0 }}</b></span></div>
      </div>
    </div>

    <div class="pc-card">
      <div class="flex-between mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>订单趋势</h3>
        <el-radio-group v-model="trendMode" size="small">
          <el-radio-button value="line">折线图</el-radio-button>
          <el-radio-button value="bar">柱状图</el-radio-button>
        </el-radio-group>
      </div>
      <VChart v-if="trendOption" :option="trendOption" :height="340" />
    </div>

    <div class="two-col">
      <div class="pc-card">
        <h3 class="pc-title"><i class="bar"></i>店铺 / 渠道订单占比</h3>
        <VChart v-if="channelOption" :option="channelOption" :height="280" />
        <div class="legend-list">
          <div v-for="(c, i) in channelList" :key="c.name" class="ll-row">
            <span class="ll-dot" :style="{ background: colors[i % colors.length] }"></span>
            <span class="grow">{{ c.name }}</span>
            <b>{{ c.value }}</b>
            <span class="muted">{{ c.percent }}%</span>
          </div>
          <div v-if="!channelList.length" class="muted" style="text-align: center; padding: 8px 0">暂无数据</div>
        </div>
      </div>
      <div class="pc-card">
        <h3 class="pc-title"><i class="bar"></i>订单状态分布</h3>
        <VChart v-if="typeOption" :option="typeOption" :height="280" />
        <div class="type-tags">
          <span v-for="(t, i) in typeList.filter((x) => x.value > 0)" :key="t.name" class="type-tag">
            <i :style="{ background: typeColors[i] }"></i>{{ t.name }} <b>{{ t.value }}</b>
          </span>
          <span v-if="!typeList.some((x) => x.value > 0)" class="muted">暂无数据</span>
        </div>
      </div>
    </div>

    <el-dialog v-model="helpVisible" title="统计说明" width="520px" align-center>
      <ul class="help-list">
        <li>统计时间按订单的创建时间归属日期。</li>
        <li>“今日”数据取所选结束日期当天，并与前一天对比计算涨跌幅。</li>
        <li>销售金额按订单实付金额汇总；退款金额按退款成功订单的退款金额汇总。</li>
        <li>订单状态分布按订单实付金额统计；店铺占比按订单笔数统计。</li>
        <li>单日查询时趋势图按小时（00–23 时）展示；多日查询时按天展示。</li>
      </ul>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { api } from "../../api.js";
import VChart from "../../components/VChart.vue";

const pad = (n) => String(n).padStart(2, "0");
const dstr = (d) => `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
const today = new Date();
const range = ref([dstr(today), dstr(today)]);
const account = ref("");
const accounts = ref([{ value: "", label: "全部" }]);
const basic = ref(null);
const detailed = ref(null);
const trend = ref(null);
const channel = ref({ bing_data: [], list: [] });
const typeData = ref({ bing_data: [], list: [] });
const trendMode = ref("line");
const helpVisible = ref(false);
const colors = ["#64a1f4", "#3edeb5", "#ffc653", "#fc7d6a", "#a0d911", "#722ed1"];
const typeColors = ["#64a1f4", "#3edeb5", "#70869f", "#ffc653", "#fc7d6a", "#a0d911", "#fa541c", "#722ed1", "#eb2f96", "#2f54eb"];
const channelList = computed(() => channel.value.list || []);
const typeList = computed(() => typeData.value.list || []);

function ratioClass(v) { return (v || 0) >= 0 ? "text-danger" : "text-success"; }
function fmtRatio(v) { const n = Number(v || 0); return `${n >= 0 ? "+" : ""}${n}%`; }
function timeParam() { return `${range.value[0]}-${range.value[1]}`; }
function setQuick(k) {
  const end = new Date();
  const start = new Date();
  if (k === "week") start.setDate(start.getDate() - 6);
  if (k === "month") start.setDate(start.getDate() - 29);
  range.value = [dstr(start), dstr(end)];
  loadAll();
}

const trendOption = computed(() => {
  if (!trend.value) return null;
  const s = trend.value.series || [];
  return {
    tooltip: { trigger: "axis" },
    legend: { data: s.map((x) => x.name), top: 0, icon: "roundRect", itemWidth: 14, itemHeight: 8 },
    grid: { left: 44, right: 24, top: 40, bottom: 30 },
    xAxis: { type: "category", boundaryGap: trendMode.value === "bar", data: trend.value.xAxis || [], axisLine: { lineStyle: { color: "#dfe5ef" } }, axisLabel: { color: "#6b7280" } },
    yAxis: { type: "value", splitLine: { lineStyle: { color: "#f0f3f8" } }, axisLabel: { color: "#6b7280" } },
    series: s.map((x, i) => ({
      name: x.name, type: trendMode.value, smooth: true, data: x.data,
      barMaxWidth: 14, symbolSize: 5, lineStyle: { width: 2.2 },
      itemStyle: { color: colors[i % colors.length] },
      areaStyle: trendMode.value === "line" && i === 0 ? { color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: "rgba(100,161,244,0.22)" }, { offset: 1, color: "rgba(100,161,244,0.02)" }] } } : undefined,
    })),
  };
});

function pieOption(data) {
  return {
    tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
    series: [{
      type: "pie", radius: ["46%", "72%"], center: ["50%", "52%"], avoidLabelOverlap: true,
      itemStyle: { borderColor: "#fff", borderWidth: 2, borderRadius: 4 },
      label: { formatter: "{b}\n{d}%", color: "#4b5563", fontSize: 12 },
      data: (data || []).filter((d) => d.value > 0),
    }],
  };
}
const channelOption = computed(() => pieOption(channel.value.bing_data));
const typeOption = computed(() => pieOption(typeData.value.bing_data));

async function loadAll() {
  const time = timeParam();
  try {
    const [b, t, c, ty, d] = await Promise.all([
      api.get("/statistic/order/get_basic", { time, account: account.value }),
      api.get("/statistic/order/get_trend", { time, account: account.value }),
      api.get("/statistic/order/get_channel", { time, account: account.value }),
      api.get("/statistic/order/get_type", { time, account: account.value }),
      api.get("/statistic/order/get_detailed_stats", { time, account: account.value }),
    ]);
    basic.value = b.data;
    trend.value = t.data;
    channel.value = c.data;
    typeData.value = ty.data;
    detailed.value = d.data;
  } catch (e) { ElMessage.error(e.message); }
}

watch(trendMode, () => {});
onMounted(async () => {
  try {
    const { data } = await api.get("/statistic/product/get_shop_accounts");
    accounts.value = data || accounts.value;
  } catch (e) { /* ignore */ }
  loadAll();
});
</script>

<style scoped>
.stat-banner {
  display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 24px; border-radius: 14px; color: #fff;
  background: linear-gradient(110deg, #4f46e5 0%, #6366f1 45%, #8b5cf6 100%); box-shadow: 0 10px 26px rgba(99, 102, 241, 0.28);
}
.stat-banner h3 { margin: 0 0 6px; font-size: 18px; }
.stat-banner p { margin: 0; font-size: 13px; opacity: 0.85; }
.stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
.s-card { border-top: 3px solid var(--el-color-primary); padding: 16px 18px; }
.s-card:nth-child(2) { border-top-color: #16a34a; }
.s-card:nth-child(3) { border-top-color: #f59e0b; }
.s-card:nth-child(4) { border-top-color: #8b5cf6; }
.sc-top { display: flex; align-items: center; justify-content: space-between; color: #4b5563; font-size: 13.5px; }
.sc-top em { font-style: normal; font-size: 11px; color: var(--el-color-primary); background: var(--el-color-primary-light-9); border: 1px solid var(--el-color-primary-light-7); padding: 1px 8px; border-radius: 6px; }
.sc-num { font-size: 30px; font-weight: 700; color: var(--el-color-primary); margin: 10px 0 12px; letter-spacing: 0.5px; }
.sc-num small { font-size: 18px; color: #f59e0b; font-weight: 600; }
.sc-row { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 12px; color: #6b7280; border-top: 1px dashed #eef1f6; padding-top: 10px; }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.legend-list { margin-top: 4px; }
.ll-row { display: flex; align-items: center; gap: 8px; padding: 6px 0; font-size: 13px; border-top: 1px dashed #f1f4f9; }
.ll-dot { width: 8px; height: 8px; border-radius: 50%; }
.type-tags { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.type-tag { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: #4b5563; background: #f7f9fd; border: 1px solid #eef1f6; border-radius: 20px; padding: 3px 10px; }
.type-tag i { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
.help-list { margin: 0; padding-left: 18px; line-height: 2; color: #374151; }
@media (max-width: 1100px) { .stat-grid { grid-template-columns: repeat(2, 1fr); } .two-col { grid-template-columns: 1fr; } }
</style>

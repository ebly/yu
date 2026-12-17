<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-select v-model="q.dianpuType" placeholder="店铺账号" clearable @change="search">
          <el-option v-for="d in shops" :key="d.zhanghu" :label="d.display" :value="d.zhanghu" />
        </el-select>
        <el-select v-model="q.field_key" placeholder="搜索字段" clearable style="width: 130px">
          <el-option label="全部字段" value="" /><el-option label="订单号" value="order_id" /><el-option label="买家/昵称" value="uid" />
        </el-select>
        <el-input v-model="q.real_name" placeholder="订单号 / 买家 / 商品名称 / 手机号" clearable style="width: 260px" @keyup.enter="search" />
        <el-date-picker v-model="q.data" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" @change="onDateChange" />
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>

    <div class="pc-card">
      <el-tabs v-model="q.status" @tab-change="search">
        <el-tab-pane v-for="t in tabs" :key="String(t.status)" :name="String(t.status)">
          <template #label>{{ t.name }} <span class="tab-count">{{ t.count }}</span></template>
        </el-tab-pane>
      </el-tabs>

      <div class="pc-toolbar mb12">
        <el-button type="primary" :disabled="!selected.length" @click="batch('ship')"><el-icon><Van /></el-icon> 批量发货</el-button>
        <el-button plain :disabled="!selected.length" @click="batch('close')">批量关闭</el-button>
        <el-button type="danger" plain :disabled="!selected.length" @click="batch('delete')">批量删除</el-button>
        <span class="spacer"></span>
        <el-button plain @click="exportCsv"><el-icon><Download /></el-icon> 导出订单</el-button>
      </div>

      <el-table v-loading="loading" :data="list" row-key="order_id" @selection-change="(v) => (selected = v)">
        <el-table-column type="selection" width="42" />
        <el-table-column type="expand">
          <template #default="{ row }">
            <div class="expand-box">
              <div class="ex-col">
                <h4>买家信息</h4>
                <p><span class="muted">买家昵称：</span>{{ row.uid }}</p>
                <p><span class="muted">买家 ID：</span>{{ row.buyer_id }}</p>
                <p><span class="muted">联系电话：</span>{{ row.uid_phone || "—" }}</p>
                <p><span class="muted">收货地址：</span>{{ row.user_full_name }} {{ row.user_address || "—" }}</p>
              </div>
              <div class="ex-col">
                <h4>订单信息</h4>
                <p><span class="muted">订单号：</span>{{ row.order_id }}</p>
                <p><span class="muted">商品 ID：</span>{{ row.goods_id }}</p>
                <p><span class="muted">订单金额：</span>{{ Number(row.money).toFixed(2) }} 元　<span class="muted">实付：</span><span class="price">{{ Number(row.pay).toFixed(2) }}</span></p>
                <p><span class="muted">下单时间：</span>{{ row.create_time }}　<span class="muted">付款时间：</span>{{ row.pay_time || "—" }}</p>
              </div>
              <div class="ex-col">
                <h4>发货信息</h4>
                <p><span class="muted">物流公司：</span>{{ row.express_company || "—" }}　<span class="muted">运单号：</span>{{ row.express_no || "—" }}</p>
                <p><span class="muted">发货时间：</span>{{ row.send_time || "—" }}</p>
                <p><span class="muted">备注：</span>{{ row.beizu || "—" }}</p>
                <p><span class="muted">买家评价：</span>{{ row.feedback || "暂无评价" }} {{ row.rate ? `（${row.rate} 星）` : "" }}</p>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="店铺" prop="nick_id" width="130" />
        <el-table-column label="订单号" prop="order_id" width="180" />
        <el-table-column label="商品信息" min-width="280">
          <template #default="{ row }">
            <div class="flex">
              <Thumb :src="row.auction_pic_url" size="sm" />
              <div>
                <div class="ellipsis-2" style="font-weight: 500; line-height: 1.45">{{ row.name }}</div>
                <div class="muted text-xs mt8">商品 ID：{{ row.goods_id }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="买家" width="120">
          <template #default="{ row }">
            <div>{{ row.uid }}</div>
            <div class="muted text-xs">{{ row.uid_phone }}</div>
          </template>
        </el-table-column>
        <el-table-column label="金额" width="100" align="right">
          <template #default="{ row }"><span class="price">{{ Number(row.pay).toFixed(2) }}</span></template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }"><el-tag :type="statusType(row.order_status)" size="small" effect="light">{{ statusText(row.order_status) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="下单时间" width="160">
          <template #default="{ row }"><span class="text-xs muted">{{ row.create_time }}</span></template>
        </el-table-column>
        <el-table-column label="操作" width="190" fixed="right">
          <template #default="{ row }">
            <el-button v-if="[1, 2, 3, 6].includes(row.order_status)" link type="primary" @click="openStatus(row)">改状态</el-button>
            <el-button v-if="row.order_status === 2" link type="primary" @click="openShip(row)">发货</el-button>
            <el-button link type="primary" @click="showDetail(row)">详情</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" :page-sizes="[15, 20, 50, 100]" @change="load" />
    </div>

    <!-- 发货 -->
    <el-dialog v-model="shipVisible" title="订单发货" width="460px" align-center>
      <el-form label-width="84px">
        <el-form-item label="订单号"><span>{{ shipForm.order_id }}</span></el-form-item>
        <el-form-item label="物流公司">
          <el-select v-model="shipForm.express_company" style="width: 100%" filterable allow-create>
            <el-option v-for="c in ['顺丰速运', '中通快递', '圆通速递', '韵达快递', '极兔速递', '无需物流']" :key="c" :label="c" :value="c" />
          </el-select>
        </el-form-item>
        <el-form-item label="运单号"><el-input v-model="shipForm.express_no" placeholder="留空将自动生成运单号" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="shipForm.remark" placeholder="发货备注（可选）" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="shipVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="doShip">确认发货</el-button>
      </template>
    </el-dialog>

    <!-- 改状态 -->
    <el-dialog v-model="statusVisible" title="修改订单状态" width="420px" align-center>
      <el-form label-width="84px">
        <el-form-item label="订单号"><span>{{ statusForm.order_id }}</span></el-form-item>
        <el-form-item label="目标状态">
          <el-select v-model="statusForm.status" style="width: 100%">
            <el-option label="待付款" :value="1" /><el-option label="待发货" :value="2" /><el-option label="待收货" :value="3" />
            <el-option label="交易完成" :value="4" /><el-option label="交易关闭" :value="5" /><el-option label="退款中" :value="6" />
            <el-option label="退款成功" :value="7" /><el-option label="买家取消" :value="8" /><el-option label="交易成功" :value="10" />
          </el-select>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="statusForm.remark" placeholder="修改原因（可选）" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="statusVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="doStatus">确定</el-button>
      </template>
    </el-dialog>

    <!-- 详情 -->
    <el-dialog v-model="detailVisible" title="订单详情" width="640px" align-center>
      <el-descriptions v-if="detail" :column="2" border size="small">
        <el-descriptions-item label="订单号" :span="2">{{ detail.order_id }}</el-descriptions-item>
        <el-descriptions-item label="店铺">{{ detail.nick_id }}</el-descriptions-item>
        <el-descriptions-item label="状态">{{ detail.order_status_text }}</el-descriptions-item>
        <el-descriptions-item label="买家">{{ detail.uid }}（{{ detail.uid_phone }}）</el-descriptions-item>
        <el-descriptions-item label="买家 ID">{{ detail.buyer_id }}</el-descriptions-item>
        <el-descriptions-item label="收货信息" :span="2">{{ detail.user_full_name }} {{ detail.user_address }}</el-descriptions-item>
        <el-descriptions-item label="商品" :span="2">{{ detail.name }}</el-descriptions-item>
        <el-descriptions-item label="订单金额">{{ Number(detail.money).toFixed(2) }}</el-descriptions-item>
        <el-descriptions-item label="实付金额">{{ Number(detail.pay).toFixed(2) }}</el-descriptions-item>
        <el-descriptions-item label="下单时间">{{ detail.create_time }}</el-descriptions-item>
        <el-descriptions-item label="付款时间">{{ detail.pay_time || "—" }}</el-descriptions-item>
        <el-descriptions-item label="发货时间">{{ detail.send_time || "—" }}</el-descriptions-item>
        <el-descriptions-item label="物流信息">{{ detail.express_company }} {{ detail.express_no || "—" }}</el-descriptions-item>
        <el-descriptions-item label="退款金额">{{ Number(detail.refund_money || 0).toFixed(2) }}</el-descriptions-item>
        <el-descriptions-item label="备注">{{ detail.beizu || "—" }}</el-descriptions-item>
        <el-descriptions-item label="卡密" :span="2">{{ detail.cdks?.length ? detail.cdks.map((c) => c.cdk).join("；") : "—" }}</el-descriptions-item>
      </el-descriptions>
      <template #footer><el-button type="primary" @click="detailVisible = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";
import Thumb from "../../components/Thumb.vue";
import TablePager from "../../components/TablePager.vue";

const shops = ref([]);
const tabs = ref([]);
const list = ref([]);
const total = ref(0);
const loading = ref(false);
const selected = ref([]);
const q = reactive({ status: "", dianpuType: "", field_key: "", real_name: "", data: null, dateStart: "", dateEnd: "", page: 1, limit: 15 });

function statusText(s) { return { 1: "待付款", 2: "待发货", 3: "待收货", 4: "交易完成", 5: "交易关闭", 6: "退款中", 7: "退款成功", 8: "买家取消", 10: "交易成功" }[s] || "未知"; }
function statusType(s) { return { 1: "warning", 2: "danger", 3: "primary", 4: "success", 5: "info", 6: "warning", 7: "info", 8: "info", 10: "success" }[s] || "info"; }

function onDateChange(v) {
  if (Array.isArray(v) && v.length === 2) {
    q.dateStart = v[0];
    q.dateEnd = v[1];
  } else {
    q.dateStart = ""; q.dateEnd = "";
  }
  search();
}
function queryParams() {
  const p = { page: q.page, limit: q.limit, status: q.status, dianpuType: q.dianpuType, field_key: q.field_key, real_name: q.real_name };
  if (q.dateStart && q.dateEnd) p.data = `${q.dateStart}-${q.dateEnd}`;
  return p;
}
async function loadTabs() {
  try {
    const { data } = await api.get("/order/getOrderTabs", { dianpu: q.dianpuType });
    tabs.value = data || [];
  } catch (e) { /* ignore */ }
}
async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/home/xianyu_list", queryParams());
    list.value = data.lists || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); loadTabs(); }
function reset() { Object.assign(q, { status: "", dianpuType: "", field_key: "", real_name: "", data: null, dateStart: "", dateEnd: "", page: 1 }); search(); }

async function batch(action) {
  const ids = selected.value.map((r) => r.order_id);
  if (!ids.length) return;
  const label = { ship: "发货", close: "关闭", delete: "删除" }[action];
  try {
    if (action === "delete") await ElMessageBox.confirm(`确定删除选中的 ${ids.length} 笔订单吗？`, "批量删除", { type: "warning" });
    const { data: d } = await api.post("/order/batch", { order_ids: ids, action });
    ElMessage.success(`批量${label}完成，共 ${d.changed} 笔`);
    load(); loadTabs();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除订单 ${row.order_id} 吗？`, "提示", { type: "warning" });
    await api.post(`/order/delete/${row.order_id}`);
    ElMessage.success("删除成功");
    load(); loadTabs();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
async function exportCsv() {
  try {
    const { data } = await api.get("/order/export", q.dianpuType ? { dianpu: q.dianpuType } : {});
    const blob = new Blob([data.content], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = data.filename;
    a.click();
    URL.revokeObjectURL(a.href);
    ElMessage.success(`已导出 ${data.count} 笔订单`);
  } catch (e) { ElMessage.error(e.message); }
}

const saving = ref(false);
const shipVisible = ref(false);
const shipForm = reactive({ order_id: "", express_company: "顺丰速运", express_no: "", remark: "" });
function openShip(row) {
  Object.assign(shipForm, { order_id: row.order_id, express_company: "顺丰速运", express_no: "", remark: "手动发货" });
  shipVisible.value = true;
}
async function doShip() {
  saving.value = true;
  try {
    const { msg } = await api.post("/order/ship", shipForm);
    ElMessage.success(msg || "发货成功");
    shipVisible.value = false;
    load(); loadTabs();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}

const statusVisible = ref(false);
const statusForm = reactive({ order_id: "", status: 2, remark: "" });
function openStatus(row) {
  Object.assign(statusForm, { order_id: row.order_id, status: row.order_status, remark: "" });
  statusVisible.value = true;
}
async function doStatus() {
  saving.value = true;
  try {
    const { msg } = await api.post("/order/update_status", statusForm);
    ElMessage.success(msg || "操作成功");
    statusVisible.value = false;
    load(); loadTabs();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}

const detailVisible = ref(false);
const detail = ref(null);
async function showDetail(row) {
  try {
    const { data } = await api.get(`/order/detail/${row.order_id}`);
    detail.value = data;
    detailVisible.value = true;
  } catch (e) { ElMessage.error(e.message); }
}

onMounted(async () => {
  try { const { data } = await api.get("/home/getdianpu"); shops.value = data || []; } catch (e) { /* ignore */ }
  loadTabs();
  load();
});
</script>

<style scoped>
.tab-count { display: inline-block; font-size: 11px; color: #6b7280; background: #f1f4f9; border-radius: 8px; padding: 0 6px; margin-left: 3px; }
.expand-box { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px 24px; padding: 8px 16px 8px 48px; }
.ex-col h4 { margin: 0 0 6px; font-size: 13px; color: #111827; }
.ex-col p { margin: 3px 0; font-size: 12.5px; line-height: 1.7; color: #374151; }
</style>

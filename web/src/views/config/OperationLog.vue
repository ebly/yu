<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-input v-model="q.title" placeholder="标题 / 内容 / 操作人" clearable @keyup.enter="search" />
        <el-select v-model="q.type" placeholder="日志类型" clearable style="width: 140px" @change="search">
          <el-option v-for="(t, k) in typeMap" :key="k" :label="t.label" :value="k" />
        </el-select>
        <el-date-picker v-model="dates" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" style="width: 260px" @change="onDate" />
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>
    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>运行日志</h3>
        <div class="flex">
          <el-button plain :loading="writing" @click="writeLog">写入测试日志</el-button>
          <el-button plain @click="clearOld">清理 7 天前日志</el-button>
          <el-button type="danger" plain @click="clearAll">清空日志</el-button>
        </div>
      </div>
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="类型" width="100" align="center">
          <template #default="{ row }"><el-tag :type="typeMap[row.type]?.tag || 'info'" size="small" effect="light">{{ typeMap[row.type]?.label || row.type }}</el-tag></template>
        </el-table-column>
        <el-table-column label="标题" prop="title" width="130" />
        <el-table-column label="内容" prop="content" min-width="320" show-overflow-tooltip />
        <el-table-column label="操作人" prop="operator" width="110" />
        <el-table-column label="时间" prop="add_time" width="170" />
        <el-table-column label="操作" width="80" fixed="right">
          <template #default="{ row }"><el-button link type="danger" @click="remove(row)">删除</el-button></template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" :page-sizes="[20, 50, 100]" @change="load" />
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";
import TablePager from "../../components/TablePager.vue";

const typeMap = {
  info: { label: "普通", tag: "info" }, success: { label: "成功", tag: "success" },
  warning: { label: "警告", tag: "warning" }, error: { label: "错误", tag: "danger" },
};
const q = reactive({ title: "", type: "", page: 1, limit: 20 });
const dates = ref(null);
const dateStr = ref("");
const list = ref([]);
const total = ref(0);
const loading = ref(false);
const writing = ref(false);

async function load() {
  loading.value = true;
  try {
    const params = { ...q };
    if (dateStr.value) params.data = dateStr.value;
    const { data } = await api.get("/home/Operationlog/list", params);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function onDate(v) { dateStr.value = Array.isArray(v) && v.length === 2 ? `${v[0]}-${v[1]}` : ""; search(); }
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { title: "", type: "", page: 1 }); dates.value = null; dateStr.value = ""; load(); }

async function writeLog() {
  writing.value = true;
  try {
    await api.post("/home/Operationlog/create", { title: "手动记录", content: "管理员写入了一条测试运行日志", type: "info" });
    ElMessage.success("已写入");
    load();
  } catch (e) { ElMessage.error(e.message); } finally { writing.value = false; }
}
async function clearOld() {
  try {
    await ElMessageBox.confirm("确定清理 7 天前的运行日志吗？", "提示", { type: "warning" });
    const { msg } = await api.post("/home/Operationlog/quandel", { before_days: 7 });
    ElMessage.success(msg || "已清理");
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
async function clearAll() {
  try {
    await ElMessageBox.confirm("确定清空全部运行日志吗？此操作不可恢复。", "清空日志", { type: "warning" });
    const { msg } = await api.post("/home/Operationlog/quandel", {});
    ElMessage.success(msg || "已清空");
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
async function remove(row) {
  try {
    await api.post("/home/Operationlog/quandel", { ids: [row.id] });
    ElMessage.success("删除成功");
    load();
  } catch (e) { ElMessage.error(e.message); }
}
onMounted(load);
</script>

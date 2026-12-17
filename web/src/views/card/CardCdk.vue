<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-select v-model="q.type_id" placeholder="卡种" clearable @change="search">
          <el-option v-for="t in types" :key="t.id" :label="t.type_name" :value="t.id" />
        </el-select>
        <el-select v-model="q.dianpu" placeholder="店铺账号" clearable @change="search">
          <el-option v-for="s in shops" :key="s.zhanghu" :label="s.zhanghu" :value="s.zhanghu" />
        </el-select>
        <el-input v-model="q.title" placeholder="标题 / 卡密 / 批次号" clearable @keyup.enter="search" />
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>

    <div class="pc-card">
      <div class="stat-strip">
        <div class="ss-item"><span>卡密总数</span><b>{{ stats.total || 0 }}</b></div>
        <div class="ss-item"><span>未使用</span><b class="text-success">{{ stats.unused || 0 }}</b></div>
        <div class="ss-item"><span>已使用</span><b class="text-primary">{{ stats.used || 0 }}</b></div>
      </div>

      <div class="tab-head mb12">
        <el-tabs v-model="q.status" class="flat-tabs" @tab-change="search">
          <el-tab-pane label="全部" name="all" /><el-tab-pane label="未使用" name="0" /><el-tab-pane label="已使用" name="1" />
        </el-tabs>
        <div class="flex">
          <el-button type="primary" @click="openCreate"><el-icon><Plus /></el-icon> 添加卡密</el-button>
          <el-button plain :disabled="!selected.length" @click="batch('batchUsed')">标记已使用</el-button>
          <el-button plain :disabled="!selected.length" @click="batch('batchReset')">重置未使用</el-button>
          <el-button type="danger" plain :disabled="!selected.length" @click="batchDelete">批量删除</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="list" row-key="id" @selection-change="(v) => (selected = v)">
        <el-table-column type="selection" width="42" />
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="卡种" prop="type_name" width="140" />
        <el-table-column label="标题" prop="title" min-width="180" show-overflow-tooltip />
        <el-table-column label="卡密" prop="cdk" min-width="230">
          <template #default="{ row }"><code class="cdk">{{ row.cdk }}</code></template>
        </el-table-column>
        <el-table-column label="批次号" prop="batch_no" width="120" />
        <el-table-column label="状态" width="96" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status ? 'info' : 'success'" size="small">{{ row.status ? "已使用" : "未使用" }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="使用订单" prop="used_order_id" width="180" show-overflow-tooltip>
          <template #default="{ row }">{{ row.used_order_id || "—" }}</template>
        </el-table-column>
        <el-table-column label="添加时间" prop="add_time" width="165" />
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="copyCdk(row)">复制</el-button>
            <el-button link type="danger" @click="removeOne(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" :page-sizes="[15, 20, 50, 100]" @change="load" />
    </div>

    <!-- 添加卡密 -->
    <el-dialog v-model="createVisible" title="添加卡密" width="560px" align-center>
      <el-form label-width="90px">
        <el-form-item label="卡种" required>
          <el-select v-model="form.type_id" placeholder="请选择卡种" style="width: 100%">
            <el-option v-for="t in types" :key="t.id" :label="`${t.type_name}（可用 ${t.unused}）`" :value="t.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="所属店铺">
          <el-select v-model="form.shop_zhanghu" placeholder="不限制请留空" clearable style="width: 100%">
            <el-option v-for="s in shops" :key="s.zhanghu" :label="`${s.name}（${s.zhanghu}）`" :value="s.zhanghu" />
          </el-select>
        </el-form-item>
        <el-form-item label="批次号"><el-input v-model="form.batch_no" placeholder="留空自动生成，如 B20261217" /></el-form-item>
        <el-form-item label="卡密内容" required>
          <el-input v-model="form.cdks" type="textarea" :rows="7" placeholder="每行一条卡密，支持一次性粘贴多条，重复卡密会自动跳过" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" placeholder="可选" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveCreate">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";
import TablePager from "../../components/TablePager.vue";

const q = reactive({ title: "", type_id: "", dianpu: "", status: "all", page: 1, limit: 15 });
const list = ref([]);
const total = ref(0);
const stats = ref({});
const loading = ref(false);
const selected = ref([]);
const types = ref([]);
const shops = ref([]);

async function loadTypes() {
  try {
    const { data } = await api.get("/card/card_type", { page: 1, limit: 100 });
    types.value = data.list || [];
  } catch (e) { /* ignore */ }
}
async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/home/Card_cdk/list", q);
    list.value = data.list || [];
    total.value = data.count || 0;
    stats.value = data.stats || {};
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { title: "", type_id: "", dianpu: "", status: "all", page: 1 }); load(); }

const createVisible = ref(false);
const saving = ref(false);
const form = reactive({ type_id: null, shop_zhanghu: "", batch_no: "", cdks: "", remark: "" });
function openCreate() {
  Object.assign(form, { type_id: types.value[0]?.id || null, shop_zhanghu: "", batch_no: "", cdks: "", remark: "" });
  createVisible.value = true;
}
async function saveCreate() {
  if (!form.type_id) return ElMessage.warning("请选择卡种");
  if (!form.cdks.trim()) return ElMessage.warning("请填写卡密内容");
  saving.value = true;
  try {
    const { msg } = await api.post("/home/Card_cdk/create", form);
    ElMessage.success(msg || "添加成功");
    createVisible.value = false;
    loadTypes();
    load();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
async function batch(url) {
  const ids = selected.value.map((r) => r.id);
  try {
    const { msg } = await api.post(`/home/Card_cdk/${url}`, { ids });
    ElMessage.success(msg || "操作成功");
    load(); loadTypes();
  } catch (e) { ElMessage.error(e.message); }
}
async function batchDelete() {
  const ids = selected.value.map((r) => r.id);
  try {
    await ElMessageBox.confirm(`确定删除选中的 ${ids.length} 条卡密吗？`, "批量删除", { type: "warning" });
    const { msg } = await api.post("/home/Card_cdk/quandel", { ids });
    ElMessage.success(msg || "删除成功");
    load(); loadTypes();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
async function removeOne(row) {
  try {
    await ElMessageBox.confirm("确定删除这条卡密吗？", "提示", { type: "warning" });
    await api.post("/home/Card_cdk/quandel", { ids: [row.id] });
    ElMessage.success("删除成功");
    load(); loadTypes();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
async function copyCdk(row) {
  try {
    await navigator.clipboard.writeText(row.cdk);
    ElMessage.success("卡密已复制");
  } catch (e) {
    ElMessage.info(row.cdk);
  }
}
onMounted(async () => {
  try { const { data } = await api.get("/home/getdianpu"); shops.value = data || []; } catch (e) { /* ignore */ }
  loadTypes();
  load();
});
</script>

<style scoped>
.flat-tabs :deep(.el-tabs__header) { margin-bottom: 0; }
.flat-tabs :deep(.el-tabs__nav-wrap::after) { display: none; }
.stat-strip { display: flex; gap: 12px; margin-bottom: 12px; }
.ss-item { flex: 1; background: #f7f9fd; border: 1px solid #eef1f6; border-radius: 10px; padding: 12px 16px; display: flex; align-items: center; justify-content: space-between; }
.ss-item span { color: #6b7280; font-size: 13px; }
.ss-item b { font-size: 20px; }
.cdk { font-family: Consolas, Menlo, monospace; font-size: 12.5px; background: #f4f6fa; padding: 2px 6px; border-radius: 4px; color: #374151; }
</style>

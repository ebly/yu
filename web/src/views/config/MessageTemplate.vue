<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-input v-model="q.title" placeholder="模板标题 / 内容" clearable @keyup.enter="search" />
        <el-select v-model="q.is_show" placeholder="状态" clearable style="width: 130px" @change="search">
          <el-option label="启用" :value="1" /><el-option label="停用" :value="0" />
        </el-select>
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>
    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>消息模板</h3>
        <el-button type="primary" @click="openEdit()"><el-icon><Plus /></el-icon> 添加模板</el-button>
      </div>
      <el-alert type="info" :closable="false" show-icon class="mb12" title="模板变量：{商品名称}、{订单号}、{金额}、{卡种名称}、{数量}、{评价数}，发送时会自动替换为真实内容。" />
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="ID" prop="id" width="64" />
        <el-table-column label="模板标题" prop="title" width="170">
          <template #default="{ row }"><b>{{ row.title }}</b></template>
        </el-table-column>
        <el-table-column label="类型" width="110" align="center">
          <template #default="{ row }"><el-tag size="small" effect="plain">{{ typeText(row.type) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="模板内容" prop="content" min-width="320" show-overflow-tooltip />
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }"><el-switch :model-value="row.is_show === 1" @change="toggle(row)" /></template>
        </el-table-column>
        <el-table-column label="更新时间" prop="update_time" width="170" />
        <el-table-column label="操作" width="140" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" @change="load" />
    </div>

    <el-dialog v-model="editVisible" :title="form.id ? '编辑模板' : '添加模板'" width="560px" align-center>
      <el-form label-width="88px">
        <el-form-item label="模板标题" required><el-input v-model="form.title" placeholder="如：发货成功通知" /></el-form-item>
        <el-form-item label="模板类型">
          <el-select v-model="form.type" style="width: 100%">
            <el-option v-for="t in types" :key="t.value" :label="t.label" :value="t.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="模板内容" required>
          <el-input v-model="form.content" type="textarea" :rows="4" maxlength="1000" show-word-limit placeholder="支持变量：{商品名称}、{订单号}、{金额} 等" />
        </el-form-item>
        <el-form-item label="是否启用"><el-switch v-model="form.is_show" :active-value="1" :inactive-value="0" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";
import TablePager from "../../components/TablePager.vue";

const types = [
  { value: "ship", label: "发货通知" }, { value: "order", label: "订单提醒" }, { value: "refund", label: "退款通知" },
  { value: "rate", label: "评价相关" }, { value: "stock", label: "库存提醒" }, { value: "daily", label: "经营日报" },
  { value: "cancel", label: "订单取消" }, { value: "offline", label: "商品下架" }, { value: "text", label: "其他" },
];
const q = reactive({ title: "", is_show: "", page: 1, limit: 15 });
const list = ref([]);
const total = ref(0);
const loading = ref(false);
function typeText(t) { return types.find((x) => x.value === t)?.label || "其他"; }

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/home/Messagemt/list", q);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { title: "", is_show: "", page: 1 }); load(); }

const editVisible = ref(false);
const saving = ref(false);
const form = reactive({ id: 0, title: "", type: "text", content: "", is_show: 1 });
function openEdit(row) {
  Object.assign(form, row ? { id: row.id, title: row.title, type: row.type, content: row.content, is_show: row.is_show } : { id: 0, title: "", type: "text", content: "", is_show: 1 });
  editVisible.value = true;
}
async function save() {
  if (!form.title || !form.content) return ElMessage.warning("请填写模板标题和内容");
  saving.value = true;
  try {
    const { msg } = await api.post("/home/Messagemt/create", form);
    ElMessage.success(msg || "保存成功");
    editVisible.value = false;
    load();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
async function toggle(row) {
  try {
    const { data } = await api.post(`/home/Messagemt/status/${row.id}`);
    row.is_show = data.is_show;
    ElMessage.success(row.is_show ? "已启用" : "已停用");
  } catch (e) { ElMessage.error(e.message); }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除模板「${row.title}」吗？`, "提示", { type: "warning" });
    await api.post(`/home/Messagemt/delete/${row.id}`);
    ElMessage.success("删除成功");
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
onMounted(load);
</script>

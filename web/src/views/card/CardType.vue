<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-input v-model="q.type_name" placeholder="卡种名称" clearable @keyup.enter="search" />
        <el-select v-model="q.status" placeholder="状态" clearable style="width: 130px" @change="search">
          <el-option label="启用" :value="1" /><el-option label="停用" :value="0" />
        </el-select>
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>
    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>卡种管理</h3>
        <el-button type="primary" @click="openEdit()"><el-icon><Plus /></el-icon> 添加卡种</el-button>
      </div>
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="卡种名称" prop="type_name" min-width="160">
          <template #default="{ row }"><b>{{ row.type_name }}</b></template>
        </el-table-column>
        <el-table-column label="库存情况" width="200">
          <template #default="{ row }">
            <span class="text-success">可用 {{ row.unused }}</span>
            <span class="muted"> / 共 {{ row.total }} 条</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-switch :model-value="row.status === 1" @change="toggle(row)" />
          </template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="200" show-overflow-tooltip />
        <el-table-column label="创建时间" prop="add_time" width="170" />
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="router.push({ path: '/card/card_cdk' })">查看卡密</el-button>
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" @change="load" />
    </div>

    <el-dialog v-model="editVisible" :title="form.id ? '编辑卡种' : '添加卡种'" width="440px" align-center>
      <el-form label-width="84px">
        <el-form-item label="卡种名称" required><el-input v-model="form.type_name" placeholder="如：学习资料通用卡" /></el-form-item>
        <el-form-item label="状态"><el-switch v-model="form.status" :active-value="1" :inactive-value="0" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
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
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";
import TablePager from "../../components/TablePager.vue";

const router = useRouter();
const q = reactive({ type_name: "", status: "", page: 1, limit: 15 });
const list = ref([]);
const total = ref(0);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/card/card_type", q);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { type_name: "", status: "", page: 1 }); load(); }

const editVisible = ref(false);
const saving = ref(false);
const form = reactive({ id: 0, type_name: "", status: 1, remark: "" });
function openEdit(row) {
  Object.assign(form, row ? { id: row.id, type_name: row.type_name, status: row.status, remark: row.remark || "" } : { id: 0, type_name: "", status: 1, remark: "" });
  editVisible.value = true;
}
async function save() {
  if (!form.type_name) return ElMessage.warning("请填写卡种名称");
  saving.value = true;
  try {
    const { msg } = await api.post("/card/card_type/create", form);
    ElMessage.success(msg || "保存成功");
    editVisible.value = false;
    load();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
async function toggle(row) {
  try {
    const { data } = await api.post(`/card/card_type/status/${row.id}`);
    row.status = data.status;
    ElMessage.success(data.status ? "已启用" : "已停用");
  } catch (e) { ElMessage.error(e.message); }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除卡种「${row.type_name}」吗？`, "提示", { type: "warning" });
    await api.post(`/card/card_type/delete/${row.id}`);
    ElMessage.success("删除成功");
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
onMounted(load);
</script>

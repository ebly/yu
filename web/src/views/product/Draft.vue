<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-input v-model="q.title" placeholder="草稿标题" clearable @keyup.enter="search" />
        <el-select v-model="q.store_name" placeholder="所属店铺" clearable @change="search">
          <el-option v-for="s in shops" :key="s.zhanghu" :label="s.display" :value="s.name" />
        </el-select>
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>
    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>商品草稿箱</h3>
        <el-button type="primary" @click="router.push('/product/add_product')"><el-icon><Plus /></el-icon> 新建商品</el-button>
      </div>
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="草稿标题" min-width="240">
          <template #default="{ row }">
            <div style="font-weight: 500">{{ row.title }}</div>
            <div class="muted text-xs mt8">{{ (row.payload && row.payload.description) || "暂无描述" }}</div>
          </template>
        </el-table-column>
        <el-table-column label="分类" prop="category_name" width="120" />
        <el-table-column label="所属店铺" prop="store_name" width="140" />
        <el-table-column label="草稿价格" width="110" align="right"><template #default="{ row }"><span class="price">{{ Number((row.payload && row.payload.price) || 0).toFixed(2) }}</span></template></el-table-column>
        <el-table-column label="更新时间" prop="update_time" width="170" />
        <el-table-column label="操作" width="180" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="publish(row)">发布</el-button>
            <el-button link type="primary" @click="edit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" @change="load" />
    </div>

    <el-dialog v-model="editVisible" title="编辑草稿" width="520px" align-center>
      <el-form label-width="90px">
        <el-form-item label="草稿标题"><el-input v-model="form.title" /></el-form-item>
        <el-form-item label="分类"><el-input v-model="form.category_name" /></el-form-item>
        <el-form-item label="所属店铺"><el-input v-model="form.store_name" /></el-form-item>
        <el-form-item label="价格"><el-input-number v-model="form.price" :min="0" :precision="2" controls-position="right" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="form.description" type="textarea" :rows="3" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveDraft">保存草稿</el-button>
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
const q = reactive({ title: "", store_name: "", page: 1, limit: 20 });
const list = ref([]);
const total = ref(0);
const loading = ref(false);
const shops = ref([]);

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/product/draft/list", q);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { title: "", store_name: "", page: 1 }); load(); }

const editVisible = ref(false);
const saving = ref(false);
const form = reactive({ id: 0, title: "", category_name: "", store_name: "", price: 0, description: "" });
function edit(row) {
  const p = row.payload || {};
  Object.assign(form, { id: row.id, title: row.title, category_name: row.category_name || "", store_name: row.store_name || "", price: Number(p.price || 0), description: p.description || "" });
  editVisible.value = true;
}
async function saveDraft() {
  if (!form.title) return ElMessage.warning("请填写草稿标题");
  saving.value = true;
  try {
    const { msg } = await api.post("/product/draft/save", { id: form.id, title: form.title, category_name: form.category_name, store_name: form.store_name, payload: { price: form.price, description: form.description } });
    ElMessage.success(msg || "保存成功");
    editVisible.value = false;
    load();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
async function publish(row) {
  try {
    await ElMessageBox.confirm(`确定将草稿「${row.title}」发布为正式商品吗？`, "发布草稿", { type: "info" });
    const { msg, data } = await api.post(`/product/draft/publish/${row.id}`);
    ElMessage.success(`${msg || "发布成功"}（商品 ID：${data.goods_id}）`);
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除草稿「${row.title}」吗？`, "提示", { type: "warning" });
    await api.post(`/product/draft/delete/${row.id}`);
    ElMessage.success("删除成功");
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
onMounted(async () => {
  try { const { data } = await api.get("/home/getdianpu"); shops.value = data || []; } catch (e) { /* ignore */ }
  load();
});
</script>

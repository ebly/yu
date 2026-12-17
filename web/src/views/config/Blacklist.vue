<template>
  <div class="pc-page">
    <div class="two-col">
      <div class="pc-card">
        <h3 class="pc-title"><i class="bar"></i>黑名单设置</h3>
        <el-form label-width="110px" v-loading="cfgLoading">
          <el-form-item label="屏蔽自动回复"><el-switch v-model="cfg.shield_reply" :active-value="1" :inactive-value="0" /><span class="muted text-xs" style="margin-left: 10px">命中黑名单的买家不再自动回复</span></el-form-item>
          <el-form-item label="屏蔽自动发货"><el-switch v-model="cfg.shield_order" :active-value="1" :inactive-value="0" /><span class="muted text-xs" style="margin-left: 10px">命中后订单不自动发货，转人工处理</span></el-form-item>
          <el-form-item label="屏蔽自动评价"><el-switch v-model="cfg.shield_rate" :active-value="1" :inactive-value="0" /></el-form-item>
          <el-form-item label="说明">
            <el-input v-model="cfg.tip" type="textarea" :rows="3" placeholder="屏蔽规则说明" />
          </el-form-item>
          <el-form-item><el-button type="primary" :loading="cfgSaving" @click="saveCfg">保存设置</el-button></el-form-item>
        </el-form>
      </div>
      <div class="pc-card">
        <h3 class="pc-title"><i class="bar"></i>命中说明</h3>
        <ul class="rule-list">
          <li><b>精确匹配：</b>买家昵称 / 消息内容与关键词完全一致时命中。</li>
          <li><b>模糊匹配：</b>消息内容包含关键词时命中。</li>
          <li>黑名单按「精确 → 模糊」顺序判断，命中任意一条即生效。</li>
          <li>黑名单仅影响自动回复、自动发货等自动流程，不影响手动操作订单。</li>
        </ul>
      </div>
    </div>

    <div class="pc-card">
      <div class="pc-search mb12">
        <el-input v-model="q.title" placeholder="名称 / 关键词" clearable @keyup.enter="search" />
        <el-select v-model="q.is_show" placeholder="状态" clearable style="width: 130px" @change="search">
          <el-option label="启用" :value="1" /><el-option label="停用" :value="0" />
        </el-select>
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
        <span class="spacer"></span>
        <el-button type="primary" @click="openEdit()"><el-icon><Plus /></el-icon> 添加黑名单</el-button>
      </div>
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="ID" prop="id" width="64" />
        <el-table-column label="名称" prop="title" width="150" />
        <el-table-column label="关键词" prop="keyword" width="180"><template #default="{ row }"><code class="kw">{{ row.keyword }}</code></template></el-table-column>
        <el-table-column label="匹配方式" width="100" align="center">
          <template #default="{ row }"><el-tag size="small" effect="plain">{{ row.match_type === "exact" ? "精确匹配" : "模糊匹配" }}</el-tag></template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="200" show-overflow-tooltip />
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }"><el-switch :model-value="row.is_show === 1" @change="toggle(row)" /></template>
        </el-table-column>
        <el-table-column label="添加时间" prop="add_time" width="170" />
        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" @change="load" />
    </div>

    <el-dialog v-model="editVisible" :title="form.id ? '编辑黑名单' : '添加黑名单'" width="480px" align-center>
      <el-form label-width="88px">
        <el-form-item label="名称"><el-input v-model="form.title" placeholder="便于识别的名称" /></el-form-item>
        <el-form-item label="关键词" required><el-input v-model="form.keyword" placeholder="买家昵称或消息关键词" /></el-form-item>
        <el-form-item label="匹配方式">
          <el-radio-group v-model="form.match_type"><el-radio value="exact">精确匹配</el-radio><el-radio value="fuzzy">模糊匹配</el-radio></el-radio-group>
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
        <el-form-item label="状态"><el-switch v-model="form.is_show" :active-value="1" :inactive-value="0" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="editVisible = false">取消</el-button><el-button type="primary" :loading="saving" @click="save">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";
import TablePager from "../../components/TablePager.vue";

const cfg = reactive({});
const cfgLoading = ref(false);
const cfgSaving = ref(false);
const q = reactive({ title: "", is_show: "", page: 1, limit: 15 });
const list = ref([]);
const total = ref(0);
const loading = ref(false);

async function loadCfg() {
  cfgLoading.value = true;
  try {
    const { data } = await api.get("/home/Blacklist/shield_config");
    Object.assign(cfg, data || {});
  } catch (e) { ElMessage.error(e.message); } finally { cfgLoading.value = false; }
}
async function saveCfg() {
  cfgSaving.value = true;
  try {
    const { msg } = await api.post("/home/Blacklist/shield_config", { ...cfg });
    ElMessage.success(msg || "保存成功");
  } catch (e) { ElMessage.error(e.message); } finally { cfgSaving.value = false; }
}
async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/home/Blacklist/list", q);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { title: "", is_show: "", page: 1 }); load(); }

const editVisible = ref(false);
const saving = ref(false);
const form = reactive({ id: 0, title: "", keyword: "", match_type: "exact", remark: "", is_show: 1 });
function openEdit(row) {
  Object.assign(form, row ? { id: row.id, title: row.title || "", keyword: row.keyword, match_type: row.match_type || "exact", remark: row.remark || "", is_show: row.is_show } : { id: 0, title: "", keyword: "", match_type: "exact", remark: "", is_show: 1 });
  editVisible.value = true;
}
async function save() {
  if (!form.keyword) return ElMessage.warning("请填写关键词");
  saving.value = true;
  try {
    const { msg } = await api.post("/home/Blacklist/create", { ...form, title: form.title || form.keyword });
    ElMessage.success(msg || "保存成功");
    editVisible.value = false;
    load();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
async function toggle(row) {
  try {
    await api.post("/home/Blacklist/create", { id: row.id, title: row.title, keyword: row.keyword, match_type: row.match_type, remark: row.remark, is_show: row.is_show ? 0 : 1 });
    row.is_show = row.is_show ? 0 : 1;
    ElMessage.success(row.is_show ? "已启用" : "已停用");
  } catch (e) { ElMessage.error(e.message); }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除黑名单「${row.keyword}」吗？`, "提示", { type: "warning" });
    await api.post(`/home/Blacklist/delete/${row.id}`);
    ElMessage.success("删除成功");
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
onMounted(() => { loadCfg(); load(); });
</script>

<style scoped>
.two-col { display: grid; grid-template-columns: 1.2fr 1fr; gap: 14px; align-items: start; }
.rule-list { margin: 0; padding-left: 18px; line-height: 2; color: #4b5563; font-size: 13px; }
.kw { font-family: Consolas, Menlo, monospace; background: #f4f6fa; padding: 2px 6px; border-radius: 4px; font-size: 12.5px; }
@media (max-width: 1100px) { .two-col { grid-template-columns: 1fr; } }
</style>

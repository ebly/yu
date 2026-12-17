<template>
  <div class="pc-page">
    <div class="tip-panel">
      <div class="tip-title"><el-icon><InfoFilled /></el-icon> 配置好相关关键词内容后，需要在 <router-link to="/configuration/yudian_config/2/113" class="text-primary">鱼店配置</router-link> 中开启自动回复功能，才能正常使用。</div>
      <ul class="tip-list">
        <li><b>匹配顺序：</b>指定店铺 → 绑定商品 → 全部通用（优先匹配更精确的规则）</li>
        <li><b>关键词类型：</b>关键词回复（买家发送指定关键词触发）、首次回复（买家首次对话触发）、系统回复（系统事件触发）</li>
        <li><b>触发规则：</b>模糊匹配（包含关键词即触发）、精确匹配（完全一致才触发）</li>
        <li><b>指定店铺：</b>仅对选中的店铺生效，不指定则对所有店铺生效</li>
        <li><b>绑定商品：</b>仅对指定商品的订单/对话生效，优先级高于不绑定商品</li>
      </ul>
    </div>

    <div class="pc-card">
      <div class="pc-search">
        <el-select v-model="q.nick_id" placeholder="选择店铺" clearable @change="search">
          <el-option v-for="s in shops" :key="s.zhanghu" :label="`${s.name}（${s.zhanghu}）`" :value="s.zhanghu" />
        </el-select>
        <el-select v-model="q.type" placeholder="回复类型" clearable style="width: 170px" @change="search">
          <el-option label="关键词回复" value="keyword" /><el-option label="首次回复" value="first" /><el-option label="系统回复" value="system" />
        </el-select>
        <el-input v-model="q.key" placeholder="请输入关键字 / 商品 ID" clearable style="width: 240px" @keyup.enter="search" />
        <el-button type="primary" @click="search">查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>

    <div class="pc-card">
      <div class="pc-toolbar mb12">
        <el-button type="primary" @click="openEdit()"><el-icon><Plus /></el-icon> 添加自动回复</el-button>
        <el-button :disabled="!selected.length" @click="batchStatus(1)">批量启用</el-button>
        <el-button :disabled="!selected.length" @click="batchStatus(0)">批量停用</el-button>
        <el-button type="danger" plain :disabled="!selected.length" @click="batchDelete">批量删除</el-button>
        <span class="spacer"></span>
        <span class="muted">共 {{ total }} 条规则</span>
      </div>
      <el-table v-loading="loading" :data="list" row-key="id" @selection-change="(v) => (selected = v)">
        <el-table-column type="selection" width="42" />
        <el-table-column label="ID" prop="id" width="64" />
        <el-table-column label="关键词" min-width="160">
          <template #default="{ row }">
            <div class="flex" style="flex-wrap: wrap; gap: 4px">
              <el-tag v-for="k in row.keywords" :key="k" size="small" effect="plain">{{ k }}</el-tag>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="类型" width="100" align="center">
          <template #default="{ row }">{{ triggerText(row.trigger_rule) }}</template>
        </el-table-column>
        <el-table-column label="回复方式" width="110" align="center">
          <template #default="{ row }"><el-tag size="small" effect="light">{{ replyTypeText(row.reply_type) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="回复内容" min-width="240" show-overflow-tooltip>
          <template #default="{ row }">{{ row.reply_content || (row.reply_image ? "[图片] " + row.reply_image : "—") }}</template>
        </el-table-column>
        <el-table-column label="触发规则" width="100" align="center">
          <template #default="{ row }">{{ row.match_type === "exact" ? "精确匹配" : "模糊匹配" }}</template>
        </el-table-column>
        <el-table-column label="指定商品" width="110" align="center">
          <template #default="{ row }">{{ row.product_ids?.length ? `${row.product_ids.length} 个` : "不限制" }}</template>
        </el-table-column>
        <el-table-column label="指定店铺" width="140" align="center">
          <template #default="{ row }">{{ row.nick_id || "全部店铺" }}</template>
        </el-table-column>
        <el-table-column label="状态" width="90" align="center">
          <template #default="{ row }"><el-switch :model-value="row.status === 1" @change="toggle(row)" /></template>
        </el-table-column>
        <el-table-column label="操作" width="130" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" @change="load" />
    </div>

    <el-dialog v-model="editVisible" :title="form.id ? '编辑自动回复' : '添加自动回复'" width="600px" align-center>
      <el-form label-width="92px">
        <el-form-item label="关键词" required>
          <el-input v-model="form.keywordsText" placeholder="多个关键词用逗号分隔，如：在吗, 在不在" />
        </el-form-item>
        <el-form-item label="触发规则">
          <el-select v-model="form.trigger_rule" style="width: 100%">
            <el-option label="关键词回复（买家发送指定关键词触发）" value="keyword" />
            <el-option label="首次回复（买家首次对话触发）" value="first" />
            <el-option label="系统回复（系统事件触发）" value="system" />
          </el-select>
        </el-form-item>
        <el-form-item label="匹配方式">
          <el-radio-group v-model="form.match_type">
            <el-radio value="fuzzy">模糊匹配</el-radio><el-radio value="exact">精确匹配</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="回复方式">
          <el-radio-group v-model="form.reply_type">
            <el-radio value="text">纯文本</el-radio><el-radio value="text_image">文本 + 图片</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="回复内容" :required="form.reply_type === 'text'">
          <el-input v-model="form.reply_content" type="textarea" :rows="3" maxlength="500" show-word-limit placeholder="请输入自动回复的文本内容" />
        </el-form-item>
        <el-form-item v-if="form.reply_type === 'text_image'" label="回复图片">
          <el-input v-model="form.reply_image" placeholder="图片地址 https://... 或 /uploads/..." />
        </el-form-item>
        <el-form-item label="作用范围">
          <el-radio-group v-model="form.scope">
            <el-radio value="all">全部店铺</el-radio><el-radio value="shop">指定店铺</el-radio><el-radio value="product">绑定商品</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="form.scope === 'shop'" label="指定店铺">
          <el-select v-model="form.nick_id" placeholder="请选择店铺" style="width: 100%">
            <el-option v-for="s in shops" :key="s.zhanghu" :label="`${s.name}（${s.zhanghu}）`" :value="s.zhanghu" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="form.scope === 'product'" label="绑定商品">
          <el-select v-model="form.product_ids" multiple filterable placeholder="选择绑定的商品（可多选）" style="width: 100%">
            <el-option v-for="p in products" :key="p.goods_id" :label="`${p.goods_id} · ${p.title}`" :value="p.goods_id" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态"><el-switch v-model="form.status" :active-value="1" :inactive-value="0" active-text="启用" inactive-text="停用" inline-prompt /></el-form-item>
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

const q = reactive({ key: "", type: "", nick_id: "", page: 1, limit: 20 });
const list = ref([]);
const total = ref(0);
const loading = ref(false);
const selected = ref([]);
const shops = ref([]);
const products = ref([]);

function triggerText(v) { return { keyword: "关键词", first: "首次回复", system: "系统回复" }[v] || v; }
function replyTypeText(v) { return { text: "纯文本", text_image: "文本+图片", image: "图片" }[v] || v; }

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/home/Storereply/list", q);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { key: "", type: "", nick_id: "", page: 1 }); load(); }

const editVisible = ref(false);
const saving = ref(false);
const form = reactive({ id: 0, keywordsText: "", trigger_rule: "keyword", match_type: "fuzzy", reply_type: "text", reply_content: "", reply_image: "", scope: "all", nick_id: "", product_ids: [], status: 1 });
function openEdit(row) {
  Object.assign(form, row ? {
    id: row.id, keywordsText: (row.keywords || []).join("，"), trigger_rule: row.trigger_rule || "keyword", match_type: row.match_type || "fuzzy",
    reply_type: row.reply_type || "text", reply_content: row.reply_content || "", reply_image: row.reply_image || "",
    scope: row.scope || "all", nick_id: row.nick_id || "", product_ids: row.product_ids || [], status: row.status,
  } : { id: 0, keywordsText: "", trigger_rule: "keyword", match_type: "fuzzy", reply_type: "text", reply_content: "", reply_image: "", scope: "all", nick_id: "", product_ids: [], status: 1 });
  editVisible.value = true;
}
async function save() {
  const keywords = form.keywordsText.split(/[,，\n]/).map((s) => s.trim()).filter(Boolean);
  if (!keywords.length) return ElMessage.warning("请填写关键词");
  if (form.reply_type === "text" && !form.reply_content.trim()) return ElMessage.warning("请填写回复内容");
  if (form.reply_type === "text_image" && !form.reply_image.trim()) return ElMessage.warning("请填写回复图片地址");
  if (form.scope === "shop" && !form.nick_id) return ElMessage.warning("请选择指定店铺");
  if (form.scope === "product" && !form.product_ids.length) return ElMessage.warning("请选择绑定商品");
  saving.value = true;
  try {
    const payload = { ...form, keywords, keyword: keywords[0], nick_id: form.scope === "shop" ? form.nick_id : "", product_ids: form.scope === "product" ? form.product_ids : [] };
    const { msg } = await api.post("/home/Storereply/create", payload);
    ElMessage.success(msg || "保存成功");
    editVisible.value = false;
    load();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
async function toggle(row) {
  try {
    const { data } = await api.post("/home/Storereply/batch_set_status", { ids: [row.id], status: row.status ? 0 : 1 });
    row.status = row.status ? 0 : 1;
    ElMessage.success(row.status ? "已启用" : "已停用");
  } catch (e) { ElMessage.error(e.message); }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm("确定删除这条自动回复规则吗？", "提示", { type: "warning" });
    await api.post(`/home/Storereply/delete/${row.id}`);
    ElMessage.success("删除成功");
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
async function batchStatus(status) {
  const ids = selected.value.map((r) => r.id);
  try {
    const { msg } = await api.post("/home/Storereply/batch_set_status", { ids, status });
    ElMessage.success(msg || "操作成功");
    load();
  } catch (e) { ElMessage.error(e.message); }
}
async function batchDelete() {
  const ids = selected.value.map((r) => r.id);
  try {
    await ElMessageBox.confirm(`确定删除选中的 ${ids.length} 条规则吗？`, "批量删除", { type: "warning" });
    const { msg } = await api.post("/home/Storereply/batch_delete", { ids });
    ElMessage.success(msg || "删除成功");
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}

onMounted(async () => {
  try {
    const [s, p] = await Promise.all([api.get("/home/Yushop/list", { type: "all", page: 1, limit: 100 }), api.get("/product/product", { page: 1, limit: 100 })]);
    shops.value = s.data.list || [];
    products.value = p.data.list || [];
  } catch (e) { /* ignore */ }
  load();
});
</script>

<style scoped>
.tip-panel { background: #eef5ff; border: 1px solid #d6e4ff; border-radius: 12px; padding: 14px 18px; color: #374151; }
.tip-title { display: flex; align-items: center; gap: 6px; color: #2b5fd9; font-weight: 600; margin-bottom: 8px; }
.tip-list { margin: 0; padding-left: 20px; line-height: 1.95; font-size: 13px; }
.tip-list b { color: #1f2937; }
</style>

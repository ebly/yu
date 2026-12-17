<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="flex-between" style="flex-wrap: wrap; gap: 12px">
        <div class="flex" style="gap: 12px">
          <span class="muted">选择店铺</span>
          <el-select v-model="shop" style="width: 240px" @change="load">
            <el-option v-for="s in shops" :key="s.zhanghu" :label="`${s.name}（${s.zhanghu}）`" :value="s.zhanghu" />
          </el-select>
        </div>
        <div class="flex">
          <el-tag :type="config.enabled ? 'success' : 'info'" effect="light">{{ config.enabled ? "AI 回复已开启" : "AI 回复未开启" }}</el-tag>
          <el-tag type="info" effect="plain">关键词库 {{ keywords.length }} 条</el-tag>
        </div>
      </div>
    </div>

    <div class="two-col">
      <div class="pc-card">
        <h3 class="pc-title"><i class="bar"></i>AI 回复设置</h3>
        <el-form label-width="110px">
          <el-form-item label="启用 AI 回复"><el-switch v-model="config.enabled" :active-value="1" :inactive-value="0" /></el-form-item>
          <el-form-item label="未命中转 AI"><el-switch v-model="config.auto_reply" :active-value="1" :inactive-value="0" /></el-form-item>
          <el-form-item label="回复风格">
            <el-select v-model="config.style" style="width: 100%">
              <el-option label="亲切友好" value="friendly" /><el-option label="简洁专业" value="professional" /><el-option label="活泼幽默" value="lively" />
            </el-select>
          </el-form-item>
          <el-form-item label="回复最大长度">
            <el-input-number v-model="config.max_len" :min="20" :max="500" :step="10" controls-position="right" />
            <span class="muted text-xs" style="margin-left: 8px">字</span>
          </el-form-item>
          <el-form-item label="更新时间"><span class="muted">{{ config.updated_at || "—" }}</span></el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="saving" @click="saveConfig">保存设置</el-button>
            <el-button :loading="syncing" @click="syncKeywords">同步关键词库</el-button>
          </el-form-item>
        </el-form>
        <el-alert type="info" :closable="false" show-icon title="开启后，买家消息未命中关键词规则时，将参考关键词库生成回复内容（演示环境仅保存配置，不调用外部模型）。" />
      </div>

      <div class="pc-card">
        <div class="flex-between mb12">
          <h3 class="pc-title" style="margin: 0"><i class="bar"></i>关键词库</h3>
          <div class="flex">
            <el-button size="small" @click="batchVisible = true">批量导入</el-button>
            <el-button size="small" type="primary" @click="kwVisible = true"><el-icon><Plus /></el-icon> 添加关键词</el-button>
          </div>
        </div>
        <el-table :data="keywords" row-key="id" max-height="420">
          <el-table-column label="关键词" prop="keyword" width="130" />
          <el-table-column label="对应回复" prop="reply" min-width="200" show-overflow-tooltip />
          <el-table-column label="操作" width="70" align="center">
            <template #default="{ row }"><el-button link type="danger" @click="removeKw(row)">删除</el-button></template>
          </el-table-column>
        </el-table>
      </div>
    </div>

    <div class="pc-card">
      <h3 class="pc-title"><i class="bar"></i>最近 AI 回复记录</h3>
      <el-table :data="logs" row-key="id">
        <el-table-column label="时间" prop="add_time" width="170" />
        <el-table-column label="类型" prop="title" width="120" />
        <el-table-column label="内容" prop="content" />
      </el-table>
      <div v-if="!logs.length" class="muted" style="text-align: center; padding: 16px 0">暂无 AI 回复记录</div>
    </div>

    <el-dialog v-model="kwVisible" title="添加关键词" width="480px" align-center>
      <el-form label-width="80px">
        <el-form-item label="关键词"><el-input v-model="kwForm.keyword" placeholder="如：发货时间" /></el-form-item>
        <el-form-item label="回复内容"><el-input v-model="kwForm.reply" type="textarea" :rows="3" placeholder="AI 可参考的回复内容" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="kwVisible = false">取消</el-button><el-button type="primary" @click="addKw">添加</el-button></template>
    </el-dialog>

    <el-dialog v-model="batchVisible" title="批量导入关键词" width="520px" align-center>
      <div class="muted mb12">每行一条，格式：<code>关键词=回复内容</code></div>
      <el-input v-model="batchText" type="textarea" :rows="8" placeholder="发货时间=虚拟商品付款后自动发货&#10;怎么兑换=请打开订单详情复制卡密兑换" />
      <template #footer><el-button @click="batchVisible = false">取消</el-button><el-button type="primary" :loading="importing" @click="importBatch">导入</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { api } from "../../api.js";

const shops = ref([]);
const shop = ref("");
const config = reactive({ enabled: 0, auto_reply: 0, style: "friendly", max_len: 100, updated_at: "" });
const keywords = ref([]);
const logs = ref([]);
const saving = ref(false);
const syncing = ref(false);

async function load() {
  if (!shop.value) return;
  try {
    const { data } = await api.get("/home/AiReply/shop_config", { shop_zhanghu: shop.value });
    Object.assign(config, data.config || {});
    keywords.value = data.keywords || [];
    logs.value = data.logs || [];
  } catch (e) { ElMessage.error(e.message); }
}
async function saveConfig() {
  saving.value = true;
  try {
    const { msg } = await api.post("/home/AiReply/save_config", { shop_zhanghu: shop.value, ...config });
    ElMessage.success(msg || "保存成功");
    load();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
async function syncKeywords() {
  syncing.value = true;
  try {
    const { msg, data } = await api.post("/home/AiReply/sync_keywords", { shop_zhanghu: shop.value });
    ElMessage.success(`${msg}（${data.synced} 条）`);
    load();
  } catch (e) { ElMessage.error(e.message); } finally { syncing.value = false; }
}

const kwVisible = ref(false);
const kwForm = reactive({ keyword: "", reply: "" });
async function addKw() {
  if (!kwForm.keyword || !kwForm.reply) return ElMessage.warning("请填写关键词和回复内容");
  try {
    await api.post("/home/AiReply/add_keyword", { ...kwForm, shop_zhanghu: shop.value });
    ElMessage.success("添加成功");
    kwVisible.value = false;
    kwForm.keyword = kwForm.reply = "";
    load();
  } catch (e) { ElMessage.error(e.message); }
}
async function removeKw(row) {
  try {
    await api.post(`/home/AiReply/delete_keyword/${row.id}`);
    ElMessage.success("删除成功");
    load();
  } catch (e) { ElMessage.error(e.message); }
}

const batchVisible = ref(false);
const batchText = ref("");
const importing = ref(false);
async function importBatch() {
  if (!batchText.value.trim()) return ElMessage.warning("请输入关键词库内容");
  importing.value = true;
  try {
    const { msg, data } = await api.post("/home/AiReply/batch_add_keywords", { text: batchText.value, shop_zhanghu: shop.value });
    ElMessage.success(`${msg}（${data.added} 条）`);
    batchVisible.value = false;
    batchText.value = "";
    load();
  } catch (e) { ElMessage.error(e.message); } finally { importing.value = false; }
}

onMounted(async () => {
  try {
    const { data } = await api.get("/home/Yushop/list", { type: "all", page: 1, limit: 100 });
    shops.value = data.list || [];
    shop.value = shops.value[0]?.zhanghu || "";
  } catch (e) { /* ignore */ }
  load();
});
</script>

<style scoped>
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; align-items: start; }
@media (max-width: 1100px) { .two-col { grid-template-columns: 1fr; } }
</style>

<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-select v-model="q.qc" style="width: 140px" @change="search">
          <el-option label="全部评价" value="ALL" /><el-option label="已回复" value="replied" /><el-option label="未回复" value="unreplied" />
        </el-select>
        <el-select v-model="q.brs" placeholder="评价等级" clearable style="width: 130px" @change="search">
          <el-option label="好评" :value="5" /><el-option label="中评" :value="3" /><el-option label="差评" :value="1" />
        </el-select>
        <el-checkbox v-model="appendOnly" label="仅看追评" @change="onAppend" />
        <el-input v-model="q.bn" placeholder="评价内容 / 商品名称 / 买家" clearable style="width: 240px" @keyup.enter="search" />
        <el-input v-model="q.oid" placeholder="订单号" clearable style="width: 190px" @keyup.enter="search" />
        <el-date-picker v-model="q.dt" type="date" value-format="YYYY-MM-DD" placeholder="评价日期" style="width: 150px" @change="search" />
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>

    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>买家评价</h3>
        <span class="muted">共 {{ total }} 条评价</span>
      </div>
      <div v-if="!list.length && !loading" class="empty muted">暂无评价数据</div>
      <div v-for="r in list" :key="r.id" class="rate-item">
        <div class="flex" style="align-items: flex-start; gap: 14px">
          <Thumb :src="r.auction_pic_url" />
          <div class="grow" style="min-width: 0">
            <div class="flex-between">
              <div class="flex" style="gap: 8px; flex-wrap: wrap">
                <b>{{ r.buyer }}</b>
                <el-rate :model-value="r.rating" disabled size="small" />
                <span class="muted text-xs">订单号：{{ r.order_id }}</span>
              </div>
              <span class="muted text-xs">{{ r.rate_time }}</span>
            </div>
            <p class="rate-content">{{ r.content }}</p>
            <div class="rate-goods muted text-xs ellipsis">商品：{{ r.item_title }}</div>
            <div v-if="r.reply" class="reply-box">
              <span class="reply-tag">商家回复</span>
              <span>{{ r.reply }}</span>
            </div>
            <div class="mt8">
              <el-button v-if="!r.reply" size="small" type="primary" plain @click="openReply(r)">回复评价</el-button>
              <el-button v-else size="small" plain @click="openReply(r)">修改回复</el-button>
            </div>
          </div>
        </div>
      </div>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" :page-sizes="[10, 20, 50]" @change="load" />
    </div>

    <el-dialog v-model="replyVisible" title="回复评价" width="480px" align-center>
      <div class="muted mb12">评价内容：{{ replyForm.content }}</div>
      <el-input v-model="replyForm.reply" type="textarea" :rows="4" maxlength="500" show-word-limit placeholder="请输入回复内容" />
      <template #footer>
        <el-button @click="replyVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="saveReply">提交回复</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { api } from "../../api.js";
import Thumb from "../../components/Thumb.vue";
import TablePager from "../../components/TablePager.vue";

const q = reactive({ qc: "ALL", brs: "", bn: "", oid: "", dt: "", srs: "", page: 1, limit: 10 });
const appendOnly = ref(false);
const list = ref([]);
const total = ref(0);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    const params = { ...q, pg: q.page, lt: q.limit, qc: q.qc, srs: appendOnly.value ? "1" : "" };
    const { data } = await api.get("/home/rate_list", params);
    list.value = data.lists || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { qc: "ALL", brs: "", bn: "", oid: "", dt: "", page: 1 }); appendOnly.value = false; load(); }
function onAppend() { search(); }

const replyVisible = ref(false);
const saving = ref(false);
const replyForm = reactive({ id: 0, reply: "", content: "" });
function openReply(r) {
  Object.assign(replyForm, { id: r.id, reply: r.reply || "", content: r.content });
  replyVisible.value = true;
}
async function saveReply() {
  if (!replyForm.reply.trim()) return ElMessage.warning("请填写回复内容");
  saving.value = true;
  try {
    const { msg } = await api.post("/home/rate_reply", { id: replyForm.id, reply: replyForm.reply.trim() });
    ElMessage.success(msg || "回复成功");
    replyVisible.value = false;
    load();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
onMounted(load);
</script>

<style scoped>
.rate-item { padding: 14px 0; border-bottom: 1px solid #f1f4f9; }
.rate-item:last-of-type { border-bottom: 0; }
.rate-content { margin: 8px 0 6px; color: #1f2937; line-height: 1.7; }
.rate-goods { margin-bottom: 6px; }
.reply-box { background: #f6f8fc; border-radius: 8px; padding: 8px 12px; font-size: 13px; color: #374151; line-height: 1.6; }
.reply-tag { display: inline-block; font-size: 11px; color: #2f6bff; background: #eaf0ff; border-radius: 4px; padding: 1px 6px; margin-right: 6px; }
</style>

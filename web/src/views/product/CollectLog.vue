<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-input v-model="q.task_id" placeholder="任务 ID" clearable @keyup.enter="search" />
        <el-select v-model="q.shop_id" placeholder="店铺账号" clearable @change="search">
          <el-option v-for="s in shops" :key="s.zhanghu" :label="s.zhanghu" :value="s.zhanghu" />
        </el-select>
        <el-select v-model="q.action" placeholder="操作类型" clearable style="width: 150px" @change="search">
          <el-option v-for="a in ['采集商品', '发布商品', '同步库存', '更新价格']" :key="a" :label="a" :value="a" />
        </el-select>
        <el-select v-model="q.status" placeholder="状态" clearable style="width: 130px" @change="search">
          <el-option label="成功" value="success" /><el-option label="失败" value="failed" /><el-option label="进行中" value="running" />
        </el-select>
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>
    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>采集日志</h3>
        <el-button type="primary" plain @click="router.push('/product/productcollect')"><el-icon><Download /></el-icon> 去采集商品</el-button>
      </div>
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="任务 ID" prop="task_id" width="140" />
        <el-table-column label="店铺账号" prop="shop_id" width="140" />
        <el-table-column label="商品 ID" prop="goods_id" width="140" />
        <el-table-column label="操作" prop="action" width="110" />
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }">
            <el-tag :type="row.status === 'success' ? 'success' : row.status === 'failed' ? 'danger' : 'warning'" size="small">{{ statusText(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="说明" prop="message" min-width="200" show-overflow-tooltip />
        <el-table-column label="时间" prop="add_time" width="170" />
        <el-table-column label="操作" width="90" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status === 'failed'" link type="primary" @click="retry(row)">重试</el-button>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" @change="load" />
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { api } from "../../api.js";
import TablePager from "../../components/TablePager.vue";

const router = useRouter();
const q = reactive({ task_id: "", shop_id: "", action: "", status: "", page: 1, limit: 20 });
const list = ref([]);
const total = ref(0);
const loading = ref(false);
const shops = ref([]);

function statusText(s) { return { success: "成功", failed: "失败", running: "进行中" }[s] || s; }
async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/product/collect_log", q);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { task_id: "", shop_id: "", action: "", status: "", page: 1 }); load(); }
async function retry(row) {
  try {
    const { msg } = await api.post(`/product/collect/retry/${row.id}`);
    ElMessage.success(msg || "重试成功");
    load();
  } catch (e) { ElMessage.error(e.message); }
}
onMounted(async () => {
  try { const { data } = await api.get("/home/getdianpu"); shops.value = data || []; } catch (e) { /* ignore */ }
  load();
});
</script>

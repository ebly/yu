<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-input v-model="q.title" placeholder="标题 / 备注" clearable @keyup.enter="search" />
        <el-select v-model="q.type" placeholder="类型" clearable style="width: 140px" @change="search">
          <el-option label="升级套餐" value="upgrade" /><el-option label="免费版" value="free" />
        </el-select>
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>
    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>权益 / 支付记录</h3>
        <el-button @click="router.push('/vipbenefits/vipbenefits')">返回我的权益</el-button>
      </div>
      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column label="ID" prop="id" width="70" />
        <el-table-column label="套餐 / 项目" prop="title" min-width="160"><template #default="{ row }"><b>{{ row.title }}</b></template></el-table-column>
        <el-table-column label="类型" width="110" align="center">
          <template #default="{ row }"><el-tag size="small" effect="plain" :type="row.type === 'upgrade' ? 'warning' : 'info'">{{ row.type === "upgrade" ? "升级套餐" : "免费版" }}</el-tag></template>
        </el-table-column>
        <el-table-column label="金额" width="110" align="right"><template #default="{ row }"><span class="price">{{ Number(row.amount).toFixed(2) }}</span></template></el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }"><el-tag size="small" :type="row.status ? 'success' : 'info'">{{ row.status ? "已支付" : "已关闭" }}</el-tag></template>
        </el-table-column>
        <el-table-column label="备注" prop="remark" min-width="160" />
        <el-table-column label="时间" prop="add_time" width="170" />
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
const q = reactive({ title: "", type: "", page: 1, limit: 15 });
const list = ref([]);
const total = ref(0);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/home/paylogApi", q);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { Object.assign(q, { title: "", type: "", page: 1 }); load(); }
onMounted(load);
</script>

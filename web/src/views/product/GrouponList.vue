<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-select v-model="q.store_name" placeholder="店铺账号" clearable @change="search">
          <el-option v-for="s in shops" :key="s.zhanghu" :label="s.display" :value="s.zhanghu" />
        </el-select>
        <el-select v-model="q.groupon_status" placeholder="活动状态" style="width: 150px" @change="search">
          <el-option label="进行中" :value="1" /><el-option label="已结束" :value="2" />
        </el-select>
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
      </div>
    </div>
    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>小刀商品（支持买家议价）</h3>
        <span class="muted">在商品编辑页可开启/关闭「议价」；开启后商品会出现在此列表</span>
      </div>
      <el-table v-loading="loading" :data="list" row-key="goods_id">
        <el-table-column label="商品 ID" prop="goods_id" width="130" />
        <el-table-column label="商品信息" min-width="300">
          <template #default="{ row }">
            <div class="flex">
              <Thumb :src="row.pic_url" />
              <div>
                <div class="ellipsis-2" style="font-weight: 500">{{ row.title }}</div>
                <div class="muted text-xs mt8">店铺：{{ row.nick_id }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="原价" width="100" align="right"><template #default="{ row }"><span class="price">{{ Number(row.price).toFixed(2) }}</span></template></el-table-column>
        <el-table-column label="小刀价 (9 折)" width="130" align="right"><template #default="{ row }"><span class="price" style="color: #f59e0b">{{ Number(row.groupon_price).toFixed(2) }}</span></template></el-table-column>
        <el-table-column label="状态" width="100" align="center">
          <template #default="{ row }"><el-tag :type="row.groupon_status === 1 ? 'success' : 'info'" size="small">{{ row.groupon_status === 1 ? "进行中" : "已结束" }}</el-tag></template>
        </el-table-column>
        <el-table-column label="创建时间" prop="add_time" width="170" />
        <el-table-column label="操作" width="170" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="router.push(`/product/add_product/${row.goods_id}`)">编辑</el-button>
            <el-button link type="danger" @click="toggle(row)">关闭小刀</el-button>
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
import Thumb from "../../components/Thumb.vue";
import TablePager from "../../components/TablePager.vue";

const router = useRouter();
const list = ref([]);
const total = ref(0);
const loading = ref(false);
const shops = ref([]);
const q = reactive({ store_name: "", groupon_status: 2, page: 1, limit: 15 });

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/product/groupon/list", q);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
async function toggle(row) {
  try {
    await api.post("/product/groupon/toggle", { goods_id: row.goods_id });
    ElMessage.success("已关闭小刀商品");
    load();
  } catch (e) { ElMessage.error(e.message); }
}
onMounted(async () => {
  try { const { data } = await api.get("/home/getdianpu"); shops.value = data || []; } catch (e) { /* ignore */ }
  load();
});
</script>

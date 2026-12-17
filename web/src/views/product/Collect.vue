<template>
  <div class="pc-page">
    <div class="pc-card">
      <h3 class="pc-title"><i class="bar"></i>商品采集</h3>
      <el-alert type="info" :closable="false" show-icon title="从来源店铺采集商品：选择来源店铺与目标商品，点击「开始采集」即可将商品信息采集到自己的商品库，并可在「采集日志」查看结果。" />
      <el-form label-width="100px" class="mt16" style="max-width: 720px">
        <el-form-item label="来源店铺">
          <el-select v-model="form.shop_id" placeholder="请选择来源店铺" style="width: 100%" filterable>
            <el-option v-for="s in active.source_shops || []" :key="s.zhanghu" :label="`${s.name}（${s.zhanghu}）`" :value="s.zhanghu" />
          </el-select>
        </el-form-item>
        <el-form-item label="目标商品">
          <el-select v-model="form.goods_id" placeholder="选择或输入商品 ID / 链接" style="width: 100%" filterable allow-create default-first-option>
            <el-option v-for="p in sourceProducts" :key="p.goods_id" :label="`${p.goods_id} · ${p.title}`" :value="p.goods_id" />
          </el-select>
        </el-form-item>
        <el-form-item label="采集规则">
          <div class="rules">
            <div v-for="r in active.rules || []" :key="r.key" class="rule-item">
              <span>{{ r.label }}</span>
              <el-input-number v-if="typeof r.value === 'number' && r.key !== 'skip_exists' && r.key !== 'auto_publish'" v-model="form[r.key]" :min="0" controls-position="right" style="width: 130px" />
              <el-switch v-else v-model="form[r.key]" :active-value="1" :inactive-value="0" />
            </div>
          </div>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="loading" @click="start"><el-icon><Download /></el-icon> 开始采集</el-button>
          <el-button @click="router.push('/product/collectLog')">查看采集日志</el-button>
        </el-form-item>
      </el-form>
    </div>

    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>店铺商品预览</h3>
        <el-input v-model="kw" placeholder="搜索店铺商品名称" clearable style="width: 240px" @keyup.enter="loadProducts" @clear="loadProducts">
          <template #append><el-button @click="loadProducts"><el-icon><Search /></el-icon></el-button></template>
        </el-input>
      </div>
      <el-table v-loading="plLoading" :data="products" row-key="goods_id">
        <el-table-column label="商品 ID" prop="goods_id" width="130" />
        <el-table-column label="商品" min-width="320">
          <template #default="{ row }">
            <div class="flex">
              <Thumb :src="row.pic_url" />
              <div>
                <div class="ellipsis-2" style="font-weight: 500">{{ row.title }}</div>
                <div class="muted text-xs mt8">分类：{{ row.category_name }} · 价格：<span class="price">{{ Number(row.price).toFixed(2) }}</span></div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="店铺" prop="nick_id" width="140" />
        <el-table-column label="操作" width="110" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="collectOne(row)">采集此商品</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="pTotal" v-model:page="pq.page" v-model:limit="pq.limit" @change="loadProducts" />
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
const active = ref({ source_shops: [], rules: [] });
const form = reactive({ shop_id: "", goods_id: "", price_rate: 10, skip_exists: 1, auto_publish: 0 });
const loading = ref(false);
const kw = ref("");
const products = ref([]);
const pTotal = ref(0);
const plLoading = ref(false);
const pq = reactive({ page: 1, limit: 10, name: "", store_name: "" });

async function loadActive() {
  try {
    const { data } = await api.get("/product/collect/active");
    active.value = data || { source_shops: [], rules: [] };
    form.shop_id = form.shop_id || data.source_shops?.[0]?.zhanghu || "";
    for (const r of data.rules || []) if (form[r.key] === undefined) form[r.key] = r.value;
  } catch (e) { ElMessage.error(e.message); }
}
async function loadProducts() {
  plLoading.value = true;
  try {
    const { data } = await api.get("/product/product", { page: pq.page, limit: pq.limit, name: kw.value });
    products.value = data.list || [];
    pTotal.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { plLoading.value = false; }
}
async function start() {
  if (!form.shop_id) return ElMessage.warning("请选择来源店铺");
  if (!form.goods_id) return ElMessage.warning("请选择目标商品");
  loading.value = true;
  try {
    const { msg } = await api.post("/product/collect/start", form);
    ElMessage.success(msg || "采集任务已提交");
    loadProducts();
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function collectOne(row) {
  form.goods_id = row.goods_id;
  ElMessage.info("已选择商品，点击「开始采集」提交任务");
  window.scrollTo({ top: 0, behavior: "smooth" });
}
onMounted(() => { loadActive(); loadProducts(); });
</script>

<style scoped>
.rules { display: flex; flex-direction: column; gap: 10px; }
.rule-item { display: flex; align-items: center; justify-content: space-between; width: 320px; }
</style>

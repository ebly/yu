<template>
  <div class="pc-page">
    <div class="tip-bar">
      <el-icon><InfoFilled /></el-icon>
      <span>配置好商品发货规则后，请在「鱼店配置」中开启自动发货，订单付款后系统才会自动发货。</span>
    </div>

    <div class="pc-card">
      <div class="pc-search">
        <el-select v-model="q.cate_id" placeholder="商品分类" clearable @change="search">
          <el-option v-for="c in cates" :key="c.value" :label="c.label" :value="c.value" />
        </el-select>
        <el-select v-model="q.store_name" placeholder="店铺账号" clearable @change="search">
          <el-option v-for="s in shops" :key="s.zhanghu" :label="s.display" :value="s.zhanghu" />
        </el-select>
        <el-input v-model="q.name" placeholder="商品名称 / 商品 ID" clearable @keyup.enter="search" />
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>

    <div class="pc-card">
      <el-tabs v-model="q.type" @tab-change="search">
        <el-tab-pane v-for="t in tabs" :key="t.type" :name="t.type">
          <template #label>{{ t.name }} <span class="tab-count">{{ t.count }}</span></template>
        </el-tab-pane>
      </el-tabs>

      <div class="pc-toolbar mb12">
        <el-button type="primary" @click="router.push('/product/add_product')"><el-icon><Plus /></el-icon> 发布商品</el-button>
        <el-button type="success" :disabled="!selected.length" @click="batch('on')">批量上架</el-button>
        <el-button type="warning" plain :disabled="!selected.length" @click="batch('off')">批量下架</el-button>
        <el-button type="danger" plain :disabled="!selected.length" @click="batch('delete')">批量删除</el-button>
        <el-button style="background: #f59e0b; border-color: #f59e0b; color: #fff" :disabled="!selected.length" @click="batch('config_ship')">批量配置发货</el-button>
        <span class="spacer"></span>
        <span class="muted">已选 {{ selected.length }} 件</span>
      </div>

      <el-table v-loading="loading" :data="list" row-key="goods_id" @selection-change="(v) => (selected = v)">
        <el-table-column type="selection" width="42" />
        <el-table-column label="商品 ID" prop="goods_id" width="130" />
        <el-table-column label="商品信息" min-width="320">
          <template #default="{ row }">
            <div class="flex">
              <Thumb :src="row.pic_url" />
              <div style="min-width: 0">
                <div class="prod-title" @click="router.push(`/product/add_product/${row.goods_id}`)">{{ row.title }}</div>
                <div class="muted text-xs mt8">
                  <el-tag size="small" effect="plain">{{ row.category_name || "未分类" }}</el-tag>
                  <span style="margin-left: 6px">店铺：{{ row.nick_id }}</span>
                </div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="售价" width="110" align="right">
          <template #default="{ row }"><span class="price">{{ Number(row.price).toFixed(2) }}</span></template>
        </el-table-column>
        <el-table-column label="曝光 / 浏览 / 想要" width="150" align="center">
          <template #default="{ row }">
            <div class="text-xs muted">{{ row.exposure_num }} / {{ row.browse_count }} / {{ row.want_num }}</div>
          </template>
        </el-table-column>
        <el-table-column label="发货配置" width="110" align="center">
          <template #default="{ row }">
            <el-tag v-if="row.is_config_ship" type="success" effect="light" size="small">已配置</el-tag>
            <el-tag v-else type="info" effect="light" size="small">未配置</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="96" align="center">
          <template #default="{ row }">
            <el-tag :type="statusType(row.item_status)" effect="light" size="small">{{ statusText(row.item_status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="160">
          <template #default="{ row }"><span class="text-xs muted">{{ row.update_time }}</span></template>
        </el-table-column>
        <el-table-column label="操作" width="170" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="router.push(`/product/add_product/${row.goods_id}`)">编辑</el-button>
            <el-button link type="primary" @click="openShip(row)">配置发货</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" @change="load" />
    </div>

    <!-- 配置发货 -->
    <el-dialog v-model="shipVisible" :title="`配置发货 - ${shipForm.title}`" width="540px" align-center>
      <el-form label-width="90px">
        <el-form-item label="发货方式">
          <el-radio-group v-model="shipForm.type">
            <el-radio-button value="card">卡密</el-radio-button>
            <el-radio-button value="text">固定文本</el-radio-button>
            <el-radio-button value="image">图片</el-radio-button>
            <el-radio-button value="manual">手动发货</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="shipForm.type === 'card'" label="关联卡种">
          <el-select v-model="shipForm.card_type_id" placeholder="请选择卡种" style="width: 100%">
            <el-option v-for="t in cardTypes" :key="t.id" :label="`${t.type_name}（可用 ${t.unused} / 共 ${t.total}）`" :value="t.id" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="shipForm.type === 'text'" label="发货内容">
          <el-input v-model="shipForm.content" type="textarea" :rows="4" placeholder="买家付款后自动发送的文本内容，如网盘链接与提取码" />
        </el-form-item>
        <el-form-item v-if="shipForm.type === 'image'" label="图片地址">
          <el-input v-model="shipForm.image" placeholder="https://... 或 /uploads/..." />
        </el-form-item>
        <el-form-item label="发货提示">
          <el-input v-model="shipForm.notice" type="textarea" :rows="2" placeholder="随发货一起发送给买家的提示语（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="shipVisible = false">取消</el-button>
        <el-button type="primary" :loading="shipSaving" @click="saveShip">保存配置</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";
import Thumb from "../../components/Thumb.vue";
import TablePager from "../../components/TablePager.vue";

const router = useRouter();
const tabs = ref([]);
const list = ref([]);
const total = ref(0);
const loading = ref(false);
const selected = ref([]);
const cates = ref([]);
const shops = ref([]);
const q = reactive({ type: 1, cate_id: "", store_name: "", name: "", page: 1, limit: 15 });

function statusText(s) { return { 0: "定时上架", 1: "出售中", 2: "已下架", 4: "已售罄" }[s] || "未知"; }
function statusType(s) { return { 0: "warning", 1: "success", 2: "info", 4: "danger" }[s] || "info"; }

async function loadTabs() {
  const { data } = await api.get("/product/product/type_header");
  tabs.value = data.list || [];
}
async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/product/product", q);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); loadTabs(); }
function reset() { Object.assign(q, { cate_id: "", store_name: "", name: "", page: 1 }); search(); }

async function batch(action) {
  const ids = selected.value.map((r) => r.goods_id);
  if (!ids.length) return;
  const label = { on: "上架", off: "下架", delete: "删除", config_ship: "标记为已配置发货" }[action];
  try {
    if (action === "delete") await ElMessageBox.confirm(`确定删除选中的 ${ids.length} 件商品吗？`, "批量删除", { type: "warning" });
    const { data } = await api.post("/product/product/batch", { ids, action });
    ElMessage.success(`批量${label}成功，共 ${data.changed} 件`);
    load(); loadTabs();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除商品「${row.title}」吗？`, "提示", { type: "warning" });
    const { msg } = await api.post(`/product/product/delete/${row.goods_id}`);
    ElMessage.success(msg || "删除成功");
    load(); loadTabs();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}

const shipVisible = ref(false);
const shipSaving = ref(false);
const cardTypes = ref([]);
const shipForm = reactive({ goods_id: "", title: "", type: "card", card_type_id: null, content: "", image: "", notice: "" });
async function openShip(row) {
  Object.assign(shipForm, { goods_id: row.goods_id, title: row.title, type: "card", card_type_id: null, content: "", image: "", notice: "" });
  const cfg = row.ship_config || {};
  if (cfg.type) shipForm.type = cfg.type;
  if (cfg.card_type_id) shipForm.card_type_id = cfg.card_type_id;
  if (cfg.content) shipForm.content = cfg.content;
  if (cfg.image) shipForm.image = cfg.image;
  if (cfg.notice) shipForm.notice = cfg.notice;
  try {
    const { data } = await api.get("/card/card_type", { page: 1, limit: 100 });
    cardTypes.value = data.list || [];
  } catch (e) { /* ignore */ }
  shipVisible.value = true;
}
async function saveShip() {
  const cfg = { type: shipForm.type, notice: shipForm.notice };
  if (shipForm.type === "card") cfg.card_type_id = shipForm.card_type_id;
  if (shipForm.type === "text") cfg.content = shipForm.content;
  if (shipForm.type === "image") cfg.image = shipForm.image;
  if ((shipForm.type === "card" && !shipForm.card_type_id) || (shipForm.type === "text" && !shipForm.content) || (shipForm.type === "image" && !shipForm.image)) {
    return ElMessage.warning("请完善发货配置内容");
  }
  shipSaving.value = true;
  try {
    const { msg } = await api.post("/product/product/ship_config", { goods_id: shipForm.goods_id, ship_config: cfg });
    ElMessage.success(msg || "保存成功");
    shipVisible.value = false;
    load(); loadTabs();
  } catch (e) { ElMessage.error(e.message); } finally { shipSaving.value = false; }
}

onMounted(async () => {
  try {
    const [c, s] = await Promise.all([api.get("/product/category/cascader/1"), api.get("/home/getdianpu")]);
    cates.value = c.data || [];
    shops.value = s.data || [];
  } catch (e) { /* ignore */ }
  loadTabs();
  load();
});
</script>

<style scoped>
.tip-bar {
  display: flex; align-items: center; gap: 8px; background: #eaf2ff; color: #2b5fd9; border: 1px solid #d6e4ff;
  border-radius: 10px; padding: 10px 14px; font-size: 13px;
}
.tab-count { display: inline-block; font-size: 11px; color: #6b7280; background: #f1f4f9; border-radius: 8px; padding: 0 6px; margin-left: 3px; }
.prod-title { font-weight: 500; color: #1f2937; cursor: pointer; line-height: 1.5; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.prod-title:hover { color: var(--el-color-primary); }
</style>

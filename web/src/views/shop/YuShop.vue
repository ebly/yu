<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="pc-search">
        <el-input v-model="q.title" placeholder="店铺名称 / 账号" clearable @keyup.enter="search" />
        <el-select v-model="q.is_show" placeholder="显示状态" clearable style="width: 140px">
          <el-option label="显示" :value="1" /><el-option label="隐藏" :value="0" />
        </el-select>
        <el-button type="primary" @click="search"><el-icon><Search /></el-icon> 查询</el-button>
        <el-button @click="reset">重置</el-button>
      </div>
    </div>

    <div class="pc-card">
      <div class="tab-head mb12">
        <el-tabs v-model="tab" class="flat-tabs">
          <el-tab-pane label="全部" name="all" />
          <el-tab-pane label="显示中" name="show" />
          <el-tab-pane label="已隐藏" name="hide" />
        </el-tabs>
        <div class="flex">
          <el-button type="primary" @click="openEdit()"><el-icon><Plus /></el-icon> 新增店铺</el-button>
          <el-button type="primary" plain @click="scanVisible = true"><el-icon><Iphone /></el-icon> 扫码登录</el-button>
        </div>
      </div>

      <el-table v-loading="loading" :data="list" row-key="id">
        <el-table-column type="expand">
          <template #default="{ row }">
            <div class="expand-box">
              <div><span class="muted">店铺 ID：</span>{{ row.id }}</div>
              <div><span class="muted">账号：</span>{{ row.zhanghu }}</div>
              <div><span class="muted">等级：</span>{{ row.fish_shop }}　<span class="muted">评分：</span>{{ row.total_point_punish }}</div>
              <div><span class="muted">备注：</span>{{ row.remark || "—" }}</div>
              <div><span class="muted">违规记录：</span>{{ row.violation?.length ? row.violation.join("；") : "暂无" }}</div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="店铺" min-width="220">
          <template #default="{ row }">
            <div class="flex">
              <Thumb :src="row.head_pic" round />
              <div>
                <div style="font-weight: 600">{{ row.name }}
                  <el-tag v-if="row.tey" size="small" effect="plain" type="warning" style="margin-left: 4px">自营</el-tag>
                </div>
                <div class="muted text-xs">账号：{{ row.zhanghu }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="店铺等级" width="110" align="center">
          <template #default="{ row }"><el-tag effect="light" round>{{ row.fish_shop || "L1" }}</el-tag></template>
        </el-table-column>
        <el-table-column label="在线状态" width="110" align="center">
          <template #default="{ row }"><span class="status" :class="row.status === 0 ? 'on' : 'off'"><i class="dot" :class="row.status === 0 ? '' : 'gray'"></i>{{ row.status === 0 ? "在线" : "离线" }}</span></template>
        </el-table-column>
        <el-table-column label="最近同步" prop="up_time" width="170" />
        <el-table-column label="显示" width="100" align="center">
          <template #default="{ row }">
            <el-switch :model-value="row.is_show === 1" @change="toggleShow(row)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" @change="load" />
    </div>

    <!-- 新增/编辑 -->
    <el-dialog v-model="editVisible" :title="form.id ? '编辑店铺' : '新增店铺'" width="460px" align-center>
      <el-form :model="form" label-width="84px">
        <el-form-item label="店铺名称" required><el-input v-model="form.name" placeholder="请输入店铺名称" /></el-form-item>
        <el-form-item label="店铺账号" required><el-input v-model="form.zhanghu" placeholder="闲鱼账号（唯一标识）" /></el-form-item>
        <el-form-item label="店铺等级">
          <el-select v-model="form.fish_shop" style="width: 100%">
            <el-option v-for="l in ['L1', 'L2', 'L3', 'L4', 'L5']" :key="l" :label="l" :value="l" />
          </el-select>
        </el-form-item>
        <el-form-item label="是否显示"><el-switch v-model="form.is_show" :active-value="1" :inactive-value="0" /></el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remark" type="textarea" :rows="2" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="editVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">保存</el-button>
      </template>
    </el-dialog>

    <!-- 扫码登录（演示） -->
    <el-dialog v-model="scanVisible" title="扫码登录绑定店铺" width="420px" align-center>
      <div class="scan-box">
        <div class="qr"><el-icon :size="80"><FullScreen /></el-icon></div>
        <p class="muted">请使用对应 App 扫描二维码登录（演示环境不会真正拉起扫码，可点击下方按钮模拟成功）。</p>
        <el-input v-model="scanAccount" placeholder="新店铺账号（模拟扫码后绑定）" />
        <el-button type="primary" style="margin-top: 12px; width: 100%" :loading="scanLoading" @click="mockScan">模拟扫码成功并绑定</el-button>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";
import Thumb from "../../components/Thumb.vue";
import TablePager from "../../components/TablePager.vue";

const q = reactive({ title: "", is_show: "", page: 1, limit: 15 });
const tab = ref("all");
const list = ref([]);
const total = ref(0);
const loading = ref(false);

async function load() {
  loading.value = true;
  try {
    const params = { title: q.title, page: q.page, limit: q.limit };
    if (tab.value === "show") params.is_show = 1;
    if (tab.value === "hide") params.is_show = 0;
    const { data } = await api.get("/home/Yushop/list", params);
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function reset() { q.title = ""; q.is_show = ""; tab.value = "all"; q.page = 1; load(); }
watch(tab, search);

const editVisible = ref(false);
const saving = ref(false);
const form = reactive({ id: 0, name: "", zhanghu: "", fish_shop: "L1", is_show: 1, remark: "" });
function openEdit(row) {
  Object.assign(form, row ? { id: row.id, name: row.name, zhanghu: row.zhanghu, fish_shop: row.fish_shop || "L1", is_show: row.is_show, remark: row.remark || "" } : { id: 0, name: "", zhanghu: "", fish_shop: "L1", is_show: 1, remark: "" });
  editVisible.value = true;
}
async function save() {
  if (!form.name || !form.zhanghu) return ElMessage.warning("请填写店铺名称和账号");
  saving.value = true;
  try {
    const { msg } = await api.post("/home/Yushop/save", form);
    ElMessage.success(msg || "保存成功");
    editVisible.value = false;
    load();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
async function toggleShow(row) {
  try {
    const { data } = await api.post(`/home/Yushop/status/${row.id}`);
    row.is_show = data.is_show;
    ElMessage.success(data.is_show ? "已显示" : "已隐藏");
  } catch (e) { ElMessage.error(e.message); }
}
async function remove(row) {
  try {
    await ElMessageBox.confirm(`确定删除店铺「${row.name}」吗？删除后不可恢复。`, "提示", { type: "warning" });
    const { msg } = await api.post(`/home/Yushop/delete/${row.id}`);
    ElMessage.success(msg || "删除成功");
    load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}

const scanVisible = ref(false);
const scanLoading = ref(false);
const scanAccount = ref("");
async function mockScan() {
  if (!scanAccount.value) return ElMessage.warning("请填写新店铺账号");
  scanLoading.value = true;
  try {
    const { data } = await api.post("/home/Yushop/scan_login");
    await api.post("/home/Yushop/save", { name: "扫码绑定店铺", zhanghu: scanAccount.value.trim(), fish_shop: "L1", is_show: 1, remark: "扫码登录绑定（二维码 " + data.qr_code + "）" });
    ElMessage.success("绑定成功");
    scanVisible.value = false;
    scanAccount.value = "";
    load();
  } catch (e) { ElMessage.error(e.message); } finally { scanLoading.value = false; }
}

onMounted(load);
</script>

<style scoped>
.flat-tabs :deep(.el-tabs__header) { margin-bottom: 0; }
.flat-tabs :deep(.el-tabs__nav-wrap::after) { display: none; }
.expand-box { padding: 6px 20px 6px 48px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px 24px; color: #374151; font-size: 13px; }
.status { display: inline-flex; align-items: center; gap: 5px; font-size: 13px; }
.status.on { color: #16a34a; } .status.off { color: #9ca3af; }
.scan-box { display: flex; flex-direction: column; align-items: center; gap: 12px; }
.qr { width: 150px; height: 150px; border: 1px dashed #c7d2e5; border-radius: 12px; display: flex; align-items: center; justify-content: center; color: #94a3b8; background: #f8fafc; }
</style>

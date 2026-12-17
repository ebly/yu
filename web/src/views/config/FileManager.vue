<template>
  <div class="pc-page">
    <div class="pc-card">
      <div class="flex-between" style="flex-wrap: wrap; gap: 12px">
        <div class="flex" style="flex-wrap: wrap">
          <el-button v-for="c in cats" :key="c.id" :type="q.pid === c.id ? 'primary' : 'default'" :plain="q.pid !== c.id" size="small" @click="switchCat(c.id)">
            {{ c.name }}（{{ c.file_count }}）
          </el-button>
          <el-button size="small" plain @click="addFolder"><el-icon><FolderAdd /></el-icon> 新建分组</el-button>
        </div>
        <div class="flex">
          <el-input v-model="q.real_name" placeholder="搜索文件名称" clearable style="width: 220px" @keyup.enter="search" @clear="search" />
          <el-upload :show-file-list="false" :http-request="doUpload" multiple accept="*/*">
            <el-button type="primary"><el-icon><Upload /></el-icon> 上传文件</el-button>
          </el-upload>
        </div>
      </div>
    </div>

    <div class="pc-card">
      <div class="tab-head mb12">
        <h3 class="pc-title" style="margin: 0"><i class="bar"></i>文件列表</h3>
        <span class="muted">共 {{ total }} 个文件</span>
      </div>
      <div v-loading="loading" class="file-grid">
        <div v-for="f in list" :key="f.id" class="file-card">
          <div class="file-preview">
            <img v-if="isImg(f)" :src="f.url" :alt="f.name" @error="(e) => (e.target.style.display = 'none')" />
            <el-icon v-else :size="38"><Document /></el-icon>
            <el-tag size="small" class="file-ext">{{ (f.ext || "file").toUpperCase() }}</el-tag>
          </div>
          <div class="file-meta">
            <div class="file-name ellipsis" :title="f.name">{{ f.name }}</div>
            <div class="muted text-xs">{{ formatSize(f.size) }} · {{ f.add_time?.slice(0, 10) }}</div>
          </div>
          <div class="file-ops">
            <el-button link type="primary" size="small" @click="copyUrl(f)">复制地址</el-button>
            <el-button link type="primary" size="small" @click="openRename(f)">重命名</el-button>
            <el-button link type="danger" size="small" @click="remove(f)">删除</el-button>
          </div>
        </div>
        <el-empty v-if="!list.length && !loading" description="暂无文件" style="grid-column: 1 / -1" />
      </div>
      <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" :page-sizes="[8, 16, 32, 60]" @change="load" />
    </div>

    <el-dialog v-model="renameVisible" title="重命名" width="400px" align-center>
      <el-input v-model="renameVal" placeholder="请输入新的文件名称" />
      <template #footer><el-button @click="renameVisible = false">取消</el-button><el-button type="primary" @click="saveRename">保存</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api, getToken } from "../../api.js";
import TablePager from "../../components/TablePager.vue";

const cats = ref([]);
const q = reactive({ pid: 0, real_name: "", page: 1, limit: 8 });
const list = ref([]);
const total = ref(0);
const loading = ref(false);

function isImg(f) { return ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"].includes(String(f.ext || "").toLowerCase()); }
function formatSize(n) { n = Number(n || 0); if (n < 1024) return n + " B"; if (n < 1048576) return (n / 1024).toFixed(1) + " KB"; return (n / 1048576).toFixed(2) + " MB"; }

async function loadCats() {
  try { const { data } = await api.get("/file/category", { all: 1 }); cats.value = data || []; } catch (e) { /* ignore */ }
}
async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/file/file", { pid: q.pid || "", real_name: q.real_name, page: q.page, limit: q.limit });
    list.value = data.list || [];
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function switchCat(id) { q.pid = id; search(); }

async function doUpload({ file }) {
  const fd = new FormData();
  fd.append("file", file);
  try {
    const { data } = await api.upload("/upload", fd);
    for (const it of data) {
      await api.post("/file/createFile", { pid: q.pid || 1, name: it.name.replace(/\.[^.]+$/, ""), real_name: it.name, url: it.url, ext: it.ext, size: it.size });
    }
    ElMessage.success("上传成功");
    loadCats(); load();
  } catch (e) { ElMessage.error(e.message); }
}
async function addFolder() {
  try {
    const { value } = await ElMessageBox.prompt("请输入新分组名称", "新建分组", { confirmButtonText: "创建", cancelButtonText: "取消" });
    if (!value) return;
    await api.post("/file/createFolder", { name: value });
    ElMessage.success("创建成功");
    loadCats();
  } catch (e) { if (e !== "cancel" && e !== "close") ElMessage.error(e.message || "操作取消"); }
}
async function copyUrl(f) {
  try { await navigator.clipboard.writeText(location.origin + f.url); ElMessage.success("地址已复制：" + f.url); }
  catch (e) { ElMessage.info(f.url); }
}
const renameVisible = ref(false);
const renameVal = ref("");
const renameId = ref(0);
function openRename(f) { renameId.value = f.id; renameVal.value = f.name; renameVisible.value = true; }
async function saveRename() {
  if (!renameVal.value.trim()) return ElMessage.warning("请输入文件名称");
  try { await api.post("/file/rename", { id: renameId.value, name: renameVal.value.trim() }); ElMessage.success("重命名成功"); renameVisible.value = false; load(); }
  catch (e) { ElMessage.error(e.message); }
}
async function remove(f) {
  try {
    await ElMessageBox.confirm(`确定删除文件「${f.name}」吗？`, "提示", { type: "warning" });
    await api.post(`/file/delete/${f.id}`);
    ElMessage.success("删除成功");
    loadCats(); load();
  } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
}
onMounted(() => { loadCats(); load(); });
</script>

<style scoped>
.file-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 14px; }
.file-card { border: 1px solid #eef1f6; border-radius: 12px; overflow: hidden; background: #fff; transition: box-shadow 0.15s; }
.file-card:hover { box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08); }
.file-preview { position: relative; height: 120px; background: #f6f8fc; display: flex; align-items: center; justify-content: center; color: #9ab0d6; overflow: hidden; }
.file-preview img { width: 100%; height: 100%; object-fit: cover; }
.file-ext { position: absolute; left: 8px; top: 8px; }
.file-meta { padding: 10px 12px 4px; }
.file-name { font-weight: 600; font-size: 13px; }
.file-ops { display: flex; align-items: center; gap: 2px; padding: 4px 8px 8px; flex-wrap: wrap; }
</style>

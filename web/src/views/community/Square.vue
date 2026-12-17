<template>
  <div class="pc-page square">
    <!-- 顶部栏 -->
    <div class="sq-head">
      <div class="sq-brand">
        <div class="sq-logo"><el-icon :size="20"><ChatLineSquare /></el-icon></div>
        <b>社区广场</b>
      </div>
      <el-input v-model="q.keyword" class="sq-search" placeholder="搜索帖子、资源、货源..." clearable @keyup.enter="search" @clear="search">
        <template #prefix><el-icon><Search /></el-icon></template>
      </el-input>
      <div class="sq-actions">
        <el-button type="primary" round @click="openPublish()"><el-icon><EditPen /></el-icon> 发布帖子</el-button>
        <el-button round plain @click="myVisible = true">我的帖子</el-button>
        <el-button round plain @click="collectVisible = true">收藏</el-button>
        <el-badge :value="unread.length" :hidden="!unread.length" class="msg-badge">
          <el-button round plain @click="msgVisible = true">消息</el-button>
        </el-badge>
      </div>
    </div>

    <!-- 分类栏 -->
    <div class="sq-cats">
      <div v-for="c in cats" :key="c.id" class="cat" :class="{ active: q.category_id === c.id }" @click="switchCat(c.id)">
        <el-icon><component :is="iconMap[c.icon] || Grid" /></el-icon>
        <span>{{ c.name }}</span>
      </div>
    </div>

    <!-- 欢迎横幅 -->
    <div class="welcome">
      <div class="welcome-inner">
        <span class="w-tag">推荐</span>
        <h2>欢迎您的到来！</h2>
        <p>社区广场是大家交流经验、发布供需信息的公共板块，开放资源广场、卡卷货源、货源求购、资源出售四大分区。请遵守社区规范，文明交流，共同维护干净、诚信的交流环境。</p>
      </div>
    </div>

    <!-- 帖子列表 -->
    <div v-loading="loading" class="post-list">
      <div v-for="p in list" :key="p.id" class="post-card">
        <div class="post-top">
          <span v-if="p.is_top" class="pin"><el-icon><Top /></el-icon> 置顶</span>
          <span class="cat-tag">{{ catName(p.category_id) }}</span>
          <span class="spacer"></span>
          <el-dropdown trigger="click" @command="(c) => onPostCommand(c, p)">
            <span class="more"><el-icon><MoreFilled /></el-icon></span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="edit">编辑帖子</el-dropdown-item>
                <el-dropdown-item command="toggle">{{ p.is_public ? "设为私密" : "设为公开" }}</el-dropdown-item>
                <el-dropdown-item command="delete" divided>删除帖子</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
        <div class="post-main" @click="openDetail(p)">
          <div class="post-body">
            <div class="post-author">
              <span class="avatar">{{ (p.author || "社").slice(0, 1) }}</span>
              <b>{{ p.author }}</b>
              <span class="muted text-xs">{{ p.created_at }}</span>
            </div>
            <h3 class="post-title">{{ p.title }}</h3>
            <p class="post-excerpt">{{ p.content }}</p>
            <div class="post-tags">
              <span v-for="t in p.tags" :key="t" class="hash">{{ t }}</span>
            </div>
          </div>
          <div v-if="p.pic" class="post-thumb"><img :src="p.pic" alt="" /></div>
        </div>
        <div class="post-foot">
          <span class="stat" :title="'浏览'"><el-icon><View /></el-icon> {{ p.views }}</span>
          <span class="stat" :class="{ on: p.liked }" @click="toggleLike(p)"><el-icon><Star /></el-icon> {{ p.likes }}</span>
          <span class="stat" :class="{ on: p.collectedFlag }" @click="toggleCollect(p)"><el-icon><CollectionTag /></el-icon> {{ p.collects }}</span>
          <span class="stat" @click="openDetail(p)"><el-icon><ChatDotRound /></el-icon> {{ p.comments_count }}</span>
          <span class="spacer"></span>
          <el-button text size="small" @click="openDetail(p)">查看详情</el-button>
        </div>
      </div>
      <el-empty v-if="!list.length && !loading" description="暂无帖子，快来发布第一条吧" />
    </div>
    <TablePager :total="total" v-model:page="q.page" v-model:limit="q.limit" :page-sizes="[10, 20]" @change="load" />

    <!-- 详情 -->
    <el-dialog v-model="detailVisible" :title="detail?.title || '帖子详情'" width="700px" top="6vh">
      <template v-if="detail">
        <div class="post-author mb12">
          <span class="avatar">{{ (detail.author || "社").slice(0, 1) }}</span>
          <b>{{ detail.author }}</b>
          <span class="muted text-xs">{{ detail.created_at }} · {{ catName(detail.category_id) }}</span>
        </div>
        <div class="detail-content">{{ detail.content }}</div>
        <div class="post-tags mt12"><span v-for="t in detail.tags" :key="t" class="hash">{{ t }}</span></div>
        <div class="detail-ops">
          <el-button round size="small" :type="detail.liked ? 'primary' : 'default'" @click="toggleLike(detail, true)"><el-icon><Star /></el-icon> 点赞 {{ detail.likes }}</el-button>
          <el-button round size="small" :type="detail.collectedFlag ? 'primary' : 'default'" @click="toggleCollect(detail, true)"><el-icon><CollectionTag /></el-icon> 收藏 {{ detail.collects }}</el-button>
        </div>
        <el-divider content-position="left">评论（{{ comments.length }}）</el-divider>
        <div v-if="!comments.length" class="muted" style="padding: 6px 0 12px">还没有评论，来说两句吧</div>
        <div v-for="c in comments" :key="c.id" class="comment-item">
          <span class="avatar sm">{{ (c.author || "客").slice(0, 1) }}</span>
          <div class="grow">
            <div class="flex-between">
              <b class="text-xs">{{ c.author }}</b>
              <span class="muted text-xs">{{ c.created_at }}</span>
            </div>
            <div class="comment-text">{{ c.content }}</div>
          </div>
          <el-button link type="danger" size="small" @click="removeComment(c)">删除</el-button>
        </div>
        <div class="comment-box">
          <el-input v-model="commentText" type="textarea" :rows="2" maxlength="300" placeholder="写下你的评论..." />
          <el-button type="primary" :loading="commenting" @click="sendComment">发表评论</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 发布 / 编辑 -->
    <el-dialog v-model="pubVisible" :title="pubForm.id ? '编辑帖子' : '发布帖子'" width="600px" align-center>
      <el-form label-width="76px">
        <el-form-item label="板块">
          <el-select v-model="pubForm.category_id" style="width: 100%">
            <el-option v-for="c in cats.filter((x) => x.id > 1)" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="标题" required><el-input v-model="pubForm.title" maxlength="60" show-word-limit placeholder="好标题更容易获得关注" /></el-form-item>
        <el-form-item label="内容" required><el-input v-model="pubForm.content" type="textarea" :rows="6" maxlength="2000" show-word-limit placeholder="支持换行，请文明发言" /></el-form-item>
        <el-form-item label="标签"><el-input v-model="pubForm.tagsText" placeholder="用空格或逗号分隔，如：#经验分享 #自动发货" /></el-form-item>
        <el-form-item label="公开"><el-switch v-model="pubForm.is_public" :active-value="1" :inactive-value="0" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="pubVisible = false">取消</el-button>
        <el-button type="primary" :loading="publishing" @click="publish">发布</el-button>
      </template>
    </el-dialog>

    <!-- 我的帖子 / 收藏 / 消息 -->
    <el-drawer v-model="myVisible" title="我的帖子" size="460px">
      <div v-for="p in myPosts" :key="p.id" class="mini-post" @click="myVisible = false; openDetail(p)">
        <div class="flex-between"><b>{{ p.title }}</b><span class="muted text-xs">{{ p.created_at?.slice(0, 10) }}</span></div>
        <div class="muted text-xs mt8">{{ p.is_public ? "公开" : "私密" }} · {{ p.views }} 浏览 · {{ p.likes }} 赞 · {{ p.comments_count }} 评论</div>
      </div>
      <el-empty v-if="!myPosts.length" description="还没有发布过帖子" />
    </el-drawer>
    <el-drawer v-model="collectVisible" title="我的收藏" size="460px">
      <div v-for="p in collectedPosts" :key="p.id" class="mini-post" @click="collectVisible = false; openDetail(p)">
        <div class="flex-between"><b>{{ p.title }}</b><span class="muted text-xs">{{ p.collects }} 收藏</span></div>
        <div class="muted text-xs mt8 ellipsis">{{ p.content }}</div>
      </div>
      <el-empty v-if="!collectedPosts.length" description="还没有收藏帖子" />
    </el-drawer>
    <el-drawer v-model="msgVisible" title="消息通知" size="420px">
      <div class="flex-between mb12">
        <span class="muted">未读 {{ unread.length }} 条</span>
        <el-button size="small" :disabled="!unread.length" @click="readAll">全部已读</el-button>
      </div>
      <div v-for="n in notices" :key="n.id" class="mini-post" :class="{ unread: !n.is_read }">
        <div>{{ n.content }}</div>
        <div class="muted text-xs mt8">{{ n.created_at }}</div>
      </div>
      <el-empty v-if="!notices.length" description="暂无消息" />
    </el-drawer>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { api } from "../../api.js";
import TablePager from "../../components/TablePager.vue";

const iconMap = { Grid: "Grid", Shop: "Shop", Ticket: "Ticket", Search: "Search", Sell: "Sell" };
const cats = ref([]);
const q = reactive({ category_id: 1, keyword: "", page: 1, limit: 10 });
const list = ref([]);
const total = ref(0);
const loading = ref(false);
const unread = ref([]);
const notices = ref([]);
const myPosts = ref([]);
const collectedPosts = ref([]);
const myVisible = ref(false);
const collectVisible = ref(false);
const msgVisible = ref(false);

function catName(id) { return cats.value.find((c) => c.id === id)?.name || "综合"; }
function normalize(p) { return { ...p, liked: !!p.liked, collectedFlag: !!p.collectedFlag }; }

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/community/square/posts", q);
    list.value = (data.list || []).map(normalize);
    total.value = data.count || 0;
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
function search() { q.page = 1; load(); }
function switchCat(id) { q.category_id = id; search(); }
async function loadSide() {
  try {
    const [u, n, m, c] = await Promise.all([
      api.get("/community/square/notice_unread"), api.get("/community/square/notice"),
      api.get("/community/square/my_posts"), api.get("/community/square/my_collects"),
    ]);
    unread.value = u.data.list || [];
    notices.value = n.data || [];
    myPosts.value = m.data.list || [];
    collectedPosts.value = c.data.list || [];
  } catch (e) { /* ignore */ }
}
async function readAll() {
  try { await api.post("/community/square/notice_read_all"); ElMessage.success("已全部标为已读"); loadSide(); }
  catch (e) { ElMessage.error(e.message); }
}

/* 点赞 / 收藏 */
async function toggleLike(p, refreshDetail) {
  try {
    const { data } = await api.post("/community/square/like", { id: p.id, cancel: p.liked });
    p.liked = data.liked; p.likes = data.likes;
    if (refreshDetail) Object.assign(detail.value, { liked: data.liked, likes: data.likes });
    const inList = list.value.find((x) => x.id === p.id);
    if (inList) { inList.liked = data.liked; inList.likes = data.likes; }
  } catch (e) { ElMessage.error(e.message); }
}
async function toggleCollect(p, refreshDetail) {
  try {
    const { data } = await api.post("/community/square/collect", { id: p.id, cancel: p.collectedFlag });
    p.collectedFlag = data.collected; p.collects = data.collects;
    if (refreshDetail) Object.assign(detail.value, { collectedFlag: data.collected, collects: data.collects });
    const inList = list.value.find((x) => x.id === p.id);
    if (inList) { inList.collectedFlag = data.collected; inList.collects = data.collects; }
    ElMessage.success(data.collected ? "已收藏" : "已取消收藏");
  } catch (e) { ElMessage.error(e.message); }
}

/* 详情与评论 */
const detailVisible = ref(false);
const detail = ref(null);
const comments = ref([]);
const commentText = ref("");
const commenting = ref(false);
async function openDetail(p) {
  try {
    const { data } = await api.get(`/community/square/posts/detail/${p.id}`);
    detail.value = normalize(data);
    comments.value = data.comments || [];
    detailVisible.value = true;
  } catch (e) { ElMessage.error(e.message); }
}
async function sendComment() {
  if (!commentText.value.trim()) return ElMessage.warning("请填写评论内容");
  commenting.value = true;
  try {
    await api.post("/community/square/comment", { post_id: detail.value.id, content: commentText.value.trim() });
    ElMessage.success("评论成功");
    commentText.value = "";
    const { data } = await api.get(`/community/square/posts/detail/${detail.value.id}`);
    detail.value = normalize(data);
    comments.value = data.comments || [];
    load();
  } catch (e) { ElMessage.error(e.message); } finally { commenting.value = false; }
}
async function removeComment(c) {
  try {
    await api.post("/community/square/comment/delete", { id: c.id });
    ElMessage.success("评论已删除");
    const { data } = await api.get(`/community/square/posts/detail/${detail.value.id}`);
    comments.value = data.comments || [];
    detail.value = normalize(data);
    load();
  } catch (e) { ElMessage.error(e.message); }
}

/* 发布 / 编辑 */
const pubVisible = ref(false);
const publishing = ref(false);
const pubForm = reactive({ id: 0, category_id: 2, title: "", content: "", tagsText: "", is_public: 1 });
function openPublish(p) {
  if (p) {
    Object.assign(pubForm, { id: p.id, category_id: p.category_id, title: p.title, content: p.content, tagsText: (p.tags || []).join(" "), is_public: p.is_public });
  } else {
    Object.assign(pubForm, { id: 0, category_id: q.category_id > 1 ? q.category_id : 2, title: "", content: "", tagsText: "", is_public: 1 });
  }
  pubVisible.value = true;
}
async function publish() {
  if (!pubForm.title.trim()) return ElMessage.warning("请填写帖子标题");
  if (!pubForm.content.trim()) return ElMessage.warning("请填写帖子内容");
  publishing.value = true;
  try {
    const tags = pubForm.tagsText.split(/[\s,，]+/).map((s) => s.trim()).filter(Boolean);
    const payload = { id: pubForm.id || undefined, category_id: pubForm.category_id, title: pubForm.title.trim(), content: pubForm.content.trim(), tags, is_public: pubForm.is_public };
    const { msg } = await api.post(pubForm.id ? "/community/square/posts/update/" + pubForm.id : "/community/square/posts/save", pubForm.id ? payload : { ...payload, id: undefined });
    ElMessage.success(msg || "发布成功");
    pubVisible.value = false;
    load(); loadSide();
  } catch (e) { ElMessage.error(e.message); } finally { publishing.value = false; }
}
async function onPostCommand(cmd, p) {
  if (cmd === "edit") return openPublish(p);
  if (cmd === "toggle") {
    try { await api.post("/community/square/toggle_public", { id: p.id }); ElMessage.success("操作成功"); load(); loadSide(); }
    catch (e) { ElMessage.error(e.message); }
    return;
  }
  if (cmd === "delete") {
    try {
      await ElMessageBox.confirm(`确定删除帖子「${p.title}」吗？`, "删除帖子", { type: "warning" });
      await api.post("/community/square/posts/delete", { id: p.id });
      ElMessage.success("删除成功");
      load(); loadSide();
    } catch (e) { if (e !== "cancel") ElMessage.error(e.message || "操作取消"); }
  }
}

onMounted(async () => {
  try {
    const { data } = await api.get("/community/square/category");
    cats.value = data || [];
  } catch (e) { /* ignore */ }
  load();
  loadSide();
});
</script>

<style scoped>
.square { gap: 12px; }
.sq-head { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; background: #fff; border-radius: 12px; padding: 12px 16px; box-shadow: 0 1px 6px rgba(17, 24, 39, 0.04); }
.sq-brand { display: flex; align-items: center; gap: 8px; font-size: 16px; }
.sq-logo { width: 32px; height: 32px; border-radius: 9px; background: var(--el-color-primary); color: #fff; display: flex; align-items: center; justify-content: center; }
.sq-search { flex: 1; min-width: 200px; max-width: 420px; }
.sq-search :deep(.el-input__wrapper) { border-radius: 20px; background: #f4f6fa; box-shadow: none; }
.sq-actions { display: flex; align-items: center; gap: 8px; margin-left: auto; flex-wrap: wrap; }
.sq-cats { display: flex; gap: 8px; flex-wrap: wrap; background: #fff; border-radius: 12px; padding: 10px 14px; box-shadow: 0 1px 6px rgba(17, 24, 39, 0.04); }
.cat { display: inline-flex; align-items: center; gap: 6px; padding: 7px 16px; border-radius: 8px; cursor: pointer; color: #4b5563; font-size: 14px; }
.cat:hover { background: #f4f6fa; }
.cat.active { background: var(--el-color-primary-light-9); color: var(--el-color-primary); font-weight: 600; }

.welcome { border-radius: 14px; overflow: hidden; background: linear-gradient(115deg, #1e2a4a 0%, #3b3f7a 40%, #b06a5a 100%); color: #fff; padding: 34px 30px; position: relative; }
.welcome::after { content: ""; position: absolute; inset: 0; background: radial-gradient(420px 160px at 82% 35%, rgba(255, 190, 120, 0.5), transparent 70%); pointer-events: none; }
.welcome-inner { position: relative; z-index: 1; max-width: 640px; }
.w-tag { display: inline-block; font-size: 11px; background: rgba(255, 255, 255, 0.2); padding: 2px 10px; border-radius: 10px; margin-bottom: 10px; }
.welcome h2 { margin: 0 0 8px; font-size: 24px; letter-spacing: 1px; }
.welcome p { margin: 0; font-size: 13px; line-height: 1.8; opacity: 0.88; }

.post-list { display: flex; flex-direction: column; gap: 12px; }
.post-card { background: #fff; border-radius: 12px; padding: 14px 18px 10px; box-shadow: 0 1px 6px rgba(17, 24, 39, 0.04); }
.post-top { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.pin { display: inline-flex; align-items: center; gap: 3px; font-size: 11px; color: #fff; background: #ef4444; border-radius: 10px; padding: 2px 9px; }
.cat-tag { font-size: 12px; color: var(--el-color-primary); background: var(--el-color-primary-light-9); padding: 2px 10px; border-radius: 10px; }
.spacer { flex: 1; }
.more { cursor: pointer; color: #9ca3af; padding: 4px; border-radius: 6px; }
.more:hover { background: #f4f6fa; color: #4b5563; }
.post-main { display: flex; gap: 16px; cursor: pointer; }
.post-body { flex: 1; min-width: 0; }
.post-author { display: flex; align-items: center; gap: 8px; font-size: 13px; }
.avatar { width: 26px; height: 26px; border-radius: 50%; background: linear-gradient(135deg, #5b7cfa, #8aa0ff); color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 600; flex: none; }
.avatar.sm { width: 22px; height: 22px; font-size: 11px; }
.post-title { margin: 8px 0 6px; font-size: 17px; color: #111827; }
.post-main:hover .post-title { color: var(--el-color-primary); }
.post-excerpt { margin: 0; color: #4b5563; font-size: 13.5px; line-height: 1.75; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: pre-line; }
.post-tags { margin-top: 8px; display: flex; gap: 6px; flex-wrap: wrap; }
.hash { font-size: 12px; color: var(--el-color-primary); background: #f2f6ff; padding: 1px 8px; border-radius: 10px; }
.post-thumb { width: 112px; height: 84px; border-radius: 10px; overflow: hidden; flex: none; background: linear-gradient(135deg, #dfe9ff, #f1e8ff); display: flex; align-items: center; justify-content: center; color: #8ba1cf; }
.post-thumb img { width: 100%; height: 100%; object-fit: cover; }
.post-foot { display: flex; align-items: center; gap: 18px; margin-top: 10px; padding-top: 8px; border-top: 1px solid #f3f5f9; }
.stat { display: inline-flex; align-items: center; gap: 4px; color: #6b7280; font-size: 13px; cursor: pointer; user-select: none; }
.stat:hover { color: var(--el-color-primary); }
.stat.on { color: #f59e0b; }

.detail-content { white-space: pre-wrap; line-height: 1.95; color: #1f2937; font-size: 14px; }
.detail-ops { display: flex; gap: 10px; margin-top: 14px; }
.comment-item { display: flex; gap: 10px; padding: 10px 0; border-bottom: 1px dashed #eef1f6; align-items: flex-start; }
.comment-text { margin-top: 4px; color: #374151; font-size: 13.5px; line-height: 1.65; }
.comment-box { display: flex; gap: 10px; align-items: flex-end; margin-top: 14px; }
.comment-box .el-textarea { flex: 1; }
.mini-post { padding: 12px; border-radius: 10px; border: 1px solid #eef1f6; margin-bottom: 10px; cursor: pointer; }
.mini-post:hover { background: #f7f9fd; }
.mini-post.unread { border-left: 3px solid var(--el-color-primary); cursor: default; }
@media (max-width: 760px) { .sq-actions { margin-left: 0; } .post-thumb { display: none; } }
</style>

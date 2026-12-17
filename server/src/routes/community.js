import express from "express";
import { all, get, run, addLog } from "../db.js";
import { ok, fail, paginate, nowStr, safeJson } from "../util.js";
import { requireAuth } from "../auth.js";

const router = express.Router();
router.use(requireAuth);

function postOut(p) {
  const tags = safeJson(p.images, []);
  return { ...p, tags, images: [], user: { nickname: p.author, avatar: p.author_avatar }, comment_count: p.comments_count };
}

/* 板块分类 */
router.get("/community/square/category", (req, res) => {
  ok(res, all("SELECT * FROM community_categories ORDER BY sort ASC, id ASC"));
});

/* 未读消息 */
router.get("/community/square/notice_unread", (req, res) => {
  const list = all("SELECT * FROM community_notices WHERE is_read = 0 ORDER BY created_at DESC LIMIT 20");
  ok(res, { count: list.length, list });
});
router.post("/community/square/notice_read_all", (req, res) => {
  run("UPDATE community_notices SET is_read = 1");
  ok(res, null, "已全部标为已读");
});
router.get("/community/square/notice", (req, res) => {
  ok(res, all("SELECT * FROM community_notices ORDER BY created_at DESC LIMIT 50"));
});

/* 帖子列表 */
router.get("/community/square/posts", (req, res) => {
  const q = req.query;
  const { page, limit, offset } = paginate(q, 10);
  const where = ["is_public = 1"];
  const params = [];
  if (q.category_id && Number(q.category_id) > 1) {
    where.push("category_id = ?");
    params.push(Number(q.category_id));
  }
  if (q.keyword || q.kw) {
    where.push("(title LIKE ? OR content LIKE ? OR author LIKE ?)");
    const kw = `%${q.keyword || q.kw}%`;
    params.push(kw, kw, kw);
  }
  if (q.mine === "1" || q.mine === "true") {
    where.push("author = ?");
    params.push("管理员");
  }
  if (q.collected === "1" || q.collected === "true") {
    where.push("collects > 0");
  }
  if (q.user) {
    where.push("author = ?");
    params.push(q.user);
  }
  const w = "WHERE " + where.join(" AND ");
  const count = get(`SELECT COUNT(*) AS c FROM community_posts ${w}`, params).c;
  const list = all(`SELECT * FROM community_posts ${w} ORDER BY is_top DESC, created_at DESC LIMIT ? OFFSET ?`, [...params, limit, offset]).map(postOut);
  ok(res, { list, count, page, limit });
});

/* 推荐 / 置顶帖 */
router.get("/community/square/recommend", (req, res) => {
  const list = all("SELECT * FROM community_posts WHERE is_public = 1 ORDER BY is_top DESC, likes DESC LIMIT 5").map(postOut);
  ok(res, list);
});

/* 帖子详情 */
router.get("/community/square/posts/detail/:id", (req, res) => {
  const p = get("SELECT * FROM community_posts WHERE id = ?", [Number(req.params.id)]);
  if (!p) return fail(res, "帖子不存在", 404);
  run("UPDATE community_posts SET views = views + 1 WHERE id = ?", [p.id]);
  const comments = all("SELECT * FROM community_comments WHERE post_id = ? ORDER BY id ASC", [p.id]);
  ok(res, { ...postOut(p), comments });
});

/* 发帖 / 编辑 */
router.post("/community/square/posts/save", (req, res) => {
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) return fail(res, "请填写帖子标题");
  if (!b.content || !String(b.content).trim()) return fail(res, "请填写帖子内容");
  const now = nowStr();
  const tags = JSON.stringify(Array.isArray(b.tags) ? b.tags.map((t) => (String(t).startsWith("#") ? t : "#" + t)) : []);
  if (b.id) {
    const old = get("SELECT * FROM community_posts WHERE id = ?", [Number(b.id)]);
    if (!old) return fail(res, "帖子不存在", 404);
    run("UPDATE community_posts SET title = ?, content = ?, category_id = ?, images = ?, is_public = ?, updated_at = ? WHERE id = ?", [
      b.title, b.content, Number(b.category_id || old.category_id), tags, b.is_public == null ? old.is_public : Number(b.is_public), now, old.id,
    ]);
    return ok(res, { id: old.id }, "修改成功");
  }
  const r = run(
    "INSERT INTO community_posts(category_id, author, author_avatar, title, content, images, is_top, is_public, likes, collects, comments_count, views, created_at, updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
    [Number(b.category_id || 1), req.user.nickname || req.user.account, "", b.title, b.content, tags, b.is_top ? 1 : 0, b.is_public == null ? 1 : Number(b.is_public), 0, 0, 0, 0, now, now]
  );
  addLog("社区广场", `发布帖子「${b.title}」`, "info", req.user.account);
  ok(res, { id: r.lastInsertRowid }, "发布成功");
});
router.post("/community/square/posts/update/:id", (req, res) => {
  const p = get("SELECT * FROM community_posts WHERE id = ?", [Number(req.params.id)]);
  if (!p) return fail(res, "帖子不存在", 404);
  const b = req.body || {};
  run("UPDATE community_posts SET title = ?, content = ?, category_id = ?, is_public = ?, updated_at = ? WHERE id = ?", [
    b.title != null ? b.title : p.title, b.content != null ? b.content : p.content,
    b.category_id != null ? Number(b.category_id) : p.category_id, b.is_public != null ? Number(b.is_public) : p.is_public, nowStr(), p.id,
  ]);
  ok(res, null, "更新成功");
});
router.post("/community/square/posts/delete", (req, res) => {
  const id = Number((req.body && req.body.id) || 0);
  const p = get("SELECT * FROM community_posts WHERE id = ?", [id]);
  if (!p) return fail(res, "帖子不存在", 404);
  run("DELETE FROM community_posts WHERE id = ?", [id]);
  run("DELETE FROM community_comments WHERE post_id = ?", [id]);
  addLog("社区广场", `删除帖子「${p.title}」`, "warning", req.user.account);
  ok(res, null, "删除成功");
});
router.post("/community/square/toggle_public", (req, res) => {
  const p = get("SELECT * FROM community_posts WHERE id = ?", [Number((req.body && req.body.id) || 0)]);
  if (!p) return fail(res, "帖子不存在", 404);
  run("UPDATE community_posts SET is_public = ? WHERE id = ?", [p.is_public ? 0 : 1, p.id]);
  ok(res, { is_public: p.is_public ? 0 : 1 });
});

/* 点赞 / 收藏 */
router.post("/community/square/like", (req, res) => {
  const p = get("SELECT * FROM community_posts WHERE id = ?", [Number((req.body && req.body.id) || 0)]);
  if (!p) return fail(res, "帖子不存在", 404);
  const liked = !(req.body && req.body.cancel);
  run("UPDATE community_posts SET likes = MAX(0, likes + ?) WHERE id = ?", [liked ? 1 : -1, p.id]);
  ok(res, { likes: Math.max(0, p.likes + (liked ? 1 : -1)), liked });
});
router.post("/community/square/collect", (req, res) => {
  const p = get("SELECT * FROM community_posts WHERE id = ?", [Number((req.body && req.body.id) || 0)]);
  if (!p) return fail(res, "帖子不存在", 404);
  const collected = !(req.body && req.body.cancel);
  run("UPDATE community_posts SET collects = MAX(0, collects + ?) WHERE id = ?", [collected ? 1 : -1, p.id]);
  ok(res, { collects: Math.max(0, p.collects + (collected ? 1 : -1)), collected });
});

/* 评论 */
router.post("/community/square/comment", (req, res) => {
  const b = req.body || {};
  const p = get("SELECT * FROM community_posts WHERE id = ?", [Number(b.post_id || b.id || 0)]);
  if (!p) return fail(res, "帖子不存在", 404);
  if (!b.content || !String(b.content).trim()) return fail(res, "请填写评论内容");
  const r = run("INSERT INTO community_comments(post_id, author, content, likes, created_at) VALUES(?,?,?,?,?)", [
    p.id, req.user.nickname || req.user.account, String(b.content).slice(0, 500), 0, nowStr(),
  ]);
  run("UPDATE community_posts SET comments_count = comments_count + 1 WHERE id = ?", [p.id]);
  if (b.reply_to) {
    run("INSERT INTO community_notices(user, content, post_id, is_read, created_at) VALUES(?,?,?,?,?)", [b.reply_to, `管理员回复了你的评论：${String(b.content).slice(0, 60)}`, p.id, 0, nowStr()]);
  }
  ok(res, { id: r.lastInsertRowid }, "评论成功");
});
router.post("/community/square/comment/save", (req, res) => {
  const { id, content } = req.body || {};
  if (!id || !content) return fail(res, "参数不完整");
  run("UPDATE community_comments SET content = ? WHERE id = ?", [String(content).slice(0, 500), Number(id)]);
  ok(res, null, "已更新");
});
router.post("/community/square/comment/delete", (req, res) => {
  const id = Number((req.body && req.body.id) || 0);
  const c = get("SELECT * FROM community_comments WHERE id = ?", [id]);
  if (!c) return fail(res, "评论不存在", 404);
  run("DELETE FROM community_comments WHERE id = ?", [id]);
  run("UPDATE community_posts SET comments_count = MAX(0, comments_count - 1) WHERE id = ?", [c.post_id]);
  ok(res, null, "删除成功");
});
router.post("/community/square/comment_like", (req, res) => {
  const c = get("SELECT * FROM community_comments WHERE id = ?", [Number((req.body && req.body.id) || 0)]);
  if (!c) return fail(res, "评论不存在", 404);
  const liked = !(req.body && req.body.cancel);
  run("UPDATE community_comments SET likes = MAX(0, likes + ?) WHERE id = ?", [liked ? 1 : -1, c.id]);
  ok(res, { likes: Math.max(0, c.likes + (liked ? 1 : -1)), liked });
});
router.post("/community/square/report", (req, res) => {
  addLog("社区广场", `举报帖子 #${(req.body && req.body.id) || ""}：${(req.body && req.body.reason) || "未填写原因"}`, "warning", req.user.account);
  ok(res, null, "举报已提交，感谢反馈");
});

/* 我的帖子 / 我的收藏 */
router.get("/community/square/my_posts", (req, res) => {
  const list = all("SELECT * FROM community_posts WHERE author = ? ORDER BY created_at DESC", [req.user.nickname || req.user.account]).map(postOut);
  ok(res, { list, count: list.length });
});
router.get("/community/square/my_collects", (req, res) => {
  const list = all("SELECT * FROM community_posts WHERE collects > 0 ORDER BY collects DESC LIMIT 20").map(postOut);
  ok(res, { list, count: list.length });
});

export default router;

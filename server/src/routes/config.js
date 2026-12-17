import express from "express";
import { all, get, run, getSetting, setSetting, addLog } from "../db.js";
import { ok, fail, paginate, nowStr, safeJson } from "../util.js";
import { requireAuth } from "../auth.js";

const router = express.Router();
router.use(requireAuth);

/* ================= 自动回复（智能回复关键词） ================= */
router.get("/home/Storereply/list", (req, res) => {
  const q = req.query;
  const { page, limit, offset } = paginate(q, 20);
  const where = [];
  const params = [];
  if (q.key) {
    where.push("(keyword LIKE ? OR keywords LIKE ? OR reply_content LIKE ?)");
    params.push(`%${q.key}%`, `%${q.key}%`, `%${q.key}%`);
  }
  if (q.reply_type) {
    where.push("reply_type = ?");
    params.push(q.reply_type);
  }
  if (q.type) {
    where.push("trigger_rule = ?");
    params.push(q.type);
  }
  if (q.nick_id) {
    where.push("(nick_id = ? OR nick_id = '')");
    params.push(q.nick_id);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM storereplies ${w}`, params).c;
  const list = all(`SELECT * FROM storereplies ${w} ORDER BY status DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]).map((r) => ({
    ...r, keywords: safeJson(r.keywords, []), product_ids: safeJson(r.product_ids, []),
  }));
  ok(res, { list, count, page, limit });
});

router.post("/home/Storereply/create", (req, res) => {
  const b = req.body || {};
  const keywords = Array.isArray(b.keywords) ? b.keywords.filter(Boolean) : String(b.keywords || b.keyword || "").split(/[,，\n]/).map((s) => s.trim()).filter(Boolean);
  if (!keywords.length) return fail(res, "请填写关键词");
  const keyword = b.keyword || keywords[0];
  if (!b.reply_content && !b.reply_image) return fail(res, "请填写回复内容");
  const now = nowStr();
  const fields = [
    keyword, JSON.stringify(keywords), b.match_type || "fuzzy", b.reply_type || "text", b.reply_content || "",
    b.reply_image || "", b.trigger_rule || "keyword", b.scope || "all", JSON.stringify(b.product_ids || []),
    b.status == null ? 1 : Number(b.status), b.nick_id || "", now,
  ];
  if (b.id) {
    run(
      `UPDATE storereplies SET keyword=?, keywords=?, match_type=?, reply_type=?, reply_content=?, reply_image=?, trigger_rule=?, scope=?, product_ids=?, status=?, nick_id=?, update_time=? WHERE id=?`,
      [...fields, Number(b.id)]
    );
    addLog("智能回复", `编辑自动回复规则「${keyword}」`, "info", req.user.account);
    return ok(res, { id: Number(b.id) }, "保存成功");
  }
  const r = run(
    `INSERT INTO storereplies(keyword, keywords, match_type, reply_type, reply_content, reply_image, trigger_rule, scope, product_ids, status, nick_id, add_time, update_time)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [...fields, now]
  );
  addLog("智能回复", `新增自动回复规则「${keyword}」`, "info", req.user.account);
  ok(res, { id: r.lastInsertRowid }, "添加成功");
});

router.post("/home/Storereply/delete/:id", (req, res) => {
  run("DELETE FROM storereplies WHERE id = ?", [Number(req.params.id)]);
  ok(res, null, "删除成功");
});
router.post("/home/Storereply/batch_delete", (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length) return fail(res, "请先选择规则");
  const ph = ids.map(() => "?").join(",");
  const n = run(`DELETE FROM storereplies WHERE id IN (${ph})`, ids).changes;
  addLog("智能回复", `批量删除 ${n} 条自动回复规则`, "warning", req.user.account);
  ok(res, { deleted: n }, "删除成功");
});
router.post("/home/Storereply/batch_set_status", (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length) return fail(res, "请先选择规则");
  const status = Number(req.body.status) ? 1 : 0;
  const ph = ids.map(() => "?").join(",");
  const n = run(`UPDATE storereplies SET status = ?, update_time = ? WHERE id IN (${ph})`, [status, nowStr(), ...ids]).changes;
  ok(res, { changed: n }, status ? "已启用" : "已停用");
});
router.post("/home/Storereply/batch_set_scope", (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length) return fail(res, "请先选择规则");
  const scope = ["all", "shop", "product"].includes(req.body.scope) ? req.body.scope : "all";
  const ph = ids.map(() => "?").join(",");
  const n = run(`UPDATE storereplies SET scope = ?, update_time = ? WHERE id IN (${ph})`, [scope, nowStr(), ...ids]).changes;
  ok(res, { changed: n }, "作用范围已更新");
});

/* ================= AI 智能回复 ================= */
router.get("/home/AiReply/shop_config", (req, res) => {
  const shop = req.query.shop_zhanghu || "";
  const cfg = shop ? get("SELECT * FROM ai_reply_configs WHERE shop_zhanghu = ?", [shop]) : null;
  const shops = all("SELECT zhanghu, name FROM shops ORDER BY sort ASC, id ASC");
  const keywords = all("SELECT * FROM ai_keywords WHERE shop_zhanghu = ? OR shop_zhanghu = '' ORDER BY id DESC", [shop]);
  const logs = all("SELECT id, title, content, add_time FROM operation_logs WHERE title LIKE '%AI%' ORDER BY id DESC LIMIT 10");
  ok(res, {
    shop_zhanghu: shop,
    shops,
    config: cfg || { enabled: 0, auto_reply: 0, style: "friendly", model: "default", max_len: 100, updated_at: "" },
    keywords,
    keyword_count: keywords.length,
    logs,
  });
});
router.post("/home/AiReply/save_config", (req, res) => {
  const b = req.body || {};
  const shop = b.shop_zhanghu || "";
  if (!shop) return fail(res, "请先选择店铺");
  const exist = get("SELECT * FROM ai_reply_configs WHERE shop_zhanghu = ?", [shop]);
  const now = nowStr();
  if (exist) {
    run("UPDATE ai_reply_configs SET enabled = ?, auto_reply = ?, style = ?, model = ?, max_len = ?, updated_at = ? WHERE id = ?", [
      Number(b.enabled) ? 1 : 0, Number(b.auto_reply) ? 1 : 0, b.style || exist.style, b.model || exist.model, Number(b.max_len || exist.max_len), now, exist.id,
    ]);
  } else {
    run("INSERT INTO ai_reply_configs(shop_zhanghu, enabled, auto_reply, style, model, max_len, updated_at) VALUES(?,?,?,?,?,?,?)", [
      shop, Number(b.enabled) ? 1 : 0, Number(b.auto_reply) ? 1 : 0, b.style || "friendly", b.model || "default", Number(b.max_len || 100), now,
    ]);
  }
  addLog("AI 智能回复", `更新店铺 ${shop} 的 AI 回复配置`, "info", req.user.account);
  ok(res, null, "保存成功");
});
router.post("/home/AiReply/add_keyword", (req, res) => {
  const { keyword, reply, shop_zhanghu } = req.body || {};
  if (!keyword || !reply) return fail(res, "请填写关键词和回复内容");
  run("INSERT INTO ai_keywords(keyword, reply, shop_zhanghu, add_time) VALUES(?,?,?,?)", [keyword, reply, shop_zhanghu || "", nowStr()]);
  ok(res, null, "添加成功");
});
router.post("/home/AiReply/batch_add_keywords", (req, res) => {
  const { text, shop_zhanghu } = req.body || {};
  const lines = String(text || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return fail(res, "请输入关键词库内容，每行一条「关键词=回复内容」");
  let n = 0;
  for (const line of lines) {
    const i = line.indexOf("=") > -1 ? line.indexOf("=") : line.indexOf("|");
    if (i < 1) continue;
    const kw = line.slice(0, i).trim();
    const rep = line.slice(i + 1).trim();
    if (!kw || !rep) continue;
    run("INSERT INTO ai_keywords(keyword, reply, shop_zhanghu, add_time) VALUES(?,?,?,?)", [kw, rep, shop_zhanghu || "", nowStr()]);
    n++;
  }
  if (!n) return fail(res, "未解析到有效数据，请使用「关键词=回复内容」格式");
  ok(res, { added: n }, `成功导入 ${n} 条关键词`);
});
router.post("/home/AiReply/delete_keyword/:id", (req, res) => {
  run("DELETE FROM ai_keywords WHERE id = ?", [Number(req.params.id)]);
  ok(res, null, "删除成功");
});
router.post("/home/AiReply/sync_keywords", (req, res) => {
  const shop = (req.body && req.body.shop_zhanghu) || "";
  const count = get("SELECT COUNT(*) AS c FROM ai_keywords WHERE shop_zhanghu = ? OR shop_zhanghu = ''", [shop]).c;
  addLog("AI 智能回复", `同步店铺 ${shop || "全部"} 的关键词库，共 ${count} 条`, "success", req.user.account);
  ok(res, { synced: count }, "同步完成");
});

/* ================= 回复配置 ================= */
router.get("/home/reply_config", (req, res) => ok(res, getSetting("reply_config", {})));
router.post("/home/reply_config/save", (req, res) => {
  const next = { ...getSetting("reply_config", {}), ...(req.body || {}) };
  setSetting("reply_config", next);
  addLog("回复配置", "更新回复配置", "info", req.user.account);
  ok(res, next, "保存成功");
});

/* ================= 消息模板 ================= */
router.get("/home/Messagemt/list", (req, res) => {
  const q = req.query;
  const { page, limit, offset } = paginate(q, 15);
  const where = [];
  const params = [];
  if (q.title) {
    where.push("(title LIKE ? OR content LIKE ?)");
    params.push(`%${q.title}%`, `%${q.title}%`);
  }
  if (q.is_show !== undefined && q.is_show !== "") {
    where.push("is_show = ?");
    params.push(Number(q.is_show));
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM message_templates ${w}`, params).c;
  const list = all(`SELECT * FROM message_templates ${w} ORDER BY id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  ok(res, { list, count, page, limit });
});
router.post("/home/Messagemt/create", (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.content) return fail(res, "请填写模板标题和内容");
  const now = nowStr();
  if (b.id) {
    run("UPDATE message_templates SET title = ?, type = ?, content = ?, is_show = ?, update_time = ? WHERE id = ?", [
      b.title, b.type || "text", b.content, b.is_show == null ? 1 : Number(b.is_show), now, Number(b.id),
    ]);
    return ok(res, { id: Number(b.id) }, "保存成功");
  }
  const r = run("INSERT INTO message_templates(title, type, content, is_show, add_time, update_time) VALUES(?,?,?,?,?,?)", [
    b.title, b.type || "text", b.content, b.is_show == null ? 1 : Number(b.is_show), now, now,
  ]);
  addLog("模板管理", `新增消息模板「${b.title}」`, "info", req.user.account);
  ok(res, { id: r.lastInsertRowid }, "添加成功");
});
router.post("/home/Messagemt/status/:id", (req, res) => {
  const t = get("SELECT * FROM message_templates WHERE id = ?", [Number(req.params.id)]);
  if (!t) return fail(res, "模板不存在", 404);
  run("UPDATE message_templates SET is_show = ? WHERE id = ?", [t.is_show ? 0 : 1, t.id]);
  ok(res, { is_show: t.is_show ? 0 : 1 });
});
router.post("/home/Messagemt/delete/:id", (req, res) => {
  run("DELETE FROM message_templates WHERE id = ?", [Number(req.params.id)]);
  ok(res, null, "删除成功");
});

/* ================= 黑名单 ================= */
router.get("/home/Blacklist/list", (req, res) => {
  const q = req.query;
  const { page, limit, offset } = paginate(q, 15);
  const where = [];
  const params = [];
  if (q.title) {
    where.push("(title LIKE ? OR keyword LIKE ?)");
    params.push(`%${q.title}%`, `%${q.title}%`);
  }
  if (q.is_show !== undefined && q.is_show !== "") {
    where.push("is_show = ?");
    params.push(Number(q.is_show));
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM blacklist ${w}`, params).c;
  const list = all(`SELECT * FROM blacklist ${w} ORDER BY id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  ok(res, { list, count, page, limit });
});
router.post("/home/Blacklist/create", (req, res) => {
  const b = req.body || {};
  if (!b.keyword) return fail(res, "请填写黑名单关键词");
  const now = nowStr();
  if (b.id) {
    run("UPDATE blacklist SET title = ?, keyword = ?, match_type = ?, is_show = ?, remark = ? WHERE id = ?", [
      b.title || b.keyword, b.keyword, b.match_type || "exact", b.is_show == null ? 1 : Number(b.is_show), b.remark || "", Number(b.id),
    ]);
    return ok(res, { id: Number(b.id) }, "保存成功");
  }
  const r = run("INSERT INTO blacklist(title, keyword, match_type, is_show, remark, add_time) VALUES(?,?,?,?,?,?)", [
    b.title || b.keyword, b.keyword, b.match_type || "exact", b.is_show == null ? 1 : Number(b.is_show), b.remark || "", now,
  ]);
  addLog("黑名单", `新增黑名单「${b.keyword}」`, "info", req.user.account);
  ok(res, { id: r.lastInsertRowid }, "添加成功");
});
router.post("/home/Blacklist/delete/:id", (req, res) => {
  run("DELETE FROM blacklist WHERE id = ?", [Number(req.params.id)]);
  ok(res, null, "删除成功");
});
router.get("/home/Blacklist/shield_config", (req, res) => {
  ok(res, getSetting("shield_config", { shield_reply: 1, shield_order: 0, shield_rate: 1, shield_keyword: "", tip: "命中黑名单的买家将不再自动回复" }));
});
router.post("/home/Blacklist/shield_config", (req, res) => {
  const next = { ...getSetting("shield_config", {}), ...(req.body || {}) };
  setSetting("shield_config", next);
  ok(res, next, "保存成功");
});

/* ================= 运行日志 ================= */
router.get("/home/Operationlog/list", (req, res) => {
  const q = req.query;
  const { page, limit, offset } = paginate(q, 20);
  const where = [];
  const params = [];
  if (q.title) {
    where.push("(title LIKE ? OR content LIKE ? OR operator LIKE ?)");
    params.push(`%${q.title}%`, `%${q.title}%`, `%${q.title}%`);
  }
  if (q.type) {
    where.push("type = ?");
    params.push(q.type);
  }
  if (q.data) {
    const parts = String(q.data).split(/[-~至]/).map((s) => s.trim()).filter(Boolean);
    const norm = (s) => {
      const m = s.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null;
    };
    const a = norm(parts[0]);
    const b = norm(parts[1] || parts[0]);
    if (a && b) {
      where.push("date(add_time) BETWEEN ? AND ?");
      params.push(a, b);
    }
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM operation_logs ${w}`, params).c;
  const list = all(`SELECT * FROM operation_logs ${w} ORDER BY add_time DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  ok(res, { list, count, page, limit });
});
router.post("/home/Operationlog/create", (req, res) => {
  const { title, content, type } = req.body || {};
  if (!title) return fail(res, "请填写日志标题");
  const r = run("INSERT INTO operation_logs(title, content, type, operator, add_time) VALUES(?,?,?,?,?)", [title, content || "", type || "info", req.user.account, nowStr()]);
  ok(res, { id: r.lastInsertRowid }, "写入成功");
});
router.post("/home/Operationlog/quandel", (req, res) => {
  const { ids, before_days } = req.body || {};
  if (Array.isArray(ids) && ids.length) {
    const ph = ids.map(() => "?").join(",");
    const n = run(`DELETE FROM operation_logs WHERE id IN (${ph})`, ids.map(Number)).changes;
    return ok(res, { deleted: n }, "删除成功");
  }
  if (before_days) {
    const d = new Date(Date.now() - Number(before_days) * 86400000).toISOString().slice(0, 10);
    const n = run("DELETE FROM operation_logs WHERE date(add_time) < ?", [d]).changes;
    return ok(res, { deleted: n }, `已清理 ${n} 条历史日志`);
  }
  const n = run("DELETE FROM operation_logs").changes;
  addLog("运行日志", `清空全部运行日志（${n} 条）`, "warning", req.user.account);
  ok(res, { deleted: n }, "日志已清空");
});

/* ================= 通知配置 ================= */
router.get("/home/NotifyConfig/bind_info", (req, res) => ok(res, getSetting("notify_bind", { channel: "wechat", bound: 0, account: "", bound_at: "" })));
router.get("/home/NotifyConfig/notify_list", (req, res) => {
  const rows = all("SELECT k, name, descr, enabled FROM notify_items ORDER BY id ASC");
  ok(res, { list: rows, enabled_count: rows.filter((r) => r.enabled).length });
});
router.post("/home/NotifyConfig/toggle_notify", (req, res) => {
  const { k, enabled } = req.body || {};
  const it = get("SELECT * FROM notify_items WHERE k = ?", [String(k || "")]);
  if (!it) return fail(res, "通知项不存在", 404);
  run("UPDATE notify_items SET enabled = ? WHERE k = ?", [enabled ? 1 : 0, it.k]);
  ok(res, { k: it.k, enabled: enabled ? 1 : 0 });
});
router.post("/home/NotifyConfig/toggle_all_notify", (req, res) => {
  const enabled = Number(req.body && req.body.enabled) ? 1 : 0;
  run("UPDATE notify_items SET enabled = ?", [enabled]);
  ok(res, { enabled }, enabled ? "已全部开启" : "已全部关闭");
});
router.post("/home/NotifyConfig/unbind", (req, res) => {
  setSetting("notify_bind", { channel: "wechat", bound: 0, account: "", bound_at: "" });
  ok(res, null, "已解除绑定");
});
router.post("/home/NotifyConfig/bind", (req, res) => {
  setSetting("notify_bind", { channel: (req.body && req.body.channel) || "wechat", bound: 1, account: (req.body && req.body.account) || "管理员微信（演示）", bound_at: nowStr() });
  ok(res, null, "绑定成功");
});
router.post("/home/NotifyConfig/check_bind_status", (req, res) => {
  const b = getSetting("notify_bind", {});
  ok(res, { bound: b.bound ? 1 : 0, account: b.account || "" }, b.bound ? "已绑定" : "未绑定");
});

/* ================= 权益 / 支付记录 ================= */
router.get("/home/vipbenefitsapi/:type?", (req, res) => {
  const isAdmin = req.user && req.user.level >= 1;
  const list = all("SELECT function, free, paid FROM vip_benefits ORDER BY sort ASC, id ASC").map((b) => ({
    function: b.function,
    // 管理员账号：全部功能已解锁
    free: String(isAdmin ? 1 : b.free),
    paid: String(b.paid),
  }));
  const info = getSetting("yudianinfo", {});
  const shopCount = get("SELECT COUNT(*) AS c FROM shops").c;
  ok(res, {
    list,
    info: {
      is_admin: isAdmin ? 1 : 0,
      grade: isAdmin ? 1 : info.grade || 0,
      grade_text: isAdmin ? "管理员版（全功能已解锁）" : info.grade ? "赞助版" : "免费版",
      benefits_time: isAdmin ? "永久有效" : info.benefits_time || "2099-12-30 23:59:59",
      shop_count: shopCount,
    },
  });
});
router.get("/home/paylogApi", (req, res) => {
  const q = req.query;
  const { page, limit, offset } = paginate(q, 15);
  const where = [];
  const params = [];
  if (q.title) {
    where.push("(title LIKE ? OR remark LIKE ?)");
    params.push(`%${q.title}%`, `%${q.title}%`);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM pay_logs ${w}`, params).c;
  const list = all(`SELECT * FROM pay_logs ${w} ORDER BY add_time DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  ok(res, { list, count, page, limit });
});

export default router;

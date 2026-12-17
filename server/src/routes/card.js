import express from "express";
import { all, get, run, addLog } from "../db.js";
import { ok, fail, paginate, nowStr } from "../util.js";
import { requireAuth } from "../auth.js";

const router = express.Router();
router.use(requireAuth);

/* ---------- 卡种管理 ---------- */
router.get("/card/card_type", (req, res) => {
  const { page, limit, offset } = paginate(req.query, 15);
  const where = [];
  const params = [];
  if (req.query.type_name) {
    where.push("type_name LIKE ?");
    params.push(`%${req.query.type_name}%`);
  }
  if (req.query.status !== undefined && req.query.status !== "") {
    where.push("status = ?");
    params.push(Number(req.query.status));
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM card_types ${w}`, params).c;
  const list = all(
    `SELECT t.*,
       (SELECT COUNT(*) FROM card_cdks c WHERE c.type_id = t.id) AS total,
       (SELECT COUNT(*) FROM card_cdks c WHERE c.type_id = t.id AND c.status = 0) AS unused
     FROM card_types t ${w} ORDER BY t.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  ok(res, { list, count, page, limit });
});

router.post("/card/card_type/create", (req, res) => {
  const b = req.body || {};
  if (!b.type_name) return fail(res, "请填写卡种名称");
  const now = nowStr();
  if (b.id) {
    run("UPDATE card_types SET type_name = ?, status = ?, remark = ? WHERE id = ?", [
      b.type_name, b.status == null ? 1 : Number(b.status), b.remark || "", Number(b.id),
    ]);
    addLog("卡种管理", `编辑卡种「${b.type_name}」`, "info", req.user.account);
    return ok(res, { id: Number(b.id) }, "保存成功");
  }
  const dup = get("SELECT id FROM card_types WHERE type_name = ?", [b.type_name]);
  if (dup) return fail(res, "卡种名称已存在");
  const r = run("INSERT INTO card_types(type_name, status, remark, add_time) VALUES(?,?,?,?)", [
    b.type_name, b.status == null ? 1 : Number(b.status), b.remark || "", now,
  ]);
  addLog("卡种管理", `新增卡种「${b.type_name}」`, "info", req.user.account);
  ok(res, { id: r.lastInsertRowid }, "添加成功");
});

router.post("/card/card_type/status/:id", (req, res) => {
  const t = get("SELECT * FROM card_types WHERE id = ?", [Number(req.params.id)]);
  if (!t) return fail(res, "卡种不存在", 404);
  const next = t.status ? 0 : 1;
  run("UPDATE card_types SET status = ? WHERE id = ?", [next, t.id]);
  ok(res, { status: next });
});

router.post("/card/card_type/delete/:id", (req, res) => {
  const t = get("SELECT * FROM card_types WHERE id = ?", [Number(req.params.id)]);
  if (!t) return fail(res, "卡种不存在", 404);
  const used = get("SELECT COUNT(*) AS c FROM card_cdks WHERE type_id = ?", [t.id]).c;
  if (used > 0) return fail(res, "该卡种下还有卡密，请先删除卡密");
  run("DELETE FROM card_types WHERE id = ?", [t.id]);
  addLog("卡种管理", `删除卡种「${t.type_name}」`, "warning", req.user.account);
  ok(res, null, "删除成功");
});

/* ---------- 卡密列表 ---------- */
router.get("/home/Card_cdk/list", (req, res) => {
  const q = req.query;
  const { page, limit, offset } = paginate(q, 15);
  const where = [];
  const params = [];
  if (q.title) {
    where.push("(title LIKE ? OR cdk LIKE ? OR batch_no LIKE ?)");
    params.push(`%${q.title}%`, `%${q.title}%`, `%${q.title}%`);
  }
  if (q.type_id) {
    where.push("type_id = ?");
    params.push(Number(q.type_id));
  }
  if (q.dianpu) {
    where.push("shop_zhanghu = ?");
    params.push(q.dianpu);
  }
  if (q.status !== undefined && q.status !== "" && q.status !== "all") {
    where.push("status = ?");
    params.push(Number(q.status));
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const sortField = ["add_time", "use_time", "id"].includes(q.sort_field) ? q.sort_field : "id";
  const sortOrder = String(q.sort_order).toLowerCase() === "asc" ? "ASC" : "DESC";
  const count = get(`SELECT COUNT(*) AS c FROM card_cdks ${w}`, params).c;
  const list = all(`SELECT * FROM card_cdks ${w} ORDER BY ${sortField} ${sortOrder} LIMIT ? OFFSET ?`, [...params, limit, offset]);
  const stats = {
    total: get(`SELECT COUNT(*) AS c FROM card_cdks ${w}`, params).c,
    unused: get(`SELECT COUNT(*) AS c FROM card_cdks ${where.length ? w + " AND status = 0" : "WHERE status = 0"}`, params).c,
    used: get(`SELECT COUNT(*) AS c FROM card_cdks ${where.length ? w + " AND status = 1" : "WHERE status = 1"}`, params).c,
  };
  ok(res, { list, count, page, limit, stats });
});

/* 新增卡密（支持批量文本，每行一条） */
router.post("/home/Card_cdk/create", (req, res) => {
  const b = req.body || {};
  if (!b.type_id) return fail(res, "请选择卡种");
  const type = get("SELECT * FROM card_types WHERE id = ?", [Number(b.type_id)]);
  if (!type) return fail(res, "卡种不存在", 404);
  const lines = String(b.cdks || b.cdk || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  if (!lines.length) return fail(res, "请填写卡密内容");
  const now = nowStr();
  const batch = b.batch_no || "B" + Date.now().toString().slice(-8);
  let n = 0;
  for (const cdk of lines) {
    const dup = get("SELECT id FROM card_cdks WHERE cdk = ?", [cdk]);
    if (dup) continue;
    run("INSERT INTO card_cdks(type_id, type_name, title, cdk, batch_no, status, shop_zhanghu, add_time, remark) VALUES(?,?,?,?,?,?,?,?,?)", [
      type.id, type.type_name, b.title || `${type.type_name} 批次 ${batch}`, cdk, batch, 0, b.shop_zhanghu || "", now, b.remark || "",
    ]);
    n++;
  }
  addLog("卡卷管理", `向卡种「${type.type_name}」新增 ${n} 条卡密（批次 ${batch}）`, "info", req.user.account);
  ok(res, { added: n, skipped: lines.length - n, batch_no: batch }, `成功添加 ${n} 条卡密`);
});

/* 批量删除 */
router.post("/home/Card_cdk/quandel", (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number) : [Number(req.body && req.body.id)].filter(Boolean);
  if (!ids.length) return fail(res, "请先选择卡密");
  const ph = ids.map(() => "?").join(",");
  const n = run(`DELETE FROM card_cdks WHERE id IN (${ph})`, ids).changes;
  addLog("卡卷管理", `删除 ${n} 条卡密`, "warning", req.user.account);
  ok(res, { deleted: n }, "删除成功");
});

/* 批量标记已使用 / 已发货 */
router.post("/home/Card_cdk/batchUsed", (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length) return fail(res, "请先选择卡密");
  const ph = ids.map(() => "?").join(",");
  const n = run(`UPDATE card_cdks SET status = 1, use_time = ?, used_order_id = ? WHERE id IN (${ph}) AND status = 0`, [nowStr(), (req.body && req.body.order_id) || "手动标记", ...ids]).changes;
  ok(res, { changed: n }, "操作成功");
});

/* 批量重置为未使用 */
router.post("/home/Card_cdk/batchReset", (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.map(Number) : [];
  if (!ids.length) return fail(res, "请先选择卡密");
  const ph = ids.map(() => "?").join(",");
  const n = run(`UPDATE card_cdks SET status = 0, use_time = '', used_order_id = '' WHERE id IN (${ph})`, ids).changes;
  ok(res, { changed: n }, "重置成功");
});

export default router;

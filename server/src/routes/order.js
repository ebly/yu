import express from "express";
import { all, get, run, addLog } from "../db.js";
import { ok, fail, paginate, nowStr, todayStr } from "../util.js";
import { requireAuth } from "../auth.js";

const router = express.Router();
router.use(requireAuth);

const STATUS_TEXT = {
  1: "待付款", 2: "待发货", 3: "待收货", 4: "交易完成", 5: "交易关闭",
  6: "退款中", 7: "退款成功", 8: "买家取消", 10: "交易成功",
};

/* 订单状态 tab 计数 */
router.get("/order/getOrderTabs", (req, res) => {
  const params = [];
  let where = "";
  if (req.query.dianpu) {
    where = "WHERE nick_id = ?";
    params.push(req.query.dianpu);
  }
  const rows = all(`SELECT order_status, COUNT(*) AS c FROM orders ${where} GROUP BY order_status`, params);
  const map = Object.fromEntries(rows.map((r) => [r.order_status, r.c]));
  const tabs = [
    { status: "", name: "全部", count: rows.reduce((s, r) => s + r.c, 0) },
    { status: 1, name: "待付款", count: map[1] || 0 },
    { status: 2, name: "待发货", count: map[2] || 0 },
    { status: 3, name: "待收货", count: map[3] || 0 },
    { status: 4, name: "交易完成", count: map[4] || 0 },
    { status: 6, name: "退款中", count: map[6] || 0 },
    { status: 7, name: "退款成功", count: map[7] || 0 },
    { status: 5, name: "交易关闭", count: map[5] || 0 },
    { status: 8, name: "买家取消", count: map[8] || 0 },
    { status: 10, name: "交易成功", count: map[10] || 0 },
  ];
  ok(res, tabs);
});

/* 闲鱼订单列表 */
router.get("/home/xianyu_list", (req, res) => {
  const q = req.query;
  const { page, limit, offset } = paginate(q, 15);
  const where = [];
  const params = [];
  if (q.status !== undefined && q.status !== "" && q.status !== "all") {
    where.push("order_status = ?");
    params.push(Number(q.status));
  }
  const dianpu = q.dianpuType || q.dianpu || q.nick_id;
  if (dianpu) {
    where.push("nick_id = ?");
    params.push(dianpu);
  }
  if (q.data) {
    // 时间范围 "2026-12-01 - 2026-12-17" 或 "2026/12/01-2026/12/17"
    const parts = String(q.data).split(/[-~至]/).map((s) => s.trim()).filter(Boolean);
    const norm = (s) => {
      const m = s.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : null;
    };
    if (parts.length >= 2) {
      const a = norm(parts[0]), b = norm(parts[1]);
      if (a && b) {
        where.push("date(create_time) BETWEEN ? AND ?");
        params.push(a, b);
      }
    } else if (parts.length === 1) {
      const a = norm(parts[0]);
      if (a) {
        where.push("date(create_time) = ?");
        params.push(a);
      }
    }
  }
  const kw = q.real_name || q.keyword || "";
  if (kw) {
    const field = q.field_key || "";
    const like = `%${kw}%`;
    if (field === "order_id") {
      where.push("order_id LIKE ?");
      params.push(like);
    } else if (field === "uid") {
      where.push("(uid LIKE ? OR user_full_name LIKE ?)");
      params.push(like, like);
    } else {
      where.push("(order_id LIKE ? OR uid LIKE ? OR user_full_name LIKE ? OR name LIKE ? OR uid_phone LIKE ?)");
      params.push(like, like, like, like, like);
    }
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM orders ${w}`, params).c;
  const lists = all(`SELECT * FROM orders ${w} ORDER BY create_time DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]).map((o) => ({
    ...o, order_status_text: STATUS_TEXT[o.order_status] || "未知",
  }));
  ok(res, { lists, count, page, limit });
});

/* 订单详情 */
router.get("/order/detail/:order_id", (req, res) => {
  const o = get("SELECT * FROM orders WHERE order_id = ?", [req.params.order_id]);
  if (!o) return fail(res, "订单不存在", 404);
  const cdks = all("SELECT id, cdk, type_name, use_time FROM card_cdks WHERE used_order_id = ?", [o.order_id]);
  ok(res, { ...o, order_status_text: STATUS_TEXT[o.order_status] || "未知", cdks });
});

/* 发货（支持手动发货 / 修改物流） */
router.post("/order/ship", (req, res) => {
  const { order_id, express_company, express_no, remark } = req.body || {};
  const o = get("SELECT * FROM orders WHERE order_id = ?", [String(order_id || "")]);
  if (!o) return fail(res, "订单不存在", 404);
  if (o.order_status !== 2 && o.order_status !== 3) return fail(res, "当前订单状态不可发货");
  run("UPDATE orders SET order_status = 3, send_time = ?, express_company = ?, express_no = ?, beizu = ? WHERE id = ?", [
    nowStr(), express_company || o.express_company || "", express_no || o.express_no || ("SF" + Date.now()), remark || "手动发货",
    o.id,
  ]);
  addLog("订单管理", `订单 ${o.order_id} 手动发货`, "info", req.user.account);
  ok(res, null, "发货成功");
});

/* 修改订单状态：status 传目标状态 */
router.post("/order/update_status", (req, res) => {
  const { order_id, status, remark } = req.body || {};
  const o = get("SELECT * FROM orders WHERE order_id = ?", [String(order_id || "")]);
  if (!o) return fail(res, "订单不存在", 404);
  const st = Number(status);
  if (!STATUS_TEXT[st]) return fail(res, "无效的订单状态");
  const refund = st === 7 ? Number((o.pay * 0.8).toFixed(2)) : o.refund_money;
  run("UPDATE orders SET order_status = ?, refund_money = ?, beizu = ? WHERE id = ?", [st, refund, remark || STATUS_TEXT[st], o.id]);
  addLog("订单管理", `订单 ${o.order_id} 状态修改为「${STATUS_TEXT[st]}」`, "warning", req.user.account);
  ok(res, null, "操作成功");
});

/* 删除订单 */
router.post("/order/delete/:order_id", (req, res) => {
  const o = get("SELECT * FROM orders WHERE order_id = ?", [req.params.order_id]);
  if (!o) return fail(res, "订单不存在", 404);
  run("DELETE FROM orders WHERE id = ?", [o.id]);
  addLog("订单管理", `删除订单 ${o.order_id}`, "warning", req.user.account);
  ok(res, null, "删除成功");
});

/* 批量操作：ship（批量发货） / close（批量关闭） / delete */
router.post("/order/batch", (req, res) => {
  const { order_ids, action } = req.body || {};
  const list = Array.isArray(order_ids) ? order_ids.map(String) : [];
  if (!list.length) return fail(res, "请先选择订单");
  const ph = list.map(() => "?").join(",");
  let n = 0;
  if (action === "ship") {
    n = run(`UPDATE orders SET order_status = 3, send_time = ?, beizu = '批量发货' WHERE order_id IN (${ph}) AND order_status IN (2,3)`, [nowStr(), ...list]).changes;
  } else if (action === "close") {
    n = run(`UPDATE orders SET order_status = 5, beizu = '批量关闭' WHERE order_id IN (${ph}) AND order_status IN (1,2)`, list).changes;
  } else if (action === "delete") {
    n = run(`DELETE FROM orders WHERE order_id IN (${ph})`, list).changes;
  } else return fail(res, "未知操作");
  addLog("订单管理", `批量操作 ${action}，共 ${n} 笔订单`, "info", req.user.account);
  ok(res, { changed: n }, "操作成功");
});

/* 导出（返回 CSV 文本，前端触发下载） */
router.get("/order/export", (req, res) => {
  const dianpu = req.query.dianpu;
  const params = [];
  const w = dianpu ? "WHERE nick_id = ?" : "";
  if (dianpu) params.push(dianpu);
  const rows = all(`SELECT * FROM orders ${w} ORDER BY create_time DESC`, params);
  const head = ["订单号", "店铺账号", "商品名称", "买家", "付款金额", "订单金额", "数量", "订单状态", "下单时间", "付款时间", "发货时间"];
  const esc = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
  const csv = "\uFEFF" + [head.map(esc).join(","), ...rows.map((o) => [o.order_id, o.nick_id, o.name, o.uid, o.pay, o.money, o.total_num, STATUS_TEXT[o.order_status] || "", o.create_time, o.pay_time || "", o.send_time || ""].map(esc).join(","))].join("\r\n");
  ok(res, { filename: `orders-${todayStr()}.csv`, content: csv, count: rows.length });
});

/* ---------- 评价管理 ---------- */
router.get("/home/rate_list", (req, res) => {
  const q = req.query;
  const { page, limit, offset } = paginate({ page: q.pg || q.page, limit: q.lt || q.limit }, 20);
  const where = [];
  const params = [];
  if (q.qc && q.qc !== "ALL") {
    if (q.qc === "replied" || q.qc === "1") where.push("has_reply = 1");
    else if (q.qc === "unreplied" || q.qc === "0") where.push("has_reply = 0");
  }
  if (q.brs) {
    const n = Number(q.brs);
    if (n === 5) where.push("rating >= 4");
    else if (n === 3) where.push("rating = 3");
    else if (n === 1) where.push("rating <= 2");
    else where.push("rating = ?"), params.push(n);
  }
  if (q.srs === "1") where.push("has_append = 1");
  if (q.oid) {
    where.push("order_id LIKE ?");
    params.push(`%${q.oid}%`);
  }
  if (q.bn) {
    where.push("(content LIKE ? OR item_title LIKE ? OR buyer LIKE ?)");
    params.push(`%${q.bn}%`, `%${q.bn}%`, `%${q.bn}%`);
  }
  if (q.dt) {
    const m = String(q.dt).match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (m) {
      where.push("date(rate_time) = ?");
      params.push(`${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`);
    }
  }
  if (q.aid && q.at === "account") {
    where.push("nick_id = ?");
    params.push(q.aid);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM rates ${w}`, params).c;
  const lists = all(`SELECT * FROM rates ${w} ORDER BY rate_time DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  ok(res, { lists, count, page, limit });
});

/* 回复评价 */
router.post("/home/rate_reply", (req, res) => {
  const { id, reply } = req.body || {};
  const r = get("SELECT * FROM rates WHERE id = ?", [Number(id)]);
  if (!r) return fail(res, "评价不存在", 404);
  if (!reply) return fail(res, "请填写回复内容");
  run("UPDATE rates SET reply = ?, has_reply = 1 WHERE id = ?", [String(reply).slice(0, 500), r.id]);
  addLog("评价管理", `回复订单 ${r.order_id} 的评价`, "info", req.user.account);
  ok(res, null, "回复成功");
});

export default router;

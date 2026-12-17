import express from "express";
import { all, get, run, getSetting, setSetting, addLog } from "../db.js";
import { ok, fail, paginate, nowStr } from "../util.js";
import { requireAuth } from "../auth.js";

const router = express.Router();
router.use(requireAuth);

/* ---------- 鱼店铺 ---------- */
router.get("/home/Yushop/list", (req, res) => {
  const { page, limit, offset } = paginate(req.query, 15);
  const where = [];
  const params = [];
  if (req.query.title) {
    where.push("(name LIKE ? OR zhanghu LIKE ?)");
    params.push(`%${req.query.title}%`, `%${req.query.title}%`);
  }
  if (req.query.is_show !== undefined && req.query.is_show !== "") {
    where.push("is_show = ?");
    params.push(Number(req.query.is_show));
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM shops ${w}`, params).c;
  const list = all(`SELECT * FROM shops ${w} ORDER BY sort ASC, id ASC LIMIT ? OFFSET ?`, [...params, limit, offset]).map((s) => ({
    ...s,
    violation: JSON.parse(s.violation || "[]"),
  }));
  ok(res, { list, count, page, limit });
});

router.post("/home/Yushop/save", (req, res) => {
  const b = req.body || {};
  if (!b.name || !b.zhanghu) return fail(res, "请填写店铺名称和账号");
  const dup = get("SELECT id FROM shops WHERE zhanghu = ? AND id != ?", [b.zhanghu, Number(b.id || 0)]);
  if (dup) return fail(res, "该店铺账号已存在");
  if (b.id) {
    run("UPDATE shops SET name = ?, zhanghu = ?, remark = ?, is_show = ?, fish_shop = ?, sort = ? WHERE id = ?", [
      b.name, b.zhanghu, b.remark || "", b.is_show == null ? 1 : Number(b.is_show), b.fish_shop || "L1", Number(b.sort || 0), Number(b.id),
    ]);
    addLog("店铺管理", `编辑店铺「${b.name}」(${b.zhanghu})`, "info", req.user.account);
    return ok(res, { id: Number(b.id) }, "保存成功");
  }
  const r = run("INSERT INTO shops(name, zhanghu, remark, is_show, fish_shop, status, up_time, sort) VALUES(?,?,?,?,?,?,?,?)", [
    b.name, b.zhanghu, b.remark || "", b.is_show == null ? 1 : Number(b.is_show), b.fish_shop || "L1", 0, nowStr(), Number(b.sort || 0),
  ]);
  addLog("店铺管理", `新增店铺「${b.name}」(${b.zhanghu})`, "info", req.user.account);
  ok(res, { id: r.lastInsertRowid }, "添加成功");
});

router.post("/home/Yushop/delete/:id", (req, res) => {
  const s = get("SELECT * FROM shops WHERE id = ?", [Number(req.params.id)]);
  if (!s) return fail(res, "店铺不存在");
  run("DELETE FROM shops WHERE id = ?", [s.id]);
  addLog("店铺管理", `删除店铺「${s.name}」(${s.zhanghu})`, "warning", req.user.account);
  ok(res, null, "删除成功");
});

router.post("/home/Yushop/status/:id", (req, res) => {
  const s = get("SELECT * FROM shops WHERE id = ?", [Number(req.params.id)]);
  if (!s) return fail(res, "店铺不存在");
  const next = s.is_show ? 0 : 1;
  run("UPDATE shops SET is_show = ? WHERE id = ?", [next, s.id]);
  ok(res, { is_show: next });
});

/* 扫码登录（演示：生成一次性登录码） */
router.post("/home/Yushop/scan_login", (req, res) => {
  const code = "QR" + Date.now().toString(36).toUpperCase();
  ok(res, { qr_code: code, expires_in: 120, tip: "演示环境：请使用「模拟扫码成功」完成绑定" }, "已生成登录二维码");
});

router.get("/home/Yushop/get_settings", (req, res) => ok(res, getSetting("yushop_settings", { auto_sync: 1, sync_interval: 10 })));
router.post("/home/Yushop/save_settings", (req, res) => {
  setSetting("yushop_settings", { ...getSetting("yushop_settings", {}), ...(req.body || {}) });
  ok(res, null, "保存成功");
});

router.get("/home/Yushop/violation_list", (req, res) => ok(res, { list: [], count: 0 }));
router.get("/home/Yushop/violation_detail", (req, res) => ok(res, {}));

/* 下拉用店铺账号列表 */
router.get("/home/getdianpu", (req, res) => {
  const list = all("SELECT zhanghu, name FROM shops ORDER BY sort ASC, id ASC").map((s) => ({
    zhanghu: s.zhanghu,
    name: s.name,
    display: `${s.name}(${s.zhanghu})`,
  }));
  ok(res, list, "获取成功");
});

/* ---------- 鱼店配置 ---------- */
router.get("/home/yudian_config/edit_basics/:type?", (req, res) => {
  ok(res, { list: getSetting("yudian_config", {}) });
});
router.post("/home/yudian_config/save_basics", (req, res) => {
  const cur = getSetting("yudian_config", {});
  const next = { ...cur, ...(req.body || {}) };
  setSetting("yudian_config", next);
  addLog("鱼店配置", `更新鱼店配置：${Object.keys(req.body || {}).join("、")}`, "info", req.user.account);
  ok(res, { list: next }, "保存成功");
});

export default router;

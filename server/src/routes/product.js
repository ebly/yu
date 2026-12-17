import express from "express";
import { all, get, run, getSetting, addLog } from "../db.js";
import { ok, fail, paginate, nowStr, safeJson } from "../util.js";
import { requireAuth } from "../auth.js";

const router = express.Router();
router.use(requireAuth);

const TYPE_MAP = {
  1: { name: "出售中的商品", sql: "item_status = 1", params: [] },
  2: { name: "已下架的商品", sql: "item_status = 2", params: [] },
  4: { name: "已经售罄商品", sql: "item_status = 4", params: [] },
  5: { name: "已配置发货", sql: "is_config_ship = 1", params: [] },
  6: { name: "未配置发货", sql: "is_config_ship = 0", params: [] },
  7: { name: "定时上架商品", sql: "item_status = 0", params: [] },
};

function productOut(p) {
  return { ...p, pics: safeJson(p.pics, []), ship_config: safeJson(p.ship_config, {}) };
}

/* 商品 tab 头 */
router.get("/product/product/type_header", (req, res) => {
  const list = Object.entries(TYPE_MAP).map(([type, def]) => ({
    type: Number(type),
    name: def.name,
    count: get(`SELECT COUNT(*) AS c FROM products WHERE ${def.sql}`, def.params).c,
  }));
  ok(res, { list });
});

/* 商品列表 */
router.get("/product/product", (req, res) => {
  const { page, limit, offset } = paginate(req.query, 15);
  const where = [];
  const params = [];
  const t = TYPE_MAP[Number(req.query.type)];
  if (t) {
    where.push(t.sql);
    params.push(...t.params);
  }
  if (req.query.cate_id) {
    where.push("category_id = ?");
    params.push(Number(req.query.cate_id));
  }
  if (req.query.store_name) {
    where.push("nick_id = ?");
    params.push(req.query.store_name);
  }
  const kw = req.query.name || req.query.keyword || "";
  if (kw) {
    where.push("(title LIKE ? OR goods_id LIKE ?)");
    params.push(`%${kw}%`, `%${kw}%`);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM products ${w}`, params).c;
  const list = all(`SELECT * FROM products ${w} ORDER BY update_time DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]).map(productOut);
  ok(res, { list, count, page, limit });
});

/* 商品详情 */
router.get("/product/product/detail/:id", (req, res) => {
  const id = req.params.id;
  const p = get("SELECT * FROM products WHERE goods_id = ? OR id = ?", [id, Number(id) || 0]);
  if (!p) return fail(res, "商品不存在", 404);
  ok(res, productOut(p));
});

/* 新增 / 编辑商品 */
router.post("/product/product/save", (req, res) => {
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) return fail(res, "请填写宝贝标题");
  if (String(b.title).length > 60) return fail(res, "宝贝标题过长");
  const cate = b.category_id ? get("SELECT * FROM categories WHERE id = ?", [Number(b.category_id)]) : null;
  const now = nowStr();
  const pics = JSON.stringify(Array.isArray(b.pics) ? b.pics : safeJson(b.pics, []));
  const ship = JSON.stringify(b.ship_config && typeof b.ship_config === "object" ? b.ship_config : safeJson(b.ship_config, {}));
  const isCfg = b.is_config_ship != null ? Number(b.is_config_ship) : b.ship_config && Object.keys(b.ship_config).length ? 1 : 0;
  if (b.goods_id) {
    const old = get("SELECT * FROM products WHERE goods_id = ?", [String(b.goods_id)]);
    if (!old) return fail(res, "商品不存在", 404);
    run(
      `UPDATE products SET title=?, description=?, pics=?, price=?, category_id=?, category_name=?, item_status=?, is_show=?, is_config_ship=?, ship_config=?, spec_name=?, spec_name2=?, update_time=? WHERE goods_id=?`,
      [
        b.title, b.description || old.description, pics, b.price != null ? Number(b.price) : old.price,
        cate ? cate.id : old.category_id, cate ? cate.name : old.category_name,
        b.item_status != null ? Number(b.item_status) : old.item_status,
        b.is_show != null ? Number(b.is_show) : old.is_show, isCfg, ship,
        b.spec_name != null ? b.spec_name : old.spec_name, b.spec_name2 != null ? b.spec_name2 : old.spec_name2, now, old.goods_id,
      ]
    );
    addLog("商品管理", `编辑商品「${b.title}」(${old.goods_id})`, "info", req.user.account);
    return ok(res, { goods_id: old.goods_id }, "保存成功");
  }
  const goodsId = String(Date.now()) + String(Math.floor(Math.random() * 90 + 10));
  const nick = b.nick_id || (get("SELECT zhanghu FROM shops ORDER BY sort ASC, id ASC LIMIT 1") || {}).zhanghu || "";
  run(
    `INSERT INTO products(goods_id, nick_id, title, description, pic_url, pics, price, max_price, category_id, category_name, item_status, is_show, is_config_ship, add_time, update_time, recording_time, ship_config, spec_name, spec_name2)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      goodsId, nick, b.title, b.description || "", (Array.isArray(b.pics) && b.pics[0]) || "", pics,
      b.price != null ? Number(b.price) : 0, b.price != null ? Number(b.price) : 0,
      cate ? cate.id : 0, cate ? cate.name : "", b.item_status != null ? Number(b.item_status) : 1, 1, isCfg,
      now, now, now, ship, b.spec_name || "", b.spec_name2 || "",
    ]
  );
  addLog("商品管理", `发布新商品「${b.title}」(${goodsId})`, "info", req.user.account);
  ok(res, { goods_id: goodsId }, "发布成功");
});

/* 删除单个商品 */
router.post("/product/product/delete/:id", (req, res) => {
  const p = get("SELECT * FROM products WHERE goods_id = ? OR id = ?", [req.params.id, Number(req.params.id) || 0]);
  if (!p) return fail(res, "商品不存在", 404);
  run("DELETE FROM products WHERE id = ?", [p.id]);
  addLog("商品管理", `删除商品「${p.title}」(${p.goods_id})`, "warning", req.user.account);
  ok(res, null, "删除成功");
});

/* 批量操作：action = on(上架) / off(下架) / delete / config_ship */
router.post("/product/product/batch", (req, res) => {
  const { ids, action } = req.body || {};
  const list = Array.isArray(ids) ? ids.map(String) : [];
  if (!list.length) return fail(res, "请先选择商品");
  const ph = list.map(() => "?").join(",");
  let n = 0;
  if (action === "on") n = run(`UPDATE products SET item_status = 1, update_time = ? WHERE goods_id IN (${ph})`, [nowStr(), ...list]).changes;
  else if (action === "off") n = run(`UPDATE products SET item_status = 2, update_time = ? WHERE goods_id IN (${ph})`, [nowStr(), ...list]).changes;
  else if (action === "delete") n = run(`DELETE FROM products WHERE goods_id IN (${ph})`, list).changes;
  else if (action === "config_ship") n = run(`UPDATE products SET is_config_ship = 1, update_time = ? WHERE goods_id IN (${ph})`, [nowStr(), ...list]).changes;
  else return fail(res, "未知操作");
  addLog("商品管理", `批量操作 ${action}，共 ${n} 件商品`, "info", req.user.account);
  ok(res, { changed: n }, "操作成功");
});

/* 发货配置：卡种 / 固定文本 / 关联商品 */
router.post("/product/product/ship_config", (req, res) => {
  const { goods_id, ship_config } = req.body || {};
  const p = get("SELECT * FROM products WHERE goods_id = ?", [String(goods_id || "")]);
  if (!p) return fail(res, "商品不存在", 404);
  const cfg = ship_config && typeof ship_config === "object" ? ship_config : {};
  const has = Object.keys(cfg).filter((k) => cfg[k] !== "" && cfg[k] != null).length > 0;
  run("UPDATE products SET ship_config = ?, is_config_ship = ?, update_time = ? WHERE id = ?", [JSON.stringify(cfg), has ? 1 : 0, nowStr(), p.id]);
  addLog("商品管理", `配置商品「${p.title}」发货规则`, "info", req.user.account);
  ok(res, { is_config_ship: has ? 1 : 0 }, "保存成功");
});

/* 发货规则模板 / 发货提示模板 */
router.get("/product/product/get_rule", (req, res) => {
  ok(res, {
    list: [
      { id: 1, name: "付款后自动发送卡密", type: "card", desc: "从绑定的卡种中依次取出一条卡密发送给买家" },
      { id: 2, name: "发送固定文本", type: "text", desc: "付款后自动发送固定内容（如网盘链接与提取码）" },
      { id: 3, name: "发送图片", type: "image", desc: "付款后自动发送图片（如二维码、说明图）" },
      { id: 4, name: "不自动发货", type: "manual", desc: "需人工处理，不触发自动发货" },
    ],
  });
});
router.get("/product/product/get_template", (req, res) => {
  ok(res, {
    list: all("SELECT id, title, content FROM message_templates WHERE is_show = 1 ORDER BY id ASC"),
  });
});

/* 商品分类（级联） */
router.get("/product/category/cascader/:type?", (req, res) => {
  const rows = all("SELECT * FROM categories WHERE pid = 0 ORDER BY sort ASC, id ASC");
  const out = rows.map((r) => ({
    value: r.id,
    label: r.name,
    children: all("SELECT id AS value, name AS label FROM categories WHERE pid = ? ORDER BY sort ASC", [r.id]),
  }));
  ok(res, out);
});
router.post("/product/category/save", (req, res) => {
  const { id, name, pid } = req.body || {};
  if (!name) return fail(res, "请填写分类名称");
  if (id) run("UPDATE categories SET name = ?, pid = ? WHERE id = ?", [name, Number(pid || 0), Number(id)]);
  else run("INSERT INTO categories(name, pid, sort) VALUES(?,?,?)", [name, Number(pid || 0), 0]);
  ok(res, null, "保存成功");
});

/* ---------- 小刀商品（议价商品） ---------- */
router.get("/product/groupon/list", (req, res) => {
  const { page, limit, offset } = paginate(req.query, 15);
  const where = ["sellingxin = 1"];
  const params = [];
  if (req.query.store_name) {
    where.push("nick_id = ?");
    params.push(req.query.store_name);
  }
  const w = "WHERE " + where.join(" AND ");
  const count = get(`SELECT COUNT(*) AS c FROM products ${w}`, params).c;
  const list = all(`SELECT * FROM products ${w} ORDER BY update_time DESC LIMIT ? OFFSET ?`, [...params, limit, offset]).map((p) => ({
    id: p.id,
    goods_id: p.goods_id,
    nick_id: p.nick_id,
    title: p.title,
    pic_url: p.pic_url,
    price: p.price,
    groupon_price: Number((p.price * 0.9).toFixed(2)),
    groupon_num: 1,
    groupon_status: p.item_status === 1 ? 1 : 2,
    add_time: p.add_time,
  }));
  ok(res, { list, count, page, limit });
});
router.post("/product/groupon/toggle", (req, res) => {
  const { goods_id } = req.body || {};
  const p = get("SELECT * FROM products WHERE goods_id = ?", [String(goods_id || "")]);
  if (!p) return fail(res, "商品不存在", 404);
  run("UPDATE products SET sellingxin = ? WHERE id = ?", [p.sellingxin ? 0 : 1, p.id]);
  ok(res, { sellingxin: p.sellingxin ? 0 : 1 }, "操作成功");
});

/* ---------- 商品采集 ---------- */
router.get("/product/collect/active", (req, res) => {
  ok(res, {
    enabled: 1,
    interval: 30,
    source_shops: all("SELECT id, name, zhanghu, head_pic FROM shops ORDER BY sort ASC, id ASC"),
    rules: [
      { key: "price_rate", label: "加价比例(%)", value: 10 },
      { key: "skip_exists", label: "跳过已采集商品", value: 1 },
      { key: "auto_publish", label: "采集后自动发布", value: 0 },
    ],
  });
});
router.post("/product/collect/start", (req, res) => {
  const b = req.body || {};
  const shop = b.shop_id || (get("SELECT zhanghu FROM shops ORDER BY id ASC LIMIT 1") || {}).zhanghu || "";
  const goods = b.goods_id || String(1000000000000 + Math.floor(Math.random() * 900) * 137);
  const taskId = "T" + Date.now();
  run("INSERT INTO collect_runs(task_id, shop_id, goods_id, action, status, message, add_time) VALUES(?,?,?,?,?,?,?)", [
    taskId, shop, String(goods), "采集商品", "success", b.title ? `已采集：${b.title}` : "采集成功，已写入商品库", nowStr(),
  ]);
  addLog("商品采集", `从店铺 ${shop} 采集商品 ${goods}`, "info", req.user.account);
  ok(res, { task_id: taskId }, "采集任务已提交");
});
router.post("/product/collect/retry/:id", (req, res) => {
  const r = get("SELECT * FROM collect_runs WHERE id = ?", [Number(req.params.id)]);
  if (!r) return fail(res, "记录不存在", 404);
  run("UPDATE collect_runs SET status = 'success', message = '重试成功', add_time = ? WHERE id = ?", [nowStr(), r.id]);
  ok(res, null, "重试成功");
});
router.get("/product/collect_log", (req, res) => {
  const { page, limit, offset } = paginate(req.query, 20);
  const where = [];
  const params = [];
  for (const k of ["task_id", "shop_id", "goods_id", "action", "status"]) {
    if (req.query[k]) {
      where.push(`${k} = ?`);
      params.push(req.query[k]);
    }
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM collect_runs ${w}`, params).c;
  const list = all(`SELECT * FROM collect_runs ${w} ORDER BY add_time DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]);
  ok(res, { list, count, page, limit });
});

/* ---------- 商品草稿 ---------- */
router.get("/product/draft/list", (req, res) => {
  const { page, limit, offset } = paginate(req.query, 20);
  const where = [];
  const params = [];
  if (req.query.title) {
    where.push("title LIKE ?");
    params.push(`%${req.query.title}%`);
  }
  if (req.query.store_name) {
    where.push("store_name = ?");
    params.push(req.query.store_name);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  const count = get(`SELECT COUNT(*) AS c FROM product_drafts ${w}`, params).c;
  const list = all(`SELECT * FROM product_drafts ${w} ORDER BY update_time DESC, id DESC LIMIT ? OFFSET ?`, [...params, limit, offset]).map((d) => ({
    ...d, payload: safeJson(d.payload, {}),
  }));
  ok(res, { list, count, page, limit });
});
router.post("/product/draft/save", (req, res) => {
  const b = req.body || {};
  if (!b.title) return fail(res, "请填写草稿标题");
  const now = nowStr();
  if (b.id) {
    run("UPDATE product_drafts SET title = ?, store_name = ?, category_name = ?, payload = ?, update_time = ? WHERE id = ?", [
      b.title, b.store_name || "", b.category_name || "", JSON.stringify(b.payload || {}), now, Number(b.id),
    ]);
    return ok(res, { id: Number(b.id) }, "草稿已保存");
  }
  const r = run("INSERT INTO product_drafts(title, store_name, category_name, payload, add_time, update_time) VALUES(?,?,?,?,?,?)", [
    b.title, b.store_name || "", b.category_name || "", JSON.stringify(b.payload || {}), now, now,
  ]);
  ok(res, { id: r.lastInsertRowid }, "已存入草稿箱");
});
router.post("/product/draft/delete/:id", (req, res) => {
  run("DELETE FROM product_drafts WHERE id = ?", [Number(req.params.id)]);
  ok(res, null, "删除成功");
});
router.post("/product/draft/publish/:id", (req, res) => {
  const d = get("SELECT * FROM product_drafts WHERE id = ?", [Number(req.params.id)]);
  if (!d) return fail(res, "草稿不存在", 404);
  const payload = safeJson(d.payload, {});
  const now = nowStr();
  const goodsId = String(Date.now()) + String(Math.floor(Math.random() * 90 + 10));
  const cate = get("SELECT * FROM categories WHERE name = ?", [d.category_name || ""]);
  run(
    `INSERT INTO products(goods_id, nick_id, title, description, price, max_price, category_id, category_name, item_status, is_show, add_time, update_time, recording_time)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [goodsId, (get("SELECT zhanghu FROM shops ORDER BY id ASC LIMIT 1") || {}).zhanghu || "", d.title, payload.description || "", Number(payload.price || 0), Number(payload.price || 0), cate ? cate.id : 0, d.category_name || "", 1, 1, now, now, now]
  );
  run("DELETE FROM product_drafts WHERE id = ?", [d.id]);
  addLog("商品草稿", `草稿「${d.title}」发布为商品 ${goodsId}`, "info", req.user.account);
  ok(res, { goods_id: goodsId }, "发布成功");
});

export default router;

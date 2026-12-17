import express from "express";
import { all, get } from "../db.js";
import { ok, parseTimeParam, todayStr } from "../util.js";
import { requireAuth } from "../auth.js";

const router = express.Router();
router.use(requireAuth);

const PAID = [2, 3, 4, 10];
const TYPE_NAMES = ["待付款", "待发货", "待收货", "交易完成", "交易关闭", "退款中", "退款成功", "买家取消", "支付超时", "交易成功"];
const TYPE_KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const TYPE_COLORS = ["#64a1f4", "#3edeb5", "#70869f", "#ffc653", "#fc7d6a", "#a0d911", "#fa541c", "#722ed1", "#eb2f96", "#2f54eb"];
const CHANNEL_COLORS = ["#64a1f4", "#3edeb5", "#ffc653", "#fc7d6a", "#a0d911", "#722ed1"];

function dateList(start, end) {
  const out = [];
  const s = new Date(start + "T00:00:00");
  const e = new Date(end + "T00:00:00");
  for (let d = s; d <= e && out.length < 366; d = new Date(d.getTime() + 86400000)) out.push(todayStr(d));
  return out;
}
function shiftDate(dateStr, days) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return todayStr(d);
}
function accountFilter(account, params, col = "nick_id") {
  if (account && account !== "all" && account !== "undefined" && account !== "") {
    params.push(account);
    return ` AND ${col} = ?`;
  }
  return "";
}
function pct(cur, prev) {
  if (!prev) return cur ? 100 : 0;
  return Number((((cur - prev) / prev) * 100).toFixed(2));
}

/* 店铺账号下拉 */
router.get("/statistic/product/get_shop_accounts", (req, res) => {
  const shops = all("SELECT zhanghu, name FROM shops ORDER BY sort ASC, id ASC");
  ok(res, [{ value: "all", label: "全部" }, ...shops.map((s) => ({ value: s.zhanghu, label: s.zhanghu }))]);
});

/* ---------- 订单统计 ---------- */
router.get("/statistic/order/get_basic", (req, res) => {
  const { start, end } = parseTimeParam(req.query.time, 1);
  const params = [start, end];
  const af = accountFilter(req.query.account, params);
  const row = get(
    `SELECT COUNT(*) AS order_volume, COALESCE(SUM(pay), 0) AS order_sales,
       SUM(CASE WHEN order_status = 2 THEN 1 ELSE 0 END) AS pending_delivery,
       SUM(CASE WHEN order_status IN (6,7) THEN 1 ELSE 0 END) AS refunding
     FROM orders WHERE date(create_time) BETWEEN ? AND ?${af}`,
    params
  );
  ok(res, {
    order_volume: row.order_volume || 0,
    order_sales: Number((row.order_sales || 0).toFixed(2)),
    pending_delivery: row.pending_delivery || 0,
    refunding: row.refunding || 0,
  });
});

router.get("/statistic/order/get_trend", (req, res) => {
  const { start, end } = parseTimeParam(req.query.time, 1);
  const singleDay = start === end;
  const params = [start, end];
  const af = accountFilter(req.query.account, params);
  const rows = all(
    `SELECT create_time, pay, order_status FROM orders WHERE date(create_time) BETWEEN ? AND ?${af}`,
    params
  );
  let xAxis, buckets;
  if (singleDay) {
    xAxis = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
    buckets = new Array(24).fill(0);
  } else {
    xAxis = dateList(start, end);
    buckets = new Array(xAxis.length).fill(0);
  }
  const amount = new Array(buckets.length).fill(0);
  const count = new Array(buckets.length).fill(0);
  const refundAmount = new Array(buckets.length).fill(0);
  const refundCount = new Array(buckets.length).fill(0);
  for (const r of rows) {
    const idx = singleDay ? Number(String(r.create_time).slice(11, 13)) : xAxis.indexOf(String(r.create_time).slice(0, 10));
    if (idx < 0 || idx >= buckets.length) continue;
    amount[idx] = Number((amount[idx] + (r.pay || 0)).toFixed(2));
    count[idx] += 1;
    if (r.order_status === 7) {
      refundAmount[idx] = Number((refundAmount[idx] + (r.pay || 0) * 0.8).toFixed(2));
      refundCount[idx] += 1;
    }
  }
  ok(res, {
    xAxis,
    series: [
      { name: "订单金额", data: amount, type: "line" },
      { name: "订单量", data: count, type: "line" },
      { name: "退款金额", data: refundAmount, type: "line" },
      { name: "退款订单量", data: refundCount, type: "line" },
    ],
  });
});

router.get("/statistic/order/get_channel", (req, res) => {
  const { start, end } = parseTimeParam(req.query.time, 1);
  const params = [start, end];
  const af = accountFilter(req.query.account, params);
  const rows = all(
    `SELECT nick_id AS name, COUNT(*) AS value FROM orders WHERE date(create_time) BETWEEN ? AND ?${af} GROUP BY nick_id ORDER BY value DESC`,
    params
  );
  const total = rows.reduce((s, r) => s + r.value, 0);
  const bing_data = rows.map((r, i) => ({ name: r.name, value: r.value, itemStyle: { color: CHANNEL_COLORS[i % CHANNEL_COLORS.length] } }));
  ok(res, {
    bing_xdata: rows.map((r) => r.name),
    bing_data,
    list: rows.map((r) => ({ name: r.name, value: r.value, percent: total ? ((r.value / total) * 100).toFixed(2) : "0.00" })),
  });
});

router.get("/statistic/order/get_type", (req, res) => {
  const { start, end } = parseTimeParam(req.query.time, 1);
  const params = [start, end];
  const af = accountFilter(req.query.account, params);
  const rows = all(
    `SELECT order_status AS status, COUNT(*) AS c, COALESCE(SUM(pay), 0) AS amount FROM orders WHERE date(create_time) BETWEEN ? AND ?${af} GROUP BY order_status`,
    params
  );
  const map = Object.fromEntries(rows.map((r) => [r.status, r]));
  const bing_data = TYPE_KEYS.map((k, i) => ({
    name: TYPE_NAMES[i],
    value: Number(((map[k] && map[k].amount) || 0).toFixed(2)),
    itemStyle: { color: TYPE_COLORS[i] },
  }));
  ok(res, { bing_xdata: TYPE_NAMES, bing_data, list: TYPE_KEYS.map((k, i) => ({ name: TYPE_NAMES[i], value: map[k] ? map[k].c : 0, amount: Number(((map[k] && map[k].amount) || 0).toFixed(2)) })) });
});

router.get("/statistic/order/get_detailed_stats", (req, res) => {
  const { start, end } = parseTimeParam(req.query.time, 1);
  const params = [start, end];
  const af = accountFilter(req.query.account, params);
  const sum = (from, to, statusList) => {
    const p = [from, to];
    const a = accountFilter(req.query.account, p);
    const r = get(
      `SELECT COUNT(*) AS c, COALESCE(SUM(pay), 0) AS amount,
              SUM(CASE WHEN order_status IN (${statusList.join(",")}) THEN 1 ELSE 0 END) AS paid_c
       FROM orders WHERE date(create_time) BETWEEN ? AND ?${a}`,
      p
    );
    return { c: r.c || 0, amount: Number((r.amount || 0).toFixed(2)), paid: r.paid_c || 0 };
  };
  // “今日”取结束日期当天，“昨日”为其前一天
  const today = sum(end, end, PAID);
  const yesterday = sum(shiftDate(end, -1), shiftDate(end, -1), PAID);
  const range = sum(start, end, PAID);
  const allTime = (() => {
    const p = [];
    const a = accountFilter(req.query.account, p);
    return get(`SELECT COUNT(*) AS c, COALESCE(SUM(pay), 0) AS amount FROM orders WHERE 1=1${a}`, p);
  })();
  const refund = (() => {
    const p = [start, end];
    const a = accountFilter(req.query.account, p);
    const r = get(`SELECT COUNT(*) AS c, COALESCE(SUM(refund_money), 0) AS amount FROM orders WHERE order_status = 7 AND date(create_time) BETWEEN ? AND ?${a}`, p);
    return { c: r.c || 0, amount: Number((r.amount || 0).toFixed(2)) };
  })();
  const monthStart = end.slice(0, 8) + "01";
  const refundMonth = (() => {
    const p = [monthStart, end];
    const a = accountFilter(req.query.account, p);
    const r = get(`SELECT COALESCE(SUM(refund_money), 0) AS amount FROM orders WHERE order_status = 7 AND date(create_time) BETWEEN ? AND ?${a}`, p);
    return Number((r.amount || 0).toFixed(2));
  })();
  const visitsToday = new Set(all(`SELECT DISTINCT buyer_id FROM orders WHERE date(create_time) = ?`, [end]).map((r) => r.buyer_id)).size;
  const visitsYesterday = new Set(all(`SELECT DISTINCT buyer_id FROM orders WHERE date(create_time) = ?`, [shiftDate(end, -1)]).map((r) => r.buyer_id)).size;
  const buyersAll = get(`SELECT COUNT(DISTINCT buyer_id) AS c FROM orders WHERE 1=1${accountFilter(req.query.account, [])}`).c;
  ok(res, {
    order: { today: today.c, yesterday: yesterday.c, today_ratio: pct(today.c, yesterday.c), total: `${allTime.c}笔`, date: "今日", title: "销售订单(笔)", total_name: "成交订单总量(笔)" },
    user: { today: today.amount, yesterday: yesterday.amount, today_ratio: pct(today.amount, yesterday.amount), total: `${Number(allTime.amount || 0).toFixed(2)}元`, date: "今日", title: "销售金额(元)", total_name: "销售总额(元)" },
    sales: { today: refund.amount, yesterday: 0, today_ratio: 0, total: `${refundMonth}元`, date: "今日", title: "退款金额(元)", total_name: "本月退款(元)" },
    visits: { today: visitsToday, yesterday: visitsYesterday, today_ratio: pct(visitsToday, visitsYesterday), total: buyersAll, date: "今日", title: "购买用户", total_name: "总用户数" },
    range: { days: dateList(start, end).length, orders: range.c, paid_orders: range.paid, sales: range.amount },
  });
});

/* ---------- 商品统计 ---------- */
function productRangeStats(start, end, account) {
  const p = [start, end];
  const af = accountFilter(account, p);
  const rows = all(`SELECT * FROM orders WHERE date(create_time) BETWEEN ? AND ?${af}`, p);
  let orderCount = rows.length;
  let payCount = 0, payPrice = 0, refundCount = 0, refundPrice = 0, payNum = 0;
  const goodsSet = new Set();
  for (const r of rows) {
    goodsSet.add(r.goods_id);
    if (PAID.includes(r.order_status)) {
      payCount++;
      payPrice += r.pay || 0;
      payNum += r.total_num || 1;
    }
    if (r.order_status === 7) {
      refundCount++;
      refundPrice += r.refund_money || 0;
    }
  }
  return { orderCount, payCount, payPrice: Number(payPrice.toFixed(2)), refundCount, refundPrice: Number(refundPrice.toFixed(2)), payNum, goodsCount: goodsSet.size };
}

router.get("/statistic/product/get_basic", (req, res) => {
  const { start, end } = parseTimeParam(req.query.data, 7);
  const account = req.query.account;
  const days = dateList(start, end).length;
  const cur = productRangeStats(start, end, account);
  const prevStart = shiftDate(start, -days);
  const prevEnd = shiftDate(start, -1);
  const prev = productRangeStats(prevStart, prevEnd, account);
  let prodParams = [];
  const paf = accountFilter(account, prodParams, "nick_id");
  const prod = get(`SELECT COUNT(*) AS c, COALESCE(SUM(browse_count),0) AS browse, COALESCE(SUM(want_num),0) AS want FROM products WHERE 1=1${paf}`, prodParams);
  const buyerRows = all(`SELECT DISTINCT buyer_id FROM orders WHERE date(create_time) BETWEEN ? AND ?${accountFilter(account, [start, end])}`, [start, end]);
  const payPercent = cur.orderCount ? Number(((cur.payCount / cur.orderCount) * 100).toFixed(2)) : 0;
  const avgPrice = cur.payCount ? Number((cur.payPrice / cur.payCount).toFixed(2)) : 0;
  const pack = (num, p) => ({ num, percent: Number(p.toFixed(2)) });
  ok(res, {
    browse: pack(prod.browse, pct(prod.browse, 0) ? 0 : 0),
    user: pack(buyerRows.length, 0),
    cart: pack(prod.want, 0),
    order: pack(cur.orderCount, pct(cur.orderCount, prev.orderCount)),
    pay: pack(String(cur.payCount), payPercent),
    payPrice: pack(cur.payPrice, pct(cur.payPrice, prev.payPrice)),
    cost: pack(0, 0),
    refundPrice: pack(cur.refundPrice, 0),
    refund: pack(String(cur.refundCount), 0),
    payPercent: pack(payPercent, 0),
    totalOrders: pack(cur.orderCount, pct(cur.orderCount, prev.orderCount)),
    payOrders: pack(String(cur.payCount), pct(cur.payCount, prev.payCount)),
    refundOrders: pack(String(cur.refundCount), 0),
    goodsCount: pack(cur.goodsCount, prod.c ? Number(((cur.goodsCount / prod.c) * 100).toFixed(2)) : 0),
    avgPrice: pack(avgPrice, pct(avgPrice, prev.payCount ? prev.payPrice / prev.payCount : 0)),
  });
});

router.get("/statistic/product/get_trend", (req, res) => {
  const { start, end } = parseTimeParam(req.query.data, 7);
  const account = req.query.account;
  const dates = dateList(start, end);
  const p = [start, end];
  const af = accountFilter(account, p);
  const rows = all(`SELECT create_time, pay, total_num, order_status FROM orders WHERE date(create_time) BETWEEN ? AND ?${af}`, p);
  const payMap = Object.fromEntries(dates.map((d) => [d, 0]));
  const refundMap = Object.fromEntries(dates.map((d) => [d, 0]));
  const cntMap = Object.fromEntries(dates.map((d) => [d, 0]));
  const numMap = Object.fromEntries(dates.map((d) => [d, 0]));
  for (const r of rows) {
    const d = String(r.create_time).slice(0, 10);
    if (!(d in payMap)) continue;
    if (PAID.includes(r.order_status)) {
      payMap[d] = Number((payMap[d] + (r.pay || 0)).toFixed(2));
      cntMap[d] += 1;
      numMap[d] += r.total_num || 1;
    }
    if (r.order_status === 7) refundMap[d] = Number((refundMap[d] + (r.refund_money || 0)).toFixed(2));
  }
  ok(res, {
    xAxis: dates,
    series: [
      { name: "支付金额", data: dates.map((d) => payMap[d]), type: "bar" },
      { name: "退款金额", data: dates.map((d) => refundMap[d]), type: "bar" },
      { name: "支付订单数", data: dates.map((d) => cntMap[d]), type: "line", smooth: "true", yAxisIndex: 1 },
      { name: "支付件数", data: dates.map((d) => String(numMap[d])), type: "line", smooth: "true", yAxisIndex: 1 },
    ],
  });
});

router.get("/statistic/product/get_product_ranking", (req, res) => {
  const { start, end } = parseTimeParam(req.query.data, 7);
  const account = req.query.account;
  const p = [start, end];
  const af = accountFilter(account, p);
  const rows = all(`SELECT * FROM orders WHERE date(create_time) BETWEEN ? AND ?${af}`, p);
  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.goods_id)) {
      const prod = get("SELECT * FROM products WHERE goods_id = ?", [r.goods_id]) || {};
      map.set(r.goods_id, {
        goods_id: r.goods_id, store_name: r.name, image: prod.pic_url || r.auction_pic_url || "", nick_id: r.nick_id,
        order_num: 0, pay_num: 0, pay_price: 0, total_num: 0, money: 0, refund_num: 0, refund_price: 0, sales: 0,
        browse: prod.browse_count || 0, user: 0, cart: prod.want_num || 0,
      });
    }
    const it = map.get(r.goods_id);
    it.order_num += 1;
    if (PAID.includes(r.order_status)) {
      it.pay_num += 1;
      it.pay_price = Number((it.pay_price + (r.pay || 0)).toFixed(2));
      it.total_num += r.total_num || 1;
      it.money = Number((it.money + (r.money || 0)).toFixed(2));
      it.sales += r.total_num || 1;
    }
    if (r.order_status === 7) {
      it.refund_num += 1;
      it.refund_price = Number((it.refund_price + (r.refund_money || 0)).toFixed(2));
    }
  }
  let list = [...map.values()];
  const sortField = ["order_num", "pay_num", "pay_price", "total_num", "money", "refund_num", "sales"].includes(req.query.sortField) ? req.query.sortField : "total_num";
  const dir = String(req.query.sortOrder || "desc").toLowerCase() === "asc" ? 1 : -1;
  list.sort((a, b) => (Number(a[sortField]) - Number(b[sortField])) * dir);
  const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit || "100", 10) || 100));
  const total = list.length;
  list = list.slice((page - 1) * limit, page * limit);
  ok(res, { list, count: total, page, limit });
});

export default router;

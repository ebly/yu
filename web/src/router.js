import { createRouter, createWebHistory } from "vue-router";
import { getToken } from "./api.js";

export const menuTree = [
  { path: "/index", title: "主页", icon: "HomeFilled" },
  {
    path: "/product", title: "商品", icon: "Goods",
    children: [
      { path: "/product/product_list", title: "商品管理" },
      { path: "/product/groupon_list", title: "小刀商品" },
      { path: "/product/productcollect", title: "商品采集" },
      { path: "/product/collectLog", title: "采集日志" },
      { path: "/product/product_draft", title: "商品草稿" },
    ],
  },
  {
    path: "/order", title: "订单", icon: "Tickets",
    children: [
      { path: "/order/list", title: "订单管理" },
      { path: "/order/rate", title: "评价管理" },
    ],
  },
  {
    path: "/card", title: "卡卷", icon: "Ticket",
    children: [
      { path: "/card/card_cdk", title: "卡卷列表" },
      { path: "/card/card_type", title: "卡种管理" },
    ],
  },
  {
    path: "/yushop", title: "店铺", icon: "Shop",
    children: [{ path: "/home/yushop", title: "管理店铺" }],
  },
  {
    path: "/statistics", title: "统计", icon: "DataAnalysis",
    children: [
      { path: "/statistic/order", title: "订单统计" },
      { path: "/statistic/product", title: "商品统计" },
    ],
  },
  {
    path: "/configuration", title: "配置", icon: "Setting",
    children: [
      { path: "/configuration/yudian_config/2/113", title: "鱼店配置" },
      { path: "/configuration/storereply", title: "自动回复", group: "智能回复" },
      { path: "/configuration/ai-reply", title: "AI 智能回复", group: "智能回复" },
      { path: "/configuration/reply-config", title: "回复配置", group: "智能回复" },
      { path: "/configuration/messagemt", title: "模板管理" },
      { path: "/configuration/blacklist", title: "黑名单" },
      { path: "/system/file", title: "图片管理" },
      { path: "/configuration/operationlog", title: "运行日志" },
      { path: "/configuration/notify", title: "通知管理" },
    ],
  },
  {
    path: "/vipbenefits", title: "权益", icon: "Medal",
    children: [
      { path: "/vipbenefits/vipbenefits", title: "我的权益" },
      { path: "/vipbenefits/vipbenefitslog", title: "权益记录" },
    ],
  },
  {
    path: "/community", title: "社区", icon: "ChatDotRound",
    children: [{ path: "/community/square", title: "社区广场" }],
  },
];

const routes = [
  { path: "/login", name: "login", component: () => import("./views/Login.vue"), meta: { title: "登录", blank: true } },
  {
    path: "/",
    component: () => import("./layout/AdminLayout.vue"),
    redirect: "/index",
    children: [
      { path: "index", component: () => import("./views/Home.vue"), meta: { title: "主页" } },
      { path: "home/yushop", component: () => import("./views/shop/YuShop.vue"), meta: { title: "鱼店铺", active: "/home/yushop" } },
      { path: "product/product_list", component: () => import("./views/product/ProductList.vue"), meta: { title: "商品管理", active: "/product/product_list" } },
      { path: "product/groupon_list", component: () => import("./views/product/GrouponList.vue"), meta: { title: "小刀商品", active: "/product/groupon_list" } },
      { path: "product/productcollect", component: () => import("./views/product/Collect.vue"), meta: { title: "商品采集", active: "/product/productcollect" } },
      { path: "product/collectLog", component: () => import("./views/product/CollectLog.vue"), meta: { title: "采集日志", active: "/product/collectLog" } },
      { path: "product/product_draft", component: () => import("./views/product/Draft.vue"), meta: { title: "商品草稿", active: "/product/product_draft" } },
      { path: "product/add_product/:id?", component: () => import("./views/product/ProductEdit.vue"), meta: { title: "发货编辑", active: "/product/product_list" } },
      { path: "order/list", component: () => import("./views/order/OrderList.vue"), meta: { title: "闲鱼订单管理", active: "/order/list" } },
      { path: "order/rate", component: () => import("./views/order/RateList.vue"), meta: { title: "评价管理", active: "/order/rate" } },
      { path: "card/card_cdk", component: () => import("./views/card/CardCdk.vue"), meta: { title: "卡卷列表", active: "/card/card_cdk" } },
      { path: "card/card_type", component: () => import("./views/card/CardType.vue"), meta: { title: "卡种管理", active: "/card/card_type" } },
      { path: "statistic/order", component: () => import("./views/statistic/OrderStat.vue"), meta: { title: "订单统计", active: "/statistic/order" } },
      { path: "statistic/product", component: () => import("./views/statistic/ProductStat.vue"), meta: { title: "商品统计", active: "/statistic/product" } },
      { path: "configuration/yudian_config/:type?/:tabId?", component: () => import("./views/config/YudianConfig.vue"), meta: { title: "鱼店配置", active: "/configuration/yudian_config/2/113" } },
      { path: "configuration/storereply", component: () => import("./views/config/StoreReply.vue"), meta: { title: "自动回复配置", active: "/configuration/storereply" } },
      { path: "configuration/ai-reply", component: () => import("./views/config/AiReply.vue"), meta: { title: "AI 智能回复配置", active: "/configuration/ai-reply" } },
      { path: "configuration/reply-config", component: () => import("./views/config/ReplyConfig.vue"), meta: { title: "回复配置", active: "/configuration/reply-config" } },
      { path: "configuration/messagemt", component: () => import("./views/config/MessageTemplate.vue"), meta: { title: "模板管理", active: "/configuration/messagemt" } },
      { path: "configuration/blacklist", component: () => import("./views/config/Blacklist.vue"), meta: { title: "黑名单", active: "/configuration/blacklist" } },
      { path: "system/file", component: () => import("./views/config/FileManager.vue"), meta: { title: "附件管理", active: "/system/file" } },
      { path: "configuration/operationlog", component: () => import("./views/config/OperationLog.vue"), meta: { title: "运行日志", active: "/configuration/operationlog" } },
      { path: "configuration/notify", component: () => import("./views/config/NotifyConfig.vue"), meta: { title: "通知配置", active: "/configuration/notify" } },
      { path: "vipbenefits/vipbenefits", component: () => import("./views/vip/Benefits.vue"), meta: { title: "权益", active: "/vipbenefits/vipbenefits" } },
      { path: "vipbenefits/vipbenefitslog", component: () => import("./views/vip/BenefitsLog.vue"), meta: { title: "权益记录", active: "/vipbenefits/vipbenefitslog" } },
      { path: "community/square", component: () => import("./views/community/Square.vue"), meta: { title: "社区广场", active: "/community/square" } },
    ],
  },
  { path: "/:pathMatch(.*)*", redirect: "/index" },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach((to) => {
  if (to.meta.blank) return true;
  if (!getToken()) return { path: "/login", query: { redirect: to.fullPath } };
  return true;
});

router.afterEach((to) => {
  const base = "鱼店助手";
  document.title = to.meta.title ? `${base} - ${to.meta.title}` : base;
});

export default router;

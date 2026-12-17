<template>
  <div class="pc-page">
    <div class="pc-card">
      <el-tabs v-model="tab">
        <el-tab-pane label="基础设置" name="basic" />
        <el-tab-pane label="消息设置" name="message" />
        <el-tab-pane label="高级功能" name="advanced" />
      </el-tabs>
      <el-alert v-if="tab === 'basic'" type="info" :closable="false" show-icon title="基础设置：控制自动回复、自动发货等核心开关，保存后立即生效。" class="mb12" />
      <el-form v-if="tab === 'basic'" label-width="130px" class="cfg-form" v-loading="loading">
        <el-form-item v-for="it in basicItems" :key="it.key" :label="it.label">
          <div class="cfg-line">
            <el-radio-group v-model="cfg[it.key]">
              <el-radio :value="1">开启</el-radio>
              <el-radio :value="0">关闭</el-radio>
            </el-radio-group>
            <span class="muted text-xs">{{ it.desc }}</span>
          </div>
        </el-form-item>
      </el-form>

      <el-form v-if="tab === 'message'" label-width="130px" class="cfg-form" v-loading="loading">
        <el-form-item v-for="it in messageItems" :key="it.key" :label="it.label">
          <div class="cfg-line">
            <el-radio-group v-model="cfg[it.key]">
              <el-radio :value="1">开启</el-radio>
              <el-radio :value="0">关闭</el-radio>
            </el-radio-group>
            <span class="muted text-xs">{{ it.desc }}</span>
          </div>
        </el-form-item>
        <el-form-item label="提示音">
          <el-select v-model="cfg.voice_type" style="width: 220px">
            <el-option label="默认提示音" value="default" /><el-option label="清脆铃声" value="clear" /><el-option label="静音" value="mute" />
          </el-select>
        </el-form-item>
      </el-form>

      <el-form v-if="tab === 'advanced'" label-width="130px" class="cfg-form" v-loading="loading">
        <el-form-item v-for="it in advancedItems" :key="it.key" :label="it.label">
          <div class="cfg-line">
            <el-switch v-model="cfg[it.key]" :active-value="1" :inactive-value="0" />
            <span class="muted text-xs">{{ it.desc }}</span>
          </div>
        </el-form-item>
      </el-form>

      <div class="save-bar">
        <el-button type="primary" :loading="saving" @click="save">保 存</el-button>
        <el-button @click="load">还 原</el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { api } from "../../api.js";

const tab = ref("basic");
const loading = ref(false);
const saving = ref(false);
const cfg = reactive({});

const basicItems = [
  { key: "automatic_shipping", label: "自动发货", desc: "买家付款后，系统按商品发货配置自动发货" },
  { key: "automatic_reply", label: "自动回复", desc: "买家发来消息命中关键词规则时自动回复（需先配置智能回复）" },
  { key: "free_reply", label: "自动回复空闲", desc: "空闲时自动回复买家消息" },
  { key: "auto_rate", label: "自动评价", desc: "交易完成后自动为买家好评" },
  { key: "auto_onshelf", label: "自动上架", desc: "商品售罄或下架后自动重新上架" },
  { key: "auto_offline", label: "自动下架", desc: "卡密库存不足时自动下架商品" },
  { key: "auto_pin", label: "自动免拼", desc: "自动处理买家拼单请求" },
];
const messageItems = [
  { key: "ship_message", label: "发货消息", desc: "发货成功后给买家发送发货通知消息" },
  { key: "receive_message", label: "收货消息", desc: "买家确认收货后发送感谢消息" },
  { key: "refund_message", label: "退款消息", desc: "买家申请退款时自动回复处理说明" },
  { key: "auto_flower", label: "自动求花", desc: "交易完成后自动向买家求好评" },
  { key: "coupon_gift", label: "好评返券", desc: "买家好评后自动赠送优惠券" },
  { key: "new_order_notify", label: "新订单提醒", desc: "有新订单时在后台弹出提醒" },
  { key: "sound_notify", label: "声音提醒", desc: "新订单 / 新消息时播放提示音" },
];
const advancedItems = [
  { key: "auto_update_price", label: "自动改价", desc: "来源商品价格变动时自动同步售价" },
  { key: "auto_refresh", label: "自动刷新商品", desc: "定时刷新商品在线状态与曝光数据" },
];

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/home/yudian_config/edit_basics/0");
    Object.assign(cfg, data.list || {});
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
async function save() {
  saving.value = true;
  try {
    const { msg } = await api.post("/home/yudian_config/save_basics", { ...cfg });
    ElMessage.success(msg || "保存成功");
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
onMounted(load);
</script>

<style scoped>
.cfg-form { max-width: 760px; padding-top: 6px; }
.cfg-line { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.save-bar { padding: 10px 0 4px 130px; display: flex; gap: 10px; }
</style>

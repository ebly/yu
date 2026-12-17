<template>
  <div class="pc-page">
    <div class="pc-card">
      <h3 class="pc-title"><i class="bar"></i>回复配置</h3>
      <el-form label-width="150px" v-loading="loading" style="max-width: 760px">
        <el-divider content-position="left">基础设置</el-divider>
        <el-form-item label="开启自动回复">
          <el-switch v-model="cfg.auto_reply_enabled" :active-value="1" :inactive-value="0" />
          <span class="muted text-xs" style="margin-left: 10px">总开关，关闭后所有关键词规则不生效</span>
        </el-form-item>
        <el-form-item label="回复延迟（秒）">
          <el-input-number v-model="cfg.reply_delay" :min="0" :max="60" controls-position="right" />
          <span class="muted text-xs" style="margin-left: 10px">收到消息后延迟多久再回复，模拟人工</span>
        </el-form-item>
        <el-form-item label="随机延迟浮动">
          <el-switch v-model="cfg.random_delay" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="每日回复上限">
          <el-input-number v-model="cfg.max_per_day" :min="0" :max="5000" :step="10" controls-position="right" />
          <span class="muted text-xs" style="margin-left: 10px">0 表示不限制</span>
        </el-form-item>
        <el-form-item label="长回复分段发送">
          <el-switch v-model="cfg.split_long_reply" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item label="图片优先发送">
          <el-switch v-model="cfg.image_first" :active-value="1" :inactive-value="0" />
        </el-form-item>

        <el-divider content-position="left">未命中处理</el-divider>
        <el-form-item label="未命中时兜底回复">
          <el-switch v-model="cfg.no_match_reply" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item v-if="cfg.no_match_reply" label="兜底回复内容">
          <el-input v-model="cfg.no_match_content" type="textarea" :rows="3" maxlength="300" show-word-limit />
        </el-form-item>

        <el-divider content-position="left">夜间模式</el-divider>
        <el-form-item label="开启夜间免打扰">
          <el-switch v-model="cfg.night_mode" :active-value="1" :inactive-value="0" />
        </el-form-item>
        <el-form-item v-if="cfg.night_mode" label="免打扰时段">
          <el-time-select v-model="cfg.night_start" start="00:00" end="23:30" step="00:30" style="width: 130px" />
          <span style="margin: 0 8px">至</span>
          <el-time-select v-model="cfg.night_end" start="00:00" end="23:30" step="00:30" style="width: 130px" />
        </el-form-item>
        <el-form-item label="回复签名">
          <el-input v-model="cfg.sign_name" placeholder="追加在每条回复末尾（可选）" style="max-width: 320px" />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" :loading="saving" @click="save">保存配置</el-button>
          <el-button @click="load">还原</el-button>
        </el-form-item>
      </el-form>
    </div>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { api } from "../../api.js";

const cfg = reactive({});
const loading = ref(false);
const saving = ref(false);

async function load() {
  loading.value = true;
  try {
    const { data } = await api.get("/home/reply_config");
    Object.assign(cfg, data || {});
  } catch (e) { ElMessage.error(e.message); } finally { loading.value = false; }
}
async function save() {
  saving.value = true;
  try {
    const { msg } = await api.post("/home/reply_config/save", { ...cfg });
    ElMessage.success(msg || "保存成功");
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}
onMounted(load);
</script>

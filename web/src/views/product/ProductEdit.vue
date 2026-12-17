<template>
  <div class="pc-page">
    <div class="pc-card head-bar">
      <el-button text @click="router.back()"><el-icon><ArrowLeft /></el-icon> 返回</el-button>
      <h3 class="pc-title" style="margin: 0 0 0 8px"><i class="bar"></i>{{ isEdit ? "编辑商品" : "添加商品" }}</h3>
    </div>

    <div class="pc-card">
      <el-tabs v-model="tab">
        <el-tab-pane label="商品信息" name="info">
          <el-form ref="formRef" :model="form" :rules="rulesForm" label-width="110px" class="edit-form">
            <el-form-item label="宝贝标题" prop="title">
              <el-input v-model="form.title" maxlength="60" show-word-limit placeholder="请输入宝贝标题，最多 60 个字" />
            </el-form-item>
            <el-form-item label="宝贝描述" prop="description">
              <el-input v-model="form.description" type="textarea" :rows="5" maxlength="5000" show-word-limit placeholder="请输入宝贝描述" />
            </el-form-item>
            <el-form-item label="宝贝图">
              <div class="upload-wrap">
                <div v-for="(img, i) in form.pics" :key="i" class="up-item">
                  <Thumb :src="img" />
                  <span class="up-del" @click="form.pics.splice(i, 1)"><el-icon><Close /></el-icon></span>
                </div>
                <label class="up-add">
                  <input type="file" accept="image/*" hidden @change="onPick" />
                  <el-icon :size="20"><Plus /></el-icon>
                </label>
              </div>
              <div class="muted text-xs" style="width: 100%">可拖拽/删除调整顺序，默认首张图为主图，最多上传 10 张；也可在下方直接填写图片地址。</div>
              <el-input v-model="picUrlInput" placeholder="图片地址 https://... 或 /uploads/...，回车添加" style="margin-top: 8px; max-width: 520px" @keyup.enter="addPicByUrl" />
            </el-form-item>
            <el-form-item label="商品分类" prop="category_id">
              <el-select v-model="form.category_id" placeholder="请选择商品分类" style="width: 100%; max-width: 420px" filterable>
                <el-option v-for="c in cates" :key="c.value" :label="c.label" :value="c.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="售价（元）" prop="price">
              <el-input-number v-model="form.price" :min="0" :precision="2" :step="1" controls-position="right" style="width: 200px" />
            </el-form-item>
            <el-form-item label="所属店铺">
              <el-select v-model="form.nick_id" placeholder="请选择店铺" style="width: 100%; max-width: 420px">
                <el-option v-for="s in shops" :key="s.zhanghu" :label="s.display" :value="s.zhanghu" />
              </el-select>
            </el-form-item>
            <el-form-item label="上架状态">
              <el-radio-group v-model="form.item_status">
                <el-radio :value="1">立即上架</el-radio>
                <el-radio :value="0">定时上架</el-radio>
                <el-radio :value="2">放入仓库（下架）</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-form>
        </el-tab-pane>

        <el-tab-pane label="发货配置" name="ship">
          <el-form label-width="110px" class="edit-form">
            <el-alert type="info" :closable="false" show-icon title="发货规则：订单付款后，系统按照此处配置自动发货；需要先在「鱼店配置」中开启自动发货。" style="max-width: 720px; margin-bottom: 16px" />
            <el-form-item label="发货方式">
              <el-radio-group v-model="form.ship_config.type">
                <el-radio-button v-for="r in rules" :key="r.type" :value="r.type">{{ r.name }}</el-radio-button>
              </el-radio-group>
              <div class="muted text-xs" style="width: 100%; margin-top: 4px">{{ currentRule?.desc }}</div>
            </el-form-item>
            <el-form-item v-if="form.ship_config.type === 'card'" label="关联卡种">
              <el-select v-model="form.ship_config.card_type_id" placeholder="请选择卡种" style="width: 100%; max-width: 420px">
                <el-option v-for="t in cardTypes" :key="t.id" :label="`${t.type_name}（可用 ${t.unused} / 共 ${t.total}）`" :value="t.id" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="form.ship_config.type === 'text'" label="发货内容">
              <el-input v-model="form.ship_config.content" type="textarea" :rows="4" placeholder="买家付款后自动发送的文本内容" />
              <div class="tpl-row">
                <span class="muted text-xs">从模板插入：</span>
                <el-tag v-for="t in templates" :key="t.id" class="tpl-tag" effect="plain" @click="form.ship_config.content = t.content">{{ t.title }}</el-tag>
              </div>
            </el-form-item>
            <el-form-item v-if="form.ship_config.type === 'image'" label="图片地址">
              <el-input v-model="form.ship_config.image" placeholder="https://... 或 /uploads/..." />
            </el-form-item>
            <el-form-item label="发货提示">
              <el-input v-model="form.ship_config.notice" type="textarea" :rows="2" placeholder="随发货一起发送给买家的提示语（可选）" />
            </el-form-item>
            <el-form-item label="规格名称">
              <el-input v-model="form.spec_name" placeholder="如：版本 / 套餐（可选）" style="max-width: 320px" />
            </el-form-item>
            <el-form-item label="第二规格">
              <el-input v-model="form.spec_name2" placeholder="第二种规格名称（可选）" style="max-width: 320px" />
            </el-form-item>
          </el-form>
        </el-tab-pane>
      </el-tabs>

      <div class="foot-bar">
        <el-button @click="router.back()">取消</el-button>
        <el-button plain :loading="saving" @click="save(true)">存入草稿箱</el-button>
        <el-button type="primary" :loading="saving" @click="save(false)">{{ isEdit ? "保存修改" : "发布商品" }}</el-button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { api, getToken } from "../../api.js";
import Thumb from "../../components/Thumb.vue";

const route = useRoute();
const router = useRouter();
const isEdit = computed(() => !!route.params.id);
const tab = ref("info");
const formRef = ref(null);
const saving = ref(false);
const cates = ref([]);
const shops = ref([]);
const rules = ref([]);
const templates = ref([]);
const cardTypes = ref([]);
const picUrlInput = ref("");

const form = reactive({
  goods_id: "",
  title: "",
  description: "",
  pics: [],
  category_id: null,
  price: 0,
  nick_id: "",
  item_status: 1,
  spec_name: "",
  spec_name2: "",
  ship_config: { type: "card", card_type_id: null, content: "", image: "", notice: "" },
});
const rules_ = {
  title: [{ required: true, message: "请填写宝贝标题", trigger: "blur" }],
  description: [{ required: true, message: "请填写宝贝描述", trigger: "blur" }],
  category_id: [{ required: true, message: "请选择商品分类", trigger: "change" }],
  price: [{ required: true, message: "请填写售价", trigger: "change" }],
};
const rulesForm = rules_;
const currentRule = computed(() => rules.value.find((r) => r.type === form.ship_config.type));

function addPicByUrl() {
  if (!picUrlInput.value) return;
  if (form.pics.length >= 10) return ElMessage.warning("最多上传 10 张图片");
  form.pics.push(picUrlInput.value.trim());
  picUrlInput.value = "";
}
async function onPick(e) {
  const files = e.target.files;
  if (!files || !files.length) return;
  const fd = new FormData();
  fd.append("file", files[0]);
  try {
    const { data } = await api.upload("/upload", fd);
    form.pics.push(data[0].url);
    ElMessage.success("图片已上传");
  } catch (err) { ElMessage.error(err.message); }
  e.target.value = "";
}

async function save(asDraft) {
  try {
    await formRef.value.validate();
  } catch (e) { return ElMessage.warning("请先完善商品信息"); }
  const payload = {
    goods_id: form.goods_id || undefined,
    title: isEdit.value ? form.title : form.title.trim(),
    description: form.description,
    pics: form.pics,
    category_id: form.category_id,
    price: form.price,
    nick_id: form.nick_id,
    item_status: form.item_status,
    spec_name: form.spec_name,
    spec_name2: form.spec_name2,
    ship_config: form.ship_config,
  };
  const sc = form.ship_config;
  payload.is_config_ship = (sc.type === "card" && sc.card_type_id) || (sc.type === "text" && sc.content) || (sc.type === "image" && sc.image) ? 1 : 0;
  saving.value = true;
  try {
    if (asDraft && !form.goods_id) {
      const { msg } = await api.post("/product/draft/save", {
        title: form.title, store_name: shops.value.find((s) => s.zhanghu === form.nick_id)?.name || "",
        category_name: cates.value.find((c) => c.value === form.category_id)?.label || "", payload,
      });
      ElMessage.success(msg || "已存入草稿箱");
      router.push("/product/product_draft");
      return;
    }
    const { msg, data } = await api.post("/product/product/save", payload);
    ElMessage.success(msg || "保存成功");
    if (!form.goods_id) router.replace(`/product/add_product/${data.goods_id}`);
    else loadDetail();
  } catch (e) { ElMessage.error(e.message); } finally { saving.value = false; }
}

async function loadDetail() {
  if (!isEdit.value) return;
  try {
    const { data } = await api.get(`/product/product/detail/${route.params.id}`);
    Object.assign(form, {
      goods_id: data.goods_id, title: data.title, description: data.description || "", pics: data.pics || [],
      category_id: data.category_id || null, price: Number(data.price || 0), nick_id: data.nick_id || "",
      item_status: data.item_status, spec_name: data.spec_name || "", spec_name2: data.spec_name2 || "",
      ship_config: { type: "card", card_type_id: null, content: "", image: "", notice: "", ...(data.ship_config || {}) },
    });
  } catch (e) { ElMessage.error(e.message); }
}

onMounted(async () => {
  try {
    const [c, s, r, t, ct] = await Promise.all([
      api.get("/product/category/cascader/1"), api.get("/home/getdianpu"), api.get("/product/product/get_rule"),
      api.get("/product/product/get_template"), api.get("/card/card_type", { page: 1, limit: 100 }),
    ]);
    cates.value = c.data || [];
    shops.value = s.data || [];
    rules.value = r.data.list || [];
    templates.value = t.data.list || [];
    cardTypes.value = ct.data.list || [];
    if (!form.nick_id && shops.value.length) form.nick_id = shops.value[0].zhanghu;
  } catch (e) { /* ignore */ }
  loadDetail();
});
</script>

<style scoped>
.head-bar { display: flex; align-items: center; padding: 12px 16px; }
.edit-form { max-width: 860px; padding-top: 8px; }
.upload-wrap { display: flex; flex-wrap: wrap; gap: 10px; }
.up-item { position: relative; }
.up-del {
  position: absolute; top: -6px; right: -6px; width: 18px; height: 18px; border-radius: 50%; background: #ef4444; color: #fff;
  display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 11px;
}
.up-add {
  width: 56px; height: 56px; border: 1px dashed #c7d2e5; border-radius: 8px; display: flex; align-items: center; justify-content: center;
  color: #94a3b8; cursor: pointer; background: #f8fafc;
}
.up-add:hover { border-color: var(--el-color-primary); color: var(--el-color-primary); }
.tpl-row { margin-top: 8px; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.tpl-tag { cursor: pointer; }
.foot-bar { display: flex; justify-content: center; gap: 12px; padding: 18px 0 6px; border-top: 1px solid #f1f4f9; margin-top: 8px; }
</style>

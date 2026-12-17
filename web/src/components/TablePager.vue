<template>
  <div class="pager">
    <span v-if="total > 0" class="pager-tip">共 {{ total }} 条</span>
    <el-pagination
      :current-page="page"
      :page-size="limit"
      :page-sizes="pageSizes"
      :total="total"
      :layout="layout"
      background
      @update:current-page="(v) => emit('update:page', v)"
      @update:page-size="(v) => emit('update:limit', v)"
      @current-change="(v) => emit('change', v)"
    />
  </div>
</template>

<script setup>
defineProps({
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  limit: { type: Number, default: 15 },
  pageSizes: { type: Array, default: () => [10, 15, 20, 50, 100] },
  layout: { type: String, default: "sizes, prev, pager, next, jumper" },
});
const emit = defineEmits(["update:page", "update:limit", "change"]);
</script>

<style scoped>
.pager { display: flex; align-items: center; justify-content: flex-end; gap: 12px; margin-top: 14px; flex-wrap: wrap; }
.pager-tip { color: #6b7280; font-size: 13px; }
.pager :deep(.el-pagination) { margin-top: 0; }
</style>

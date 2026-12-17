<template>
  <div class="thumb" :class="[size, { round }]">
    <img v-if="src && !failed" :src="src" :alt="alt" @error="failed = true" />
    <el-icon v-else :size="size === 'sm' ? 16 : 20"><Picture /></el-icon>
  </div>
</template>

<script setup>
import { ref, watch } from "vue";
const props = defineProps({
  src: { type: String, default: "" },
  alt: { type: String, default: "" },
  size: { type: String, default: "md" },
  round: { type: Boolean, default: false },
});
const failed = ref(false);
watch(() => props.src, () => (failed.value = false));
</script>

<style scoped>
.thumb {
  width: 56px; height: 56px; border-radius: 8px; overflow: hidden; flex: none;
  background: linear-gradient(135deg, #e9f0ff, #f3efff); display: flex; align-items: center; justify-content: center;
  color: #8aa0cf; border: 1px solid #e6ebf5;
}
.thumb.sm { width: 40px; height: 40px; border-radius: 6px; }
.thumb.lg { width: 96px; height: 96px; }
.thumb.round { border-radius: 50%; }
.thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style>

<template>
  <div ref="el" class="vchart" :style="{ height: height + 'px' }"></div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref, watch, nextTick } from "vue";
import * as echarts from "echarts";

const props = defineProps({
  option: { type: Object, required: true },
  height: { type: [Number, String], default: 320 },
});

const el = ref(null);
let chart = null;
let ro = null;

function render() {
  if (!el.value) return;
  if (!chart) chart = echarts.init(el.value);
  chart.setOption(props.option || {}, true);
}
function resize() {
  chart && chart.resize();
}

onMounted(() => {
  nextTick(render);
  ro = new ResizeObserver(() => resize());
  ro.observe(el.value);
});
watch(() => props.option, () => nextTick(render), { deep: true });
onBeforeUnmount(() => {
  ro && ro.disconnect();
  chart && chart.dispose();
  chart = null;
});
</script>

<style scoped>
.vchart { width: 100%; }
</style>

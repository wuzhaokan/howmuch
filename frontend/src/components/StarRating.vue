<script setup>
import { computed } from 'vue';
import { scoreToStars, starsToScore } from '../constants';

// modelValue：数据库存的 1-10 分。组件内部按星数展示/交互。
const props = defineProps({
  modelValue: { type: Number, default: 5 },
  readonly: { type: Boolean, default: false },
});
const emit = defineEmits(['update:modelValue']);

const filled = computed(() => scoreToStars(props.modelValue));

function pick(i) {
  if (props.readonly) return;
  emit('update:modelValue', starsToScore(i)); // i 为 1-5 星 → 折算回 1-10 分
}
</script>

<template>
  <div class="inline-flex items-center gap-1" :class="readonly ? 'pointer-events-none' : 'cursor-pointer'">
    <button
      v-for="i in 5"
      :key="i"
      type="button"
      class="text-xl leading-none transition-transform"
      :class="[
        i <= filled ? 'text-amber-400' : 'text-slate-200',
        readonly ? '' : 'hover:scale-110 active:scale-95',
      ]"
      @click="pick(i)"
    >★</button>
  </div>
</template>

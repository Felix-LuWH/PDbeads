<script setup lang="ts">
/**
 * 颜色使用统计：横向滚动色块条 + 名称 + 数量。
 * 点击某一颜色：画布上仅该色号高亮（与 BeadCanvas highlightBeadId 联动）。
 */
import { computed } from 'vue';
import type { ConvertResult } from '@/utils/converter';

const props = defineProps<{
  result: ConvertResult | null;
  /** 当前选中的调色板 id（如 D5、H2），与画布高亮一致 */
  selectedBeadId: string | null;
}>();

const emit = defineEmits<{
  (e: 'select', id: string | null): void;
}>();

const items = computed(() => {
  if (!props.result) return [];
  return props.result.usedColors.map((c) => ({
    color: c,
    count: props.result!.counts.get(c.id) ?? 0,
  }));
});

function toggle(id: string) {
  emit('select', props.selectedBeadId === id ? null : id);
}

function onChipKey(e: KeyboardEvent, id: string) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    toggle(id);
  }
}
</script>

<template>
  <section v-if="result" class="usage card">
    <view class="usage__head">
      <view class="usage__head-row">
        <text class="usage__title">用到的颜色</text>
        <text class="usage__total text-tabular">{{ items.length }} 种 · 共 {{ result.cells.length.toLocaleString() }} 颗</text>
      </view>
      <text class="usage__hint">点击色块在图上高亮该色</text>
    </view>
    <scroll-view class="usage__scroll" scroll-x show-scrollbar="false">
      <view class="usage__list">
        <view
          v-for="it in items"
          :key="it.color.id"
          class="chip"
          role="button"
          tabindex="0"
          :class="{ 'chip--selected': selectedBeadId === it.color.id }"
          :aria-pressed="selectedBeadId === it.color.id"
          :aria-label="`高亮色号 ${it.color.id} ${it.color.name}，共 ${it.count} 颗`"
          @click="toggle(it.color.id)"
          @keydown="(e: KeyboardEvent) => onChipKey(e, it.color.id)"
        >
          <view class="chip__swatch" :style="{ background: it.color.hex }" aria-hidden="true" />
          <view class="chip__meta">
            <text class="chip__name">{{ it.color.id }}·{{ it.color.name }}</text>
            <text class="chip__count text-tabular">{{ it.count.toLocaleString() }} 颗</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </section>
</template>

<style lang="scss" scoped>
.usage {
  padding: var(--s-4) 0 var(--s-3);
}
.usage__head {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
  padding: 0 var(--s-5) var(--s-3);
}
.usage__head-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--s-3);
  flex-wrap: wrap;
}
.usage__title {
  font-size: var(--fs-md);
  font-weight: 600;
  color: var(--c-text);
}
.usage__total {
  font-size: var(--fs-xs);
  color: var(--c-text-secondary);
}
.usage__hint {
  font-size: var(--fs-xs);
  color: var(--c-text-secondary);
}
.usage__scroll { width: 100%; }
.usage__list {
  display: inline-flex;
  gap: var(--s-2);
  padding: 0 var(--s-5);
}
.chip {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
  background: var(--c-surface);
  border: 2px solid var(--c-border);
  border-radius: var(--r-pill);
  padding: 8px 14px 8px 8px;
  min-height: 44px;
  cursor: pointer;
  outline: none;
  transition:
    border-color var(--d-base) var(--ease-out),
    background-color var(--d-base) var(--ease-out),
    box-shadow var(--d-base) var(--ease-out);
}
.chip:active {
  transform: scale(0.98);
}
.chip:focus-visible {
  outline: 2px solid var(--c-brand);
  outline-offset: 2px;
}
.chip--selected {
  border-color: var(--c-brand);
  background: var(--c-brand-soft);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--c-brand) 35%, transparent);
}
.chip__swatch {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid rgba(0, 0, 0, 0.08);
  flex-shrink: 0;
}
.chip--selected .chip__swatch {
  border-color: var(--c-brand);
  box-shadow: 0 0 0 2px var(--c-surface);
}
.chip__meta {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}
.chip__name {
  font-size: 12px;
  color: var(--c-text);
  font-weight: 600;
}
.chip__count {
  font-size: 11px;
  color: var(--c-text-secondary);
  margin-top: 2px;
}
.chip--selected .chip__name {
  color: var(--c-brand-strong);
}
.chip--selected .chip__count {
  color: var(--c-text-secondary);
}
@media (prefers-reduced-motion: reduce) {
  .chip { transition: none; }
  .chip:active { transform: none; }
}
</style>

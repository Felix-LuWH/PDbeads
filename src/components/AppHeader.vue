<script setup lang="ts">
import AppIcon from './AppIcon.vue';

defineProps<{
  /** 顶部右侧操作区是否显示豆数统计 */
  beadCount?: number;
}>();
</script>

<template>
  <header class="hdr" role="banner">
    <view class="hdr__inner">
      <view class="hdr__brand">
        <view class="hdr__logo" aria-hidden="true">
          <view class="hdr__logo-dot hdr__logo-dot--a" />
          <view class="hdr__logo-dot hdr__logo-dot--b" />
          <view class="hdr__logo-dot hdr__logo-dot--c" />
          <view class="hdr__logo-dot hdr__logo-dot--d" />
        </view>
        <view class="hdr__title">
          <text class="hdr__name">PDbeads</text>
          <text class="hdr__sub">把照片变成拼豆图</text>
        </view>
      </view>

      <view v-if="beadCount" class="hdr__chip" role="status">
        <AppIcon name="sparkles" :size="14" />
        <text class="text-tabular">{{ beadCount.toLocaleString() }} 颗豆</text>
      </view>
    </view>
  </header>
</template>

<style lang="scss" scoped>
.hdr {
  position: sticky;
  top: 0;
  z-index: 20;
  padding-top: var(--safe-top);
  background: color-mix(in srgb, var(--c-bg) 86%, transparent);
  backdrop-filter: saturate(140%) blur(12px);
  -webkit-backdrop-filter: saturate(140%) blur(12px);
  border-bottom: 1px solid var(--c-border);
}
.hdr__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--s-3) var(--s-5);
  gap: var(--s-3);
}
.hdr__brand {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  min-width: 0;
}
.hdr__logo {
  width: 36px;
  height: 36px;
  border-radius: var(--r-md);
  background: var(--c-brand-soft);
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 3px;
  padding: 6px;
  flex-shrink: 0;
}
.hdr__logo-dot {
  border-radius: 50%;
  &--a { background: var(--c-brand); }
  &--b { background: var(--c-accent); }
  &--c { background: #FAD02E; }
  &--d { background: #1E73E8; }
}
.hdr__title {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.hdr__name {
  font-size: var(--fs-lg);
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--c-text);
  line-height: 1.1;
}
.hdr__sub {
  font-size: var(--fs-xs);
  color: var(--c-text-secondary);
  margin-top: 2px;
}
.hdr__chip {
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
  padding: 6px 10px;
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-pill);
  font-size: var(--fs-xs);
  color: var(--c-text-secondary);
  box-shadow: var(--sh-1);
}
</style>

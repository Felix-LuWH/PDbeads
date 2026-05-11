<script setup lang="ts">
/**
 * 轻量 Toast：通过 useToast() 调用，自动 3s 关闭。
 * 使用 aria-live=polite，不抢夺焦点（toast-accessibility）。
 */
import { ref, watch } from 'vue';
import { toastState } from '@/utils/toast';
import AppIcon from './AppIcon.vue';

const visible = ref(false);
let hideTimer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => toastState.value.token,
  () => {
    if (!toastState.value.message) return;
    visible.value = true;
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => (visible.value = false), toastState.value.duration);
  },
);
</script>

<template>
  <view
    v-show="visible"
    class="toast"
    :class="`toast--${toastState.kind}`"
    role="status"
    aria-live="polite"
  >
    <AppIcon :name="toastState.kind === 'success' ? 'check' : 'sparkles'" :size="16" />
    <text>{{ toastState.message }}</text>
  </view>
</template>

<style lang="scss" scoped>
.toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--safe-bottom) + 96px);
  transform: translateX(-50%);
  z-index: 50;
  display: inline-flex;
  align-items: center;
  gap: var(--s-2);
  background: rgba(15, 17, 21, 0.92);
  color: #fff;
  padding: 10px 16px;
  border-radius: var(--r-pill);
  font-size: var(--fs-sm);
  box-shadow: var(--sh-3);
  max-width: calc(100vw - 32px);
  animation: toast-in var(--d-base) var(--ease-out);
}
@keyframes toast-in {
  from { opacity: 0; transform: translate(-50%, 8px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
.toast--success { background: var(--c-success); color: #fff; }
.toast--error   { background: var(--c-danger); color: #fff; }
.toast--info    { background: rgba(15, 17, 21, 0.92); color: #fff; }
@media (prefers-color-scheme: dark) {
  .toast--info { background: rgba(243, 244, 246, 0.92); color: #111; }
}
</style>

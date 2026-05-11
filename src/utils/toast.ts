/**
 * 全局 Toast 状态：reactive ref 由 Toast.vue 监听。
 * token 用作"重新触发"的信号，即使 message 内容一致也会重新展示。
 */
import { ref } from 'vue';

export type ToastKind = 'info' | 'success' | 'error';

interface ToastState {
  message: string;
  kind: ToastKind;
  duration: number;
  token: number;
}

export const toastState = ref<ToastState>({
  message: '',
  kind: 'info',
  duration: 3000,
  token: 0,
});

export function showToast(message: string, kind: ToastKind = 'info', duration = 3000): void {
  toastState.value = {
    message,
    kind,
    duration,
    token: toastState.value.token + 1,
  };
}

/**
 * 谨慎使用的触觉反馈：仅在 H5 端且用户未禁用时触发。
 * 调用方需要明确语义（例如转换完成、保存成功）。
 */
export function vibrate(pattern: number | number[] = 12): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try { navigator.vibrate(pattern); } catch { /* ignore */ }
  }
}

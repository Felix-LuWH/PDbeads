/**
 * 通用防抖：在 wait 毫秒内连续触发只执行最后一次。
 * 用于滑块拖动等高频事件，避免重复触发耗时的图像处理。
 */
export function debounce<T extends (...args: never[]) => void>(
  fn: T,
  wait = 300,
): T & { cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const wrapper = ((...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, wait);
  }) as T & { cancel: () => void };
  wrapper.cancel = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
  return wrapper;
}

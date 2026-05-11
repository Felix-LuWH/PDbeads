<script setup lang="ts">
/**
 * 拼豆图预览组件（H5）：
 * - 在 mounted 时通过 document.createElement('canvas') 创建原生 canvas，
 *   挂到容器内；这样不会被 uni-app 编译为 <uni-canvas>，避免 H5 跨端歧义。
 * - 双击切换 1× / 2.4× 缩放（移动端常见交互）
 * - 双指捏合缩放（pinch）：连续可调，范围约 25%～500%
 * - 容器自带 overflow:auto，单指拖动滚动；捏合时阻止默认避免整页缩放
 *
 * 后续如需迁移到小程序/App，可在此组件内做 platform 分支：
 *   - H5: 原生 canvas + DPR
 *   - 小程序: <canvas type="2d" canvas-id="xxx"> + uni.createCanvasContext
 */
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import {
  drawBeadsToCanvas,
  type ConvertResult,
  type DrawOptions,
} from '@/utils/converter';

const props = defineProps<{
  result: ConvertResult | null;
  showGrid: boolean;
  asDots: boolean;
  showLabels: boolean;
  /** 分格间隔：每 N 颗豆画一条加粗深色线；0 表示关闭 */
  subgridStep: number;
  /** 在画布上高亮该色号（与下方「用到的颜色」联动）；null 表示不高亮 */
  highlightBeadId: string | null;
  /** 容器最大尺寸（CSS px），默认随父级 */
  maxSize?: number;
}>();

const wrapRef = ref<HTMLDivElement | null>(null);
const stageRef = ref<HTMLDivElement | null>(null);
const scale = ref(1);
/** 捏合过程中关闭 CSS transition，避免拖影 */
const isPinching = ref(false);
let canvasEl: HTMLCanvasElement | null = null;

const MIN_SCALE = 0.25;
const MAX_SCALE = 5;

function clampScale(s: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, s));
}

function touchDistance(a: Touch, b: Touch): number {
  const dx = a.clientX - b.clientX;
  const dy = a.clientY - b.clientY;
  return Math.hypot(dx, dy);
}

let pinchActive = false;
let pinchStartDist = 0;
let pinchStartScale = 1;

function onPinchTouchStart(e: TouchEvent) {
  if (e.touches.length === 2) {
    pinchActive = true;
    isPinching.value = true;
    pinchStartDist = touchDistance(e.touches[0], e.touches[1]);
    if (pinchStartDist < 4) pinchStartDist = 4;
    pinchStartScale = scale.value;
  }
}

function onPinchTouchMove(e: TouchEvent) {
  if (e.touches.length < 2) return;
  // 第二指稍晚落下时，部分浏览器不会在 touchstart 里就给满 2 点，这里补初始化
  if (!pinchActive) {
    pinchActive = true;
    isPinching.value = true;
    pinchStartDist = touchDistance(e.touches[0], e.touches[1]);
    if (pinchStartDist < 4) pinchStartDist = 4;
    pinchStartScale = scale.value;
  }
  e.preventDefault();
  const d = touchDistance(e.touches[0], e.touches[1]);
  scale.value = clampScale(pinchStartScale * (d / pinchStartDist));
}

function onPinchTouchEnd(e: TouchEvent) {
  if (e.touches.length < 2) {
    pinchActive = false;
    isPinching.value = false;
  }
}

/** Ctrl+滚轮（触控板捏合模拟）桌面端缩放 */
function onWheelZoom(e: WheelEvent) {
  if (!e.ctrlKey) return;
  e.preventDefault();
  const factor = e.deltaY < 0 ? 1.06 : 1 / 1.06;
  scale.value = clampScale(scale.value * factor);
}

let detachPinch: (() => void) | null = null;

function attachPinchToWrap(el: HTMLElement) {
  detachPinch?.();
  detachPinch = null;
  el.addEventListener('touchstart', onPinchTouchStart, { passive: true });
  el.addEventListener('touchmove', onPinchTouchMove, { passive: false });
  el.addEventListener('touchend', onPinchTouchEnd, { passive: true });
  el.addEventListener('touchcancel', onPinchTouchEnd, { passive: true });
  el.addEventListener('wheel', onWheelZoom, { passive: false });
  detachPinch = () => {
    el.removeEventListener('touchstart', onPinchTouchStart);
    el.removeEventListener('touchmove', onPinchTouchMove);
    el.removeEventListener('touchend', onPinchTouchEnd);
    el.removeEventListener('touchcancel', onPinchTouchEnd);
    el.removeEventListener('wheel', onWheelZoom);
  };
}

function ensureCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!canvasEl) {
    canvasEl = document.createElement('canvas');
    canvasEl.className = 'canvas__el';
    canvasEl.setAttribute('role', 'img');
  }
  if (stageRef.value && canvasEl.parentNode !== stageRef.value) {
    stageRef.value.appendChild(canvasEl);
  }
  return canvasEl;
}

/**
 * 自适应单格像素：
 * - 默认情况下让整张图刚好填满容器
 * - 一旦开启「显示色号」，单格强制 ≥ LABEL_MIN_CELL，保证文字可读；
 *   此时 canvas 总尺寸可能超出容器，由 .canvas__wrap overflow:auto 提供滚动
 */
const LABEL_MIN_CELL = 18;
function computeCellSize(): number {
  const r = props.result;
  const wrap = wrapRef.value;
  if (!r || !wrap) return 12;
  const maxW = wrap.clientWidth - 16;
  const maxH = (props.maxSize ?? wrap.clientHeight) - 16;
  const sx = Math.floor(maxW / r.cols);
  const sy = Math.floor(maxH / r.rows);
  const fit = Math.max(2, Math.min(sx, sy));
  if (props.showLabels) return Math.max(LABEL_MIN_CELL, fit);
  return fit;
}

function buildDrawOptions(): DrawOptions {
  return {
    cellSize: computeCellSize(),
    showGrid: props.showGrid,
    asDots: props.asDots,
    showLabels: props.showLabels,
    subgridStep: props.subgridStep,
    highlightBeadId: props.highlightBeadId,
    background: '#FFFFFF',
    gridColor: 'rgba(0,0,0,0.12)',
    subgridColor: 'rgba(15,17,21,0.72)',
  };
}

function render() {
  const r = props.result;
  if (!r) return;
  const canvas = ensureCanvas();
  if (!canvas) return;
  drawBeadsToCanvas(canvas, r, buildDrawOptions());
  if (props.result) {
    canvas.setAttribute('aria-label', `${props.result.cols} × ${props.result.rows} 拼豆图预览`);
  }
}

/** 部分浏览器 / WebView 对超大 canvas 的 toDataURL 会失败，导出时限制单边像素 */
const MAX_EXPORT_EDGE = 4096;

/** 导出完整拼豆图（不含颜色选中蒙层/描边，避免误存筛选视图） */
function exportPng(): string | null {
  const r = props.result;
  if (!r) return null;
  const canvas = ensureCanvas();
  if (!canvas) return null;
  const opts = { ...buildDrawOptions(), highlightBeadId: null };
  drawBeadsToCanvas(canvas, r, opts);

  try {
    const w = canvas.width;
    const h = canvas.height;
    if (w < 1 || h < 1) return null;

    let url: string;
    if (w > MAX_EXPORT_EDGE || h > MAX_EXPORT_EDGE) {
      const scale = Math.min(MAX_EXPORT_EDGE / w, MAX_EXPORT_EDGE / h);
      const out = document.createElement('canvas');
      out.width = Math.max(1, Math.floor(w * scale));
      out.height = Math.max(1, Math.floor(h * scale));
      const octx = out.getContext('2d');
      if (!octx) return null;
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(canvas, 0, 0, out.width, out.height);
      url = out.toDataURL('image/png');
    } else {
      url = canvas.toDataURL('image/png');
    }

    if (!url || url.length < 32 || url === 'data:,') return null;
    return url;
  } catch {
    return null;
  } finally {
    requestAnimationFrame(() => render());
  }
}

function toggleZoom() {
  scale.value = scale.value === 1 ? 2.4 : 1;
}

function resetZoom() {
  scale.value = 1;
}

const transformStyle = computed(() => ({
  transform: `scale(${scale.value})`,
  transition: isPinching.value ? 'none' : undefined,
}));

function onResize() { render(); }

watch(() => props.result, () => {
  if (props.result) {
    requestAnimationFrame(render);
  }
});

// 纯视觉 prop 变化只需重绘，不需要重算像素匹配
watch(
  () => [props.showGrid, props.asDots, props.showLabels, props.subgridStep, props.highlightBeadId],
  () => {
    if (props.result) requestAnimationFrame(render);
  },
);

// 切换「显示色号」时复位 CSS 缩放：避免叠加 transform 把刚画出的文字又模糊掉
watch(() => props.showLabels, () => { scale.value = 1; });

watch(
  [() => wrapRef.value, () => props.result],
  async () => {
    detachPinch?.();
    detachPinch = null;
    await nextTick();
    if (wrapRef.value && props.result) {
      attachPinchToWrap(wrapRef.value);
      requestAnimationFrame(render);
    }
  },
  { immediate: true },
);

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onResize);
  }
});

onBeforeUnmount(() => {
  detachPinch?.();
  detachPinch = null;
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', onResize);
  }
});

defineExpose({ render, exportPng, resetZoom });
</script>

<template>
  <view class="canvas card">
    <view v-if="!result" class="canvas__empty">
      <view class="canvas__empty-art" aria-hidden="true">
        <view class="art-bead art-bead--1" />
        <view class="art-bead art-bead--2" />
        <view class="art-bead art-bead--3" />
        <view class="art-bead art-bead--4" />
        <view class="art-bead art-bead--5" />
        <view class="art-bead art-bead--6" />
        <view class="art-bead art-bead--7" />
        <view class="art-bead art-bead--8" />
        <view class="art-bead art-bead--9" />
      </view>
      <text class="canvas__empty-title">还没有图片</text>
      <text class="canvas__empty-sub">从下方选一张照片，立即生成默认 32×32 的拼豆预览</text>
    </view>

    <view
      v-else
      class="canvas__wrap-outer"
      role="img"
      :aria-label="`${result.cols} × ${result.rows} 拼豆图预览，双指捏合缩放，双击切换缩放`"
    >
      <!-- 用原生 div 承载，保证 ref 拿到的是真实 DOM 节点（uni-view 是组件实例） -->
      <div
        ref="wrapRef"
        class="canvas__wrap"
        @dblclick="toggleZoom"
      >
        <div ref="stageRef" class="canvas__stage" :style="transformStyle"></div>
      </div>

      <view class="canvas__hud">
        <text>{{ result.cols }} × {{ result.rows }}</text>
        <text class="canvas__hud-sep">·</text>
        <text>{{ result.usedColors.length }} 种色</text>
        <text class="canvas__hud-sep">·</text>
        <text class="text-tabular">{{ Math.round(scale * 100) }}%</text>
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
.canvas {
  position: relative;
  min-height: 280px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0;
}
.canvas__empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--s-3);
  padding: var(--s-7) var(--s-5);
  color: var(--c-text-secondary);
  text-align: center;
}
.canvas__empty-title {
  font-size: var(--fs-lg);
  font-weight: 600;
  color: var(--c-text);
}
.canvas__empty-sub {
  font-size: var(--fs-sm);
  color: var(--c-text-secondary);
  max-width: 24ch;
  line-height: var(--lh-normal);
}
.canvas__empty-art {
  display: grid;
  grid-template-columns: repeat(3, 22px);
  grid-template-rows: repeat(3, 22px);
  gap: 6px;
  margin-bottom: var(--s-2);
}
.art-bead {
  border-radius: 50%;
  animation: bobble 2.4s var(--ease-out) infinite;
  &--1 { background: #FF6B6B; animation-delay: 0s; }
  &--2 { background: #FAD02E; animation-delay: 0.1s; }
  &--3 { background: #4ECDC4; animation-delay: 0.2s; }
  &--4 { background: #FBD3DE; animation-delay: 0.3s; }
  &--5 { background: #1E73E8; animation-delay: 0.4s; }
  &--6 { background: #7AC74F; animation-delay: 0.5s; }
  &--7 { background: #7B4FB7; animation-delay: 0.6s; }
  &--8 { background: #F26430; animation-delay: 0.7s; }
  &--9 { background: #2FA84F; animation-delay: 0.8s; }
}
@keyframes bobble {
  0%, 100% { transform: translateY(0); opacity: 0.7; }
  50% { transform: translateY(-3px); opacity: 1; }
}
@media (prefers-reduced-motion: reduce) {
  .art-bead { animation: none; opacity: 0.85; }
}

.canvas__wrap-outer {
  position: relative;
  flex: 1;
  display: flex;
  min-height: 0;
}
.canvas__wrap {
  position: relative;
  flex: 1;
  width: 100%;
  overflow: auto;
  display: flex;
  /*
   * 用 margin:auto 在 stage 上做居中，配合 flex 容器：
   * 内容小于容器 → 居中；大于容器 → 起点贴左/上、可滚动到尽头
   * （flex align-items:center 在 child 超出时会无法滚动到起点）
   */
  padding: var(--s-3);
  background:
    linear-gradient(45deg, var(--c-surface-2) 25%, transparent 25%) -8px 0 / 16px 16px,
    linear-gradient(-45deg, var(--c-surface-2) 25%, transparent 25%) -8px 0 / 16px 16px,
    linear-gradient(45deg, transparent 75%, var(--c-surface-2) 75%) 0 8px / 16px 16px,
    linear-gradient(-45deg, transparent 75%, var(--c-surface-2) 75%) 0 8px / 16px 16px,
    var(--c-surface);
  -webkit-overflow-scrolling: touch;
  /* 允许单指滚动画布；双指捏合在脚本里处理 */
  touch-action: pan-x pan-y;
}
.canvas__stage {
  transform-origin: center;
  transition: transform var(--d-slow) var(--ease-out);
  display: inline-flex;
  line-height: 0;
  margin: auto;
}
:deep(.canvas__el) {
  display: block;
  border-radius: 4px;
  box-shadow: var(--sh-2);
  image-rendering: pixelated;
}
.canvas__hud {
  position: absolute;
  bottom: var(--s-3);
  right: var(--s-3);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: rgba(15, 17, 21, 0.65);
  color: #fff;
  font-size: var(--fs-xs);
  padding: 4px 10px;
  border-radius: var(--r-pill);
  pointer-events: none;
  backdrop-filter: blur(8px);
}
.canvas__hud-sep { opacity: 0.55; }
</style>

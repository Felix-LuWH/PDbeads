<script setup lang="ts">
/**
 * 主页面：上传图片 → 实时转换 → 预览 → 保存/分享/导出。
 *
 * 性能策略：
 * - 大图（>2000px）在加载时压缩到 1024px 内再处理（README 要求）
 * - 滑块变化使用 300ms 防抖触发重算
 * - 转换在主线程同步执行（MARD 221 色 × 100×100 网格量级），UI 用 isProcessing 兜底
 */
import { ref, computed, onMounted, watch } from 'vue';
import AppHeader from '@/components/AppHeader.vue';
import ControlPanel from '@/components/ControlPanel.vue';
import BeadCanvas from '@/components/BeadCanvas.vue';
import PaletteUsage from '@/components/PaletteUsage.vue';
import Toast from '@/components/Toast.vue';
import AppIcon from '@/components/AppIcon.vue';
import { convertImageToBeads, serializeResult, type ConvertResult } from '@/utils/converter';
import { sharePngOrDownload, downloadText } from '@/utils/save';
import { showToast, vibrate } from '@/utils/toast';
import { debounce } from '@/utils/debounce';

const cols = ref(32);
const rows = ref(32);
const lockAspect = ref(true);
const showGrid = ref(true);
const asDots = ref(false);
const showLabels = ref(false);
const subgridStep = ref(0); // 0 = 不分格；常用 5 / 52 / 104
const collapsed = ref(false);
const isProcessing = ref(false);

const MAX_GRID = 120; // 支持到 104×104（两块标准板拼接）+ 余量

const sourceImage = ref<HTMLImageElement | null>(null);
const sourceAspect = ref<number | null>(null);
const result = ref<ConvertResult | null>(null);

const beadCanvasRef = ref<InstanceType<typeof BeadCanvas> | null>(null);

/** 与「用到的颜色」联动：画布上仅高亮该色号 */
const highlightBeadId = ref<string | null>(null);

const totalBeads = computed(() => result.value?.cells.length ?? 0);

const MAX_RAW = 2000;
const MAX_TARGET = 1024;

/** 把过大的图片用临时 canvas 压缩，返回新的 HTMLImageElement */
function downscaleIfNeeded(img: HTMLImageElement): Promise<HTMLImageElement> {
  return new Promise((resolve) => {
    const { naturalWidth: w, naturalHeight: h } = img;
    if (Math.max(w, h) <= MAX_RAW) {
      resolve(img);
      return;
    }
    const ratio = Math.min(MAX_TARGET / w, MAX_TARGET / h);
    const nw = Math.round(w * ratio);
    const nh = Math.round(h * ratio);
    const c = document.createElement('canvas');
    c.width = nw;
    c.height = nh;
    const ctx = c.getContext('2d');
    if (!ctx) { resolve(img); return; }
    ctx.drawImage(img, 0, 0, nw, nh);
    const out = new Image();
    out.onload = () => resolve(out);
    out.src = c.toDataURL('image/png');
  });
}

async function handleFile(file: File) {
  if (!file.type.startsWith('image/')) {
    showToast('请选择图片文件', 'error');
    return;
  }
  isProcessing.value = true;
  try {
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    URL.revokeObjectURL(url);
    const ready = await downscaleIfNeeded(img);

    sourceImage.value = ready;
    sourceAspect.value = ready.naturalWidth / ready.naturalHeight;

    if (lockAspect.value && sourceAspect.value) {
      rows.value = clamp(Math.round(cols.value / sourceAspect.value), 8, MAX_GRID);
    }

    convert();
  } catch (e) {
    console.error(e);
    showToast('图片读取失败，请换一张试试', 'error');
  } finally {
    isProcessing.value = false;
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function convert() {
  if (!sourceImage.value) return;
  isProcessing.value = true;
  try {
    const r = convertImageToBeads(sourceImage.value, {
      cols: cols.value,
      rows: rows.value,
    });
    result.value = r;
    highlightBeadId.value = null;
    requestAnimationFrame(() => beadCanvasRef.value?.render());
  } catch (e) {
    console.error(e);
    showToast('转换失败', 'error');
  } finally {
    isProcessing.value = false;
  }
}

const convertDebounced = debounce(convert, 300);

// 仅 cols/rows 变化才需要重新像素匹配；showGrid / asDots / showLabels 由 BeadCanvas 内部 watch 处理（仅重绘）
watch([cols, rows], () => {
  if (!sourceImage.value) return;
  convertDebounced();
});

function pickImage(sourceType: 'album' | 'camera') {
  uni.chooseImage({
    count: 1,
    sourceType: [sourceType],
    success: async (res) => {
      const item = res.tempFiles?.[0] ?? res.tempFilePaths?.[0];
      if (!item) return;
      // H5 下 tempFiles 是 File 对象数组；非 H5 下为 path 字符串数组
      if (item instanceof File) {
        handleFile(item);
      } else {
        // 兼容只有 tempFilePath 的端：直接用 url 加载
        const img = await loadImage(item as string);
        const ready = await downscaleIfNeeded(img);
        sourceImage.value = ready;
        sourceAspect.value = ready.naturalWidth / ready.naturalHeight;
        if (lockAspect.value && sourceAspect.value) {
          rows.value = clamp(Math.round(cols.value / sourceAspect.value), 8, MAX_GRID);
        }
        convert();
      }
    },
    fail: (err) => {
      // 用户取消选择不算错误，静默
      if (err && err.errMsg && !/cancel/i.test(err.errMsg)) {
        showToast('打开相册/相机失败', 'error');
      }
    },
  });
}
function onPickFromGallery() { pickImage('album'); }
function onPickFromCamera() { pickImage('camera'); }

function applyPreset(n: number) {
  cols.value = n;
  rows.value = n;
}

function onKeyAction(e: KeyboardEvent, cb: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    cb();
  }
}

async function onSavePng() {
  const dataUrl = beadCanvasRef.value?.exportPng();
  if (!dataUrl) {
    showToast('请先生成预览', 'error');
    return;
  }
  const filename = `pdbeads-${cols.value}x${rows.value}-${Date.now()}.png`;
  const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isIos) {
    showToast('iOS 请长按下方图片并选择「存储到相册」', 'info', 3500);
  }
  try {
    const shared = await sharePngOrDownload({
      title: 'PDbeads 拼豆图',
      text: `${cols.value}×${rows.value} 拼豆图，共 ${totalBeads.value} 颗`,
      filename,
      dataUrl,
    });
    if (!shared) {
      showToast('图片已下载', 'success');
      vibrate(12);
    }
  } catch (e) {
    console.error(e);
    showToast('保存失败', 'error');
  }
}

async function onShare() {
  const dataUrl = beadCanvasRef.value?.exportPng();
  if (!dataUrl) {
    showToast('请先生成预览', 'error');
    return;
  }
  const filename = `pdbeads-${cols.value}x${rows.value}.png`;
  await sharePngOrDownload({
    title: 'PDbeads 拼豆图',
    text: '我用 PDbeads 把照片转成了拼豆图！',
    filename,
    dataUrl,
  });
}

async function onExportJson() {
  if (!result.value) {
    showToast('请先生成预览', 'error');
    return;
  }
  const json = serializeResult(result.value);
  await downloadText(json, `pdbeads-${cols.value}x${rows.value}.json`);
  showToast('网格数据已导出', 'success');
}

onMounted(() => {
  // 仅在 H5 端可用 DOM API 生成示例图；其他端进入时显示空状态等待用户上传
  if (typeof document === 'undefined') return;
  buildSample().then((img) => {
    sourceImage.value = img;
    sourceAspect.value = 1;
    convert();
  });
});

/** 生成一张 256×256 的示例图，让用户首次进来就能看到效果 */
function buildSample(): Promise<HTMLImageElement> {
  return new Promise((resolve) => {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx) { const i = new Image(); i.src = ''; resolve(i); return; }
    const grd = ctx.createLinearGradient(0, 0, size, size);
    grd.addColorStop(0, '#FF6B6B');
    grd.addColorStop(0.5, '#FAD02E');
    grd.addColorStop(1, '#4ECDC4');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, size, size);
    // 一个简单的笑脸
    ctx.fillStyle = '#1F2937';
    ctx.beginPath(); ctx.arc(96, 100, 14, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(160, 100, 14, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#1F2937';
    ctx.beginPath();
    ctx.arc(128, 150, 50, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    const out = new Image();
    out.onload = () => resolve(out);
    out.src = c.toDataURL('image/png');
  });
}
</script>

<template>
  <view class="page">
    <AppHeader :bead-count="totalBeads" />

    <main class="main">
      <BeadCanvas
        ref="beadCanvasRef"
        :result="result"
        :show-grid="showGrid"
        :as-dots="asDots"
        :show-labels="showLabels"
        :subgrid-step="subgridStep"
        :highlight-bead-id="highlightBeadId"
      />

      <ControlPanel
        :cols="cols"
        :rows="rows"
        :lock-aspect="lockAspect"
        :show-grid="showGrid"
        :as-dots="asDots"
        :show-labels="showLabels"
        :subgrid-step="subgridStep"
        :aspect="sourceAspect"
        :collapsed="collapsed"
        :max-size="MAX_GRID"
        @update:cols="cols = $event"
        @update:rows="rows = $event"
        @update:lock-aspect="lockAspect = $event"
        @update:show-grid="showGrid = $event"
        @update:as-dots="asDots = $event"
        @update:show-labels="showLabels = $event"
        @update:subgrid-step="subgridStep = $event"
        @update:collapsed="collapsed = $event"
        @preset="applyPreset"
      />

      <PaletteUsage
        :result="result"
        :selected-bead-id="highlightBeadId"
        @select="highlightBeadId = $event"
      />
    </main>

    <!-- 操作栏：固定在底部，避开手势条 -->
    <nav class="actions" aria-label="主要操作">
      <view class="actions__row actions__row--primary">
        <view
          class="btn btn--primary"
          role="button"
          tabindex="0"
          aria-label="从相册选图"
          @click="onPickFromGallery"
          @keydown="(e: KeyboardEvent) => onKeyAction(e, onPickFromGallery)"
        >
          <AppIcon name="image" :size="20" />
          <text>选图</text>
        </view>
        <view
          class="btn btn--ghost"
          role="button"
          tabindex="0"
          aria-label="使用相机拍照"
          @click="onPickFromCamera"
          @keydown="(e: KeyboardEvent) => onKeyAction(e, onPickFromCamera)"
        >
          <AppIcon name="camera" :size="20" />
          <text>拍照</text>
        </view>
      </view>
      <view class="actions__row actions__row--secondary">
        <view
          class="btn btn--soft"
          role="button"
          tabindex="0"
          :class="{ 'btn--disabled': !result }"
          :aria-disabled="!result"
          @click="result && onSavePng()"
          @keydown="(e: KeyboardEvent) => result && onKeyAction(e, onSavePng)"
        >
          <AppIcon name="download" :size="18" />
          <text>保存图片</text>
        </view>
        <view
          class="btn btn--soft"
          role="button"
          tabindex="0"
          :class="{ 'btn--disabled': !result }"
          :aria-disabled="!result"
          @click="result && onShare()"
          @keydown="(e: KeyboardEvent) => result && onKeyAction(e, onShare)"
        >
          <AppIcon name="share" :size="18" />
          <text>分享</text>
        </view>
        <view
          class="btn btn--soft"
          role="button"
          tabindex="0"
          :class="{ 'btn--disabled': !result }"
          :aria-disabled="!result"
          @click="result && onExportJson()"
          @keydown="(e: KeyboardEvent) => result && onKeyAction(e, onExportJson)"
        >
          <AppIcon name="json" :size="18" />
          <text>导出</text>
        </view>
      </view>
    </nav>

    <view v-if="isProcessing" class="overlay" role="status" aria-live="polite">
      <view class="overlay__inner">
        <view class="spinner" aria-hidden="true" />
        <text>正在生成…</text>
      </view>
    </view>

    <Toast />
  </view>
</template>

<style lang="scss" scoped>
.page {
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background: var(--c-bg);
}
.main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: var(--s-3);
  padding: var(--s-3) var(--s-3) calc(var(--safe-bottom) + 192px);
  max-width: 720px;
  width: 100%;
  margin: 0 auto;
}

/* 让 BeadCanvas 在大屏给一个合理高度 */
.main :deep(.canvas) {
  min-height: clamp(280px, 50vh, 520px);
}

/* ============= Actions ============= */
.actions {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  padding: var(--s-3) var(--s-3) calc(var(--safe-bottom) + var(--s-3));
  background: color-mix(in srgb, var(--c-bg) 92%, transparent);
  backdrop-filter: saturate(160%) blur(16px);
  -webkit-backdrop-filter: saturate(160%) blur(16px);
  border-top: 1px solid var(--c-border);
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}
.actions__row {
  display: grid;
  gap: var(--s-2);
}
.actions__row--primary { grid-template-columns: 2fr 1fr; }
.actions__row--secondary { grid-template-columns: repeat(3, 1fr); }

.btn {
  min-height: 48px;
  padding: 0 var(--s-4);
  border-radius: var(--r-md);
  border: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-2);
  font-size: var(--fs-md);
  font-weight: 600;
  cursor: pointer;
  transition: transform var(--d-fast) var(--ease-out),
              background-color var(--d-base) var(--ease-out),
              opacity var(--d-base) var(--ease-out),
              box-shadow var(--d-base) var(--ease-out);
}
.btn:active { transform: scale(0.97); }
.btn:focus-visible { outline: 2px solid var(--c-brand); outline-offset: 2px; }
.btn--disabled {
  opacity: 0.45;
  cursor: not-allowed;
  pointer-events: none;
}
.btn--disabled:active { transform: none; }

.btn--primary {
  background: var(--c-brand);
  color: #fff;
  box-shadow: 0 4px 14px rgba(255, 107, 107, 0.35);
}
.btn--primary:active { background: var(--c-brand-strong); }

.btn--ghost {
  background: var(--c-surface);
  color: var(--c-text);
  border: 1px solid var(--c-border);
}

.btn--soft {
  background: var(--c-surface);
  color: var(--c-text);
  border: 1px solid var(--c-border);
  font-size: var(--fs-sm);
  min-height: 44px;
  padding: 0 var(--s-2);
}
.btn--soft:active { background: var(--c-surface-2); }

/* ============= Overlay ============= */
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 17, 21, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 60;
  pointer-events: none;
  animation: fade-in var(--d-base) var(--ease-out);
}
.overlay__inner {
  background: var(--c-surface);
  color: var(--c-text);
  border-radius: var(--r-lg);
  padding: var(--s-4) var(--s-5);
  display: inline-flex;
  align-items: center;
  gap: var(--s-3);
  box-shadow: var(--sh-3);
  font-size: var(--fs-sm);
}
.spinner {
  width: 20px; height: 20px;
  border-radius: 50%;
  border: 2.5px solid var(--c-surface-3);
  border-top-color: var(--c-brand);
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .spinner { animation: none; border-top-color: var(--c-brand); }
}
</style>

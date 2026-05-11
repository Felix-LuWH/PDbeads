<script setup lang="ts">
/**
 * 网格控制面板：滑块 + 数字回显 + 快速预设 + 锁定宽高比 + 显示选项。
 * 设计要点：
 * - 滑块 thumb ≥ 28px，整体可点击区域 ≥ 44px（满足 touch-target-size）
 * - 标签可见（避免 placeholder-only）
 * - 锁宽高比是开关而非隐藏行为
 * - 所有按钮用 <view role="button"> 避免 uni-app H5 端 <button> 被替换为 uni-button 组件
 */
import { computed } from 'vue';
import AppIcon from './AppIcon.vue';

interface Props {
  cols: number;
  rows: number;
  lockAspect: boolean;
  showGrid: boolean;
  asDots: boolean;
  showLabels: boolean;
  /** 分格间隔：0 表示关闭 */
  subgridStep: number;
  /** 锁定时使用的图像宽高比（w/h），未上传则为 null */
  aspect: number | null;
  collapsed: boolean;
  /** 性能警告阈值 */
  warnAt?: number;
  maxSize?: number;
}
const props = withDefaults(defineProps<Props>(), { warnAt: 80, maxSize: 120 });

const emit = defineEmits<{
  (e: 'update:cols', v: number): void;
  (e: 'update:rows', v: number): void;
  (e: 'update:lockAspect', v: boolean): void;
  (e: 'update:showGrid', v: boolean): void;
  (e: 'update:asDots', v: boolean): void;
  (e: 'update:showLabels', v: boolean): void;
  (e: 'update:subgridStep', v: number): void;
  (e: 'update:collapsed', v: boolean): void;
  (e: 'preset', v: number): void;
}>();

const PRESETS = [16, 32, 52, 104];
const SUBGRID_OPTIONS: { value: number; label: string; hint: string }[] = [
  { value: 0, label: '无', hint: '不分格' },
  { value: 5, label: '5', hint: '辅助线' },
  { value: 52, label: '52', hint: '一块板' },
  { value: 104, label: '104', hint: '两块板' },
];
const SLIDER_MIN = 8;
const totalBeads = computed(() => props.cols * props.rows);
const overWarn = computed(() => Math.max(props.cols, props.rows) > props.warnAt);

interface SliderEvent { detail: { value: number } }

function setCols(v: number) {
  emit('update:cols', v);
  if (props.lockAspect && props.aspect) {
    const r = Math.round(v / props.aspect);
    emit('update:rows', clamp(r, SLIDER_MIN, props.maxSize));
  }
}
function setRows(v: number) {
  emit('update:rows', v);
  if (props.lockAspect && props.aspect) {
    const c = Math.round(v * props.aspect);
    emit('update:cols', clamp(c, SLIDER_MIN, props.maxSize));
  }
}
function onColsChanging(e: SliderEvent) { setCols(e.detail.value); }
function onRowsChanging(e: SliderEvent) { setRows(e.detail.value); }
function onColsChange(e: SliderEvent) { setCols(e.detail.value); }
function onRowsChange(e: SliderEvent) { setRows(e.detail.value); }
function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}
function applyPreset(n: number) {
  emit('preset', n);
}

function onKeyToggle(e: KeyboardEvent, cb: () => void) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    cb();
  }
}
</script>

<template>
  <section class="panel card" :aria-expanded="!collapsed">
    <view
      class="panel__head"
      role="button"
      tabindex="0"
      :aria-expanded="!collapsed"
      aria-controls="panel-body"
      @click="emit('update:collapsed', !collapsed)"
      @keydown="(e: KeyboardEvent) => onKeyToggle(e, () => emit('update:collapsed', !collapsed))"
    >
      <view class="panel__title">
        <AppIcon name="sliders" :size="18" />
        <text>网格设置</text>
      </view>
      <view class="panel__meta">
        <text class="text-tabular">{{ cols }}×{{ rows }}</text>
        <view class="panel__caret" :class="{ 'panel__caret--open': !collapsed }">
          <AppIcon name="chevron-down" :size="18" />
        </view>
      </view>
    </view>

    <view v-show="!collapsed" id="panel-body" class="panel__body">
      <!-- Cols -->
      <view class="row">
        <view class="row__label">
          <text>横向豆数</text>
          <text class="row__value text-tabular">{{ cols }}</text>
        </view>
        <view class="slider-wrap">
          <slider
            :min="SLIDER_MIN"
            :max="maxSize"
            step="1"
            :value="cols"
            activeColor="#FF6B6B"
            backgroundColor="#E9EBEF"
            block-size="28"
            block-color="#FFFFFF"
            @changing="onColsChanging"
            @change="onColsChange"
            aria-label="横向豆数"
          />
        </view>
      </view>

      <!-- Rows -->
      <view class="row">
        <view class="row__label">
          <text>纵向豆数</text>
          <text class="row__value text-tabular">{{ rows }}</text>
        </view>
        <view class="slider-wrap">
          <slider
            :min="SLIDER_MIN"
            :max="maxSize"
            step="1"
            :value="rows"
            activeColor="#FF6B6B"
            backgroundColor="#E9EBEF"
            block-size="28"
            block-color="#FFFFFF"
            @changing="onRowsChanging"
            @change="onRowsChange"
            aria-label="纵向豆数"
          />
        </view>
      </view>

      <!-- Presets -->
      <view class="row">
        <view class="row__label">
          <text>快速预设</text>
          <text class="row__value text-tabular">共 {{ totalBeads.toLocaleString() }} 颗</text>
        </view>
        <view class="presets" role="group" aria-label="网格快速预设">
          <view
            v-for="n in PRESETS"
            :key="n"
            class="preset"
            role="button"
            tabindex="0"
            :aria-pressed="cols === n && rows === n"
            :class="{ 'preset--active': cols === n && rows === n }"
            @click="applyPreset(n)"
            @keydown="(e: KeyboardEvent) => onKeyToggle(e, () => applyPreset(n))"
          >
            <text class="preset__num text-tabular">{{ n }}×{{ n }}</text>
            <text class="preset__hint">{{ (n * n).toLocaleString() }} 颗</text>
          </view>
        </view>
      </view>

      <!-- 分格（每 N 颗豆画一条加粗深色线，便于数豆 / 拼板对位） -->
      <view class="row">
        <view class="row__label">
          <text>分格间隔</text>
          <text class="row__value text-tabular">{{ subgridStep === 0 ? '关闭' : `每 ${subgridStep} 格` }}</text>
        </view>
        <view class="segments" role="radiogroup" aria-label="分格间隔">
          <view
            v-for="opt in SUBGRID_OPTIONS"
            :key="opt.value"
            class="segment"
            role="radio"
            tabindex="0"
            :aria-checked="subgridStep === opt.value"
            :class="{ 'segment--active': subgridStep === opt.value }"
            @click="emit('update:subgridStep', opt.value)"
            @keydown="(e: KeyboardEvent) => onKeyToggle(e, () => emit('update:subgridStep', opt.value))"
          >
            <text class="segment__label text-tabular">{{ opt.label }}</text>
            <text class="segment__hint">{{ opt.hint }}</text>
          </view>
        </view>
      </view>

      <!-- Toggles -->
      <view class="toggles">
        <view
          class="toggle"
          role="button"
          tabindex="0"
          :class="{ 'toggle--on': lockAspect }"
          :aria-pressed="lockAspect"
          @click="emit('update:lockAspect', !lockAspect)"
          @keydown="(e: KeyboardEvent) => onKeyToggle(e, () => emit('update:lockAspect', !lockAspect))"
        >
          <AppIcon :name="lockAspect ? 'lock' : 'unlock'" :size="16" />
          <text>锁宽高比</text>
        </view>

        <view
          class="toggle"
          role="button"
          tabindex="0"
          :class="{ 'toggle--on': showGrid }"
          :aria-pressed="showGrid"
          @click="emit('update:showGrid', !showGrid)"
          @keydown="(e: KeyboardEvent) => onKeyToggle(e, () => emit('update:showGrid', !showGrid))"
        >
          <AppIcon name="grid" :size="16" />
          <text>显示网格</text>
        </view>

        <view
          class="toggle"
          role="button"
          tabindex="0"
          :class="{ 'toggle--on': asDots }"
          :aria-pressed="asDots"
          @click="emit('update:asDots', !asDots)"
          @keydown="(e: KeyboardEvent) => onKeyToggle(e, () => emit('update:asDots', !asDots))"
        >
          <AppIcon name="dots" :size="16" />
          <text>圆豆样式</text>
        </view>

        <view
          class="toggle"
          role="button"
          tabindex="0"
          :class="{ 'toggle--on': showLabels }"
          :aria-pressed="showLabels"
          @click="emit('update:showLabels', !showLabels)"
          @keydown="(e: KeyboardEvent) => onKeyToggle(e, () => emit('update:showLabels', !showLabels))"
        >
          <AppIcon name="json" :size="16" />
          <text>显示色号</text>
        </view>
      </view>

      <!-- 性能提示 -->
      <view v-if="overWarn" class="warn" role="alert">
        <AppIcon name="sparkles" :size="14" />
        <text>大网格（&gt; {{ warnAt }}）在低端设备上可能略卡，建议先保存再继续调整。</text>
      </view>
    </view>
  </section>
</template>

<style lang="scss" scoped>
.panel {
  padding: 0;
  overflow: hidden;
}
.panel__head {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--s-4) var(--s-5);
  cursor: pointer;
  user-select: none;
  min-height: 56px;
  outline: none;
}
.panel__head:focus-visible {
  outline: 2px solid var(--c-brand);
  outline-offset: -2px;
  border-radius: var(--r-lg);
}
.panel__title {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  font-size: var(--fs-md);
  font-weight: 600;
  color: var(--c-text);
}
.panel__title :deep(svg) { color: var(--c-brand); }
.panel__meta {
  display: flex;
  align-items: center;
  gap: var(--s-3);
  color: var(--c-text-secondary);
  font-size: var(--fs-sm);
}
.panel__caret {
  display: inline-flex;
  transition: transform var(--d-base) var(--ease-out);
}
.panel__caret--open { transform: rotate(180deg); }

.panel__body {
  padding: 0 var(--s-5) var(--s-5);
  display: flex;
  flex-direction: column;
  gap: var(--s-5);
  border-top: 1px solid var(--c-border);
  padding-top: var(--s-4);
}

.row {
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
}
.row__label {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  font-size: var(--fs-sm);
  color: var(--c-text-secondary);
}
.row__label label { font: inherit; color: inherit; }
.row__value {
  font-size: var(--fs-md);
  font-weight: 600;
  color: var(--c-text);
}

.slider-wrap {
  position: relative;
  min-height: 44px;
  display: flex;
  align-items: center;
  padding: 0 var(--s-1);
}
/* uni 的 slider 自身已包含可访问的滑动手感；这里只补一层视觉容器 */
.slider-wrap :deep(uni-slider) {
  width: 100%;
  margin: 0;
}

.presets {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--s-2);
}
.preset {
  min-height: 56px;
  border-radius: var(--r-md);
  border: 1px solid var(--c-border);
  background: var(--c-surface);
  color: var(--c-text);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: var(--s-2);
  cursor: pointer;
  transition: all var(--d-base) var(--ease-out);
  outline: none;
}
.preset:active { transform: scale(0.96); }
.preset:focus-visible { outline: 2px solid var(--c-brand); outline-offset: 2px; }
.preset--active {
  background: var(--c-brand-soft);
  border-color: var(--c-brand);
  color: var(--c-brand-strong);
}
.preset__num { font-weight: 600; font-size: var(--fs-sm); }
.preset__hint { font-size: 11px; color: var(--c-text-tertiary); }

/* 分格分段控件：与 preset 同骨架，更紧凑、视觉量级低于网格预设 */
.segments {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--s-2);
}
.segment {
  min-height: 48px;
  border-radius: var(--r-md);
  border: 1px solid var(--c-border);
  background: var(--c-surface);
  color: var(--c-text);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: var(--s-2);
  cursor: pointer;
  transition: all var(--d-base) var(--ease-out);
  outline: none;
  user-select: none;
}
.segment:active { transform: scale(0.96); }
.segment:focus-visible { outline: 2px solid var(--c-brand); outline-offset: 2px; }
.segment--active {
  background: var(--c-brand-soft);
  border-color: var(--c-brand);
  color: var(--c-brand-strong);
  font-weight: 600;
}
.segment__label { font-size: var(--fs-sm); font-weight: 600; }
.segment__hint { font-size: 11px; color: var(--c-text-tertiary); }
.segment--active .segment__hint { color: var(--c-brand-strong); opacity: 0.8; }

.toggles {
  display: flex;
  flex-wrap: wrap;
  gap: var(--s-2);
}
.toggle {
  flex: 1 1 calc(50% - var(--s-2) / 2);
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--s-2);
  background: var(--c-surface);
  border: 1px solid var(--c-border);
  border-radius: var(--r-md);
  font-size: var(--fs-sm);
  color: var(--c-text-secondary);
  padding: 0 var(--s-3);
  cursor: pointer;
  transition: all var(--d-base) var(--ease-out);
  outline: none;
  user-select: none;
}
.toggle:active { transform: scale(0.97); }
.toggle:focus-visible { outline: 2px solid var(--c-brand); outline-offset: 2px; }
.toggle--on {
  background: var(--c-accent-soft);
  border-color: var(--c-accent);
  color: var(--c-accent);
  font-weight: 600;
}

.warn {
  display: flex;
  align-items: center;
  gap: var(--s-2);
  padding: var(--s-3);
  background: rgba(245, 158, 11, 0.12);
  color: #8B5A00;
  border-radius: var(--r-md);
  font-size: var(--fs-sm);
  border: 1px solid rgba(245, 158, 11, 0.30);
}
@media (prefers-color-scheme: dark) {
  .warn {
    color: #FFD58A;
    background: rgba(245, 158, 11, 0.18);
    border-color: rgba(245, 158, 11, 0.40);
  }
}
</style>

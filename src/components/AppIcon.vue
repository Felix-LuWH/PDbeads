<script setup lang="ts">
/**
 * 极简内联 SVG 图标库（替代 emoji，符合 ui-ux-pro-max no-emoji-icons 规范）。
 * 统一 stroke-width 1.8，currentColor 继承文字色，方便在浅/深主题下自动适配。
 */
import { computed } from 'vue';

interface Props {
  name: 'upload' | 'camera' | 'download' | 'share' | 'json' | 'grid' | 'sliders' | 'sparkles' | 'check' | 'chevron-down' | 'palette' | 'image' | 'lock' | 'unlock' | 'dots' | 'sun-moon';
  size?: number;
}
const props = withDefaults(defineProps<Props>(), { size: 22 });

const paths: Record<Props['name'], string> = {
  upload: 'M12 16V4m0 0l-4 4m4-4l4 4M4 20h16',
  camera: 'M4 8h3l1.5-2h7L17 8h3a1 1 0 011 1v9a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM12 11a3.5 3.5 0 100 7 3.5 3.5 0 000-7z',
  download: 'M12 4v12m0 0l-4-4m4 4l4-4M4 20h16',
  share: 'M16 8a3 3 0 100-6 3 3 0 000 6zM8 15a3 3 0 100-6 3 3 0 000 6zM16 22a3 3 0 100-6 3 3 0 000 6zM10.6 13.5l4.8 2.8M15.4 7.7l-4.8 2.8',
  json: 'M8 4H6a2 2 0 00-2 2v3a2 2 0 01-2 2 2 2 0 012 2v3a2 2 0 002 2h2M16 4h2a2 2 0 012 2v3a2 2 0 002 2 2 2 0 00-2 2v3a2 2 0 01-2 2h-2',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  sliders: 'M3 6h12M19 6h2M3 12h6M13 12h8M3 18h14M21 18h0M15 4v4M9 10v4M17 16v4',
  sparkles: 'M5 3l1.5 3.5L10 8l-3.5 1.5L5 13l-1.5-3.5L0 8l3.5-1.5L5 3zM18 11l1 2.5L22 14l-3 .5L18 17l-1-2.5L14 14l3-.5L18 11zM14 4l.7 1.7L16 6l-1.3.3L14 8l-.7-1.7L12 6l1.3-.3L14 4z',
  check: 'M5 12l5 5L20 7',
  'chevron-down': 'M6 9l6 6 6-6',
  palette: 'M12 3a9 9 0 100 18c1.1 0 2-.9 2-2v-1a2 2 0 012-2h2a3 3 0 003-3 9 9 0 00-9-10zM7.5 11.5h.01M9.5 7.5h.01M14.5 7.5h.01M17.5 11.5h.01',
  image: 'M3 5a2 2 0 012-2h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5zM3 17l5-5 4 4 3-3 6 6M9 9a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
  lock: 'M6 10V8a6 6 0 1112 0v2M5 10h14a1 1 0 011 1v9a1 1 0 01-1 1H5a1 1 0 01-1-1v-9a1 1 0 011-1z',
  unlock: 'M6 10V8a6 6 0 0111.5-2.5M5 10h14a1 1 0 011 1v9a1 1 0 01-1 1H5a1 1 0 01-1-1v-9a1 1 0 011-1z',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
  'sun-moon': 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 8a4 4 0 100 8 4 4 0 000-8z',
};

const dAttr = computed(() => paths[props.name]);
const sizePx = computed(() => `${props.size}px`);
</script>

<template>
  <svg
    :width="sizePx"
    :height="sizePx"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path :d="dAttr" />
  </svg>
</template>

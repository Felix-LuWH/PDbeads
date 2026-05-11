/**
 * MARD 拼豆 **221 基础色卡**：色号 = **系列字母 + 数字**（如 A1、H7），与 MARD 221 公开色卡一致。
 * 颜色感知：colorlip `createDominantColor` + OKLab 最近色。
 */
import { createDominantColor } from 'colorlip';
import { MARD_221 } from '@/data/mard221';

export interface BeadColor {
  id: string;
  name: string;
  hex: string;
  rgb: readonly [number, number, number];
  /** OKLab（L 0–1, a, b），与 colorlip 的 rgb→OKLab 一致 */
  oklab: readonly [number, number, number];
}

/** MARD 221 基础版色数（A～M 系列） */
export const PALETTE_SIZE = 221;

const SERIES_LABEL: Record<string, string> = {
  A: '黄色系',
  B: '绿色系',
  C: '蓝色系',
  D: '紫色系',
  E: '粉红系',
  F: '红色系',
  G: '棕肤系',
  H: '中性色',
  M: '扩展色',
};

function mardCategoryName(id: string): string {
  const letter = /^([A-Za-z]+)/.exec(id)?.[1]?.toUpperCase();
  return letter && SERIES_LABEL[letter] ? SERIES_LABEL[letter] : id;
}

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
};

/** sRGB 单通道 0–1 → 线性光 */
function srgbChannelToLinear(x: number): number {
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
}

function rgb255ToOklab(r: number, g: number, b: number): { L: number; a: number; b: number } {
  const rl = srgbChannelToLinear(Math.max(0, Math.min(255, r)) / 255);
  const gl = srgbChannelToLinear(Math.max(0, Math.min(255, g)) / 255);
  const bl = srgbChannelToLinear(Math.max(0, Math.min(255, b)) / 255);
  const l = 0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl;
  const m = 0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl;
  const s = 0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl;
  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);
  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}

function makeBead(id: string, name: string, hex: string): BeadColor {
  const rgb = hexToRgb(hex);
  const lip = createDominantColor(rgb[0], rgb[1], rgb[2], 1);
  return {
    id,
    name,
    hex,
    rgb,
    oklab: [lip.oklab.L, lip.oklab.a, lip.oklab.b] as const,
  };
}

function buildMardPalette(): BeadColor[] {
  return MARD_221.map((e) => makeBead(e.id, mardCategoryName(e.id), e.hex));
}

const _paletteBuilt = buildMardPalette();

if (_paletteBuilt.length !== PALETTE_SIZE) {
  throw new Error(`palette: expected ${PALETTE_SIZE} MARD colors, got ${_paletteBuilt.length}`);
}

/**
 * 透明像素回退：MARD **H2**（近白纸白 #FEFFFF），与实体拼豆常用底色一致。
 */
export const TRANSPARENT_FALLBACK_BEAD: BeadColor =
  _paletteBuilt.find((b) => b.id === 'H2') ?? _paletteBuilt[0];

export const DEFAULT_PALETTE: readonly BeadColor[] = Object.freeze(_paletteBuilt);

/** 透明格：优先同套色板里的 H2，否则首色，保证统计与 `palette` 引用一致 */
export function transparentFallbackFor(palette: readonly BeadColor[]): BeadColor {
  return palette.find((b) => b.id === 'H2') ?? palette[0] ?? TRANSPARENT_FALLBACK_BEAD;
}

/**
 * 画布上印的短标签：MARD 色号保持 **A1** 形式；兼容旧版 P### / H 前缀。
 */
export function beadLabelText(id: string): string {
  const mard = /^([A-Za-z]+)(\d+)$/.exec(id);
  if (mard) {
    return `${mard[1].toUpperCase()}${mard[2]}`;
  }
  const pm = /^P(\d{1,3})$/i.exec(id);
  if (pm) return String(Number(pm[1]));
  return id.replace(/^H/i, '');
}

export function nearestBead(
  r: number,
  g: number,
  b: number,
  palette: readonly BeadColor[] = DEFAULT_PALETTE,
): BeadColor {
  const o = rgb255ToOklab(r, g, b);
  let best = palette[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < palette.length; i++) {
    const c = palette[i];
    const dL = o.L - c.oklab[0];
    const dA = o.a - c.oklab[1];
    const dB = o.b - c.oklab[2];
    const dist = dL * dL + dA * dA + dB * dB;
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

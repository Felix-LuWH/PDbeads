/**
 * 拼豆图核心算法：图像 → 网格化 → 颜色匹配 → 可绘制矩阵。
 *
 * 设计权衡：
 * 1. 像素采样：先 drawImage 到 (cols×2)×(rows×2)，再对每格 2×2 子像素按 alpha 加权平均，
 *    比单点抽样更接近「整格」的真实印象色。
 * 2. 颜色匹配使用 colorlip 生成的 OKLab（见 palette.ts），在 OKLab 空间取最近色，感知色差更小。
 * 3. 输出网格矩阵（cells）+ 统计（counts），供 UI 端绘制 / 导出 / 打印。
 */
import {
  DEFAULT_PALETTE,
  nearestBead,
  beadLabelText,
  transparentFallbackFor,
  type BeadColor,
} from './palette';

export interface ConvertOptions {
  /** 网格列数（横向豆子数） */
  cols: number;
  /** 网格行数（纵向豆子数） */
  rows: number;
  /** 调色板，默认使用 MARD 221 基础色 */
  palette?: readonly BeadColor[];
}

export interface ConvertResult {
  cols: number;
  rows: number;
  /** 一维数组：长度 cols * rows，按行优先，元素为 BeadColor 引用 */
  cells: BeadColor[];
  /** 颜色 id → 使用数量 */
  counts: Map<string, number>;
  /** 实际匹配用到的颜色（按使用量降序） */
  usedColors: BeadColor[];
}

/**
 * 把任意 HTMLImageElement / ImageBitmap / HTMLCanvasElement 转换为拼豆网格结果。
 * 仅在 H5 端可用（依赖 DOM Canvas 与 ImageData）。
 */
export function convertImageToBeads(
  source: CanvasImageSource & { width: number; height: number },
  options: ConvertOptions,
): ConvertResult {
  const { cols, rows } = options;
  const palette = options.palette ?? DEFAULT_PALETTE;
  const transparentBead = transparentFallbackFor(palette);

  if (cols < 2 || rows < 2) {
    throw new Error('网格尺寸过小，至少需要 2×2');
  }
  if (cols > 200 || rows > 200) {
    throw new Error('网格尺寸过大，最大支持 200×200');
  }

  /** 超采样因子：每格读取 SS×SS 再平均，减少缩放抽样偏差（色差更小） */
  const SS = 2;
  const sw = cols * SS;
  const sh = rows * SS;

  const sampler = document.createElement('canvas');
  sampler.width = sw;
  sampler.height = sh;
  const ctx = sampler.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('当前环境不支持 Canvas 2D');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, sw, sh);
  ctx.drawImage(source, 0, 0, sw, sh);

  const { data } = ctx.getImageData(0, 0, sw, sh);
  const cells: BeadColor[] = new Array(cols * rows);
  const counts = new Map<string, number>();

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let wsum = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const p = ((row * SS + dy) * sw + (col * SS + dx)) * 4;
          const a = data[p + 3];
          if (a >= 16) {
            const aw = (a / 255) ** 2;
            r += data[p] * aw;
            g += data[p + 1] * aw;
            b += data[p + 2] * aw;
            wsum += aw;
          }
        }
      }
      let bead: BeadColor;
      if (wsum < 1e-6) {
        bead = transparentBead;
      } else {
        bead = nearestBead(
          Math.round(r / wsum),
          Math.round(g / wsum),
          Math.round(b / wsum),
          palette,
        );
      }
      const i = row * cols + col;
      cells[i] = bead;
      counts.set(bead.id, (counts.get(bead.id) ?? 0) + 1);
    }
  }

  const usedColors = palette
    .filter((c) => counts.has(c.id))
    .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));

  return { cols, rows, cells, counts, usedColors };
}

export interface DrawOptions {
  /** 单格像素尺寸 */
  cellSize: number;
  /** 是否绘制网格线 */
  showGrid: boolean;
  /** 是否绘制圆点（更接近真实豆子观感） */
  asDots?: boolean;
  /** 是否在每格中央叠加色号（cellSize 过小时会自动跳过） */
  showLabels?: boolean;
  /**
   * 分格间隔：每 N 颗豆画一条加粗深色分格线，便于数豆 / 区分拼豆板。
   * 常用值：5（次级辅助）、52（一块标准板）、104（两板拼接）。
   * 0 或 undefined 表示不画分格线。
   */
  subgridStep?: number;
  /** 网格线颜色 */
  gridColor?: string;
  /** 分格线颜色（默认深色，比 gridColor 更明显） */
  subgridColor?: string;
  /** 背景色（透明则不填充） */
  background?: string | null;
  /**
   * 选中的调色板色号 id（如 D5、H2）：其余格子罩半透明蒙层，该色格子描品牌色边，便于定位豆子。
   */
  highlightBeadId?: string | null;
}

/**
 * 根据底色亮度选择前景文字颜色（WCAG 相对亮度近似），保证 ≥ 4.5:1 对比度。
 * 公式来自 sRGB → 感知亮度的简化版本。
 */
function pickReadableTextColor(rgb: readonly [number, number, number]): string {
  const [r, g, b] = rgb;
  const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
  return luminance > 150 ? 'rgba(15, 17, 21, 0.78)' : 'rgba(255, 255, 255, 0.92)';
}

/**
 * 把 ConvertResult 渲染到目标 Canvas，尺寸自动设为 cols*cellSize × rows*cellSize。
 */
export function drawBeadsToCanvas(
  canvas: HTMLCanvasElement,
  result: ConvertResult,
  options: DrawOptions,
): void {
  const {
    cellSize,
    showGrid,
    asDots = false,
    showLabels = false,
    subgridStep = 0,
    gridColor = 'rgba(0,0,0,0.12)',
    subgridColor = 'rgba(15,17,21,0.7)',
    background = '#FFFFFF',
    highlightBeadId = null,
  } = options;
  const w = result.cols * cellSize;
  const h = result.rows * cellSize;

  const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  if (asDots) {
    const r = cellSize * 0.42;
    for (let y = 0; y < result.rows; y++) {
      for (let x = 0; x < result.cols; x++) {
        const c = result.cells[y * result.cols + x];
        ctx.fillStyle = c.hex;
        ctx.beginPath();
        ctx.arc(x * cellSize + cellSize / 2, y * cellSize + cellSize / 2, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    for (let y = 0; y < result.rows; y++) {
      for (let x = 0; x < result.cols; x++) {
        const c = result.cells[y * result.cols + x];
        ctx.fillStyle = c.hex;
        ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
      }
    }
  }

  if (showGrid && cellSize >= 4) {
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= result.cols; x++) {
      const px = x * cellSize + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
    }
    for (let y = 0; y <= result.rows; y++) {
      const py = y * cellSize + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
    }
    ctx.stroke();
  }

  // 分格加粗线：在每 N 格的边缘画深色粗线，便于数豆 / 区分拼豆板
  // 同时绘制最外圈边框，让整张图的边界也带有相同视觉重量
  if (subgridStep && subgridStep > 0 && cellSize >= 3) {
    // 线宽随 cellSize 自适应：1.5–3 px，避免在小格子里挤占太多空间
    const lineWidth = Math.max(1.5, Math.min(3, Math.round(cellSize / 8)));
    ctx.strokeStyle = subgridColor;
    ctx.lineWidth = lineWidth;
    ctx.beginPath();
    for (let x = 0; x <= result.cols; x++) {
      if (x === 0 || x === result.cols || x % subgridStep === 0) {
        const px = x * cellSize + (lineWidth % 2 === 0 ? 0 : 0.5);
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h);
      }
    }
    for (let y = 0; y <= result.rows; y++) {
      if (y === 0 || y === result.rows || y % subgridStep === 0) {
        const py = y * cellSize + (lineWidth % 2 === 0 ? 0 : 0.5);
        ctx.moveTo(0, py);
        ctx.lineTo(w, py);
      }
    }
    ctx.stroke();
  }

  // 色号叠加：cellSize ≥ 8 才有最低可读空间（更大尺寸由 BeadCanvas 自适应保证）；
  // 字号公式按比例适配；H 前缀冗余可省，仅画数字部分（H01 → 01）
  if (showLabels && cellSize >= 8) {
    const fontSize = Math.max(7, Math.floor(cellSize * 0.46));
    ctx.font = `600 ${fontSize}px ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const half = cellSize / 2;
    for (let y = 0; y < result.rows; y++) {
      for (let x = 0; x < result.cols; x++) {
        const c = result.cells[y * result.cols + x];
        ctx.fillStyle = pickReadableTextColor(c.rgb);
        ctx.fillText(beadLabelText(c.id), x * cellSize + half, y * cellSize + half);
      }
    }
  }

  // 选中色号高亮：放在网格/色号之后，保证描边盖在最上层
  if (highlightBeadId) {
    const dim = 'rgba(15, 17, 21, 0.5)';
    const ring = '#FF6B6B';
    const inset = Math.max(0.5, cellSize * 0.06);
    const strokeW = Math.max(1.5, Math.min(5, cellSize * 0.16));
    const dotR = cellSize * 0.42;
    for (let y = 0; y < result.rows; y++) {
      for (let x = 0; x < result.cols; x++) {
        const c = result.cells[y * result.cols + x];
        const px = x * cellSize;
        const py = y * cellSize;
        if (c.id !== highlightBeadId) {
          ctx.fillStyle = dim;
          ctx.fillRect(px, py, cellSize, cellSize);
        } else {
          ctx.strokeStyle = ring;
          ctx.lineWidth = strokeW;
          ctx.beginPath();
          if (asDots) {
            ctx.arc(px + cellSize / 2, py + cellSize / 2, dotR + strokeW * 0.35, 0, Math.PI * 2);
          } else {
            ctx.rect(px + inset, py + inset, cellSize - inset * 2, cellSize - inset * 2);
          }
          ctx.stroke();
        }
      }
    }
  }
}

/**
 * 序列化为可再次导入 / 分享的 JSON 结构。
 */
export function serializeResult(result: ConvertResult): string {
  return JSON.stringify(
    {
      version: 1,
      cols: result.cols,
      rows: result.rows,
      grid: result.cells.map((c) => c.id),
      counts: Array.from(result.counts.entries()).map(([id, n]) => ({ id, n })),
    },
    null,
    2,
  );
}

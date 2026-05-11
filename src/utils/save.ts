/**
 * 保存 / 分享辅助：H5 端 Web Share API + Blob 下载 fallback。
 * 部分 WebView / iOS 对 `<a download data:`> 支持差，优先用 Object URL + File 分享。
 */

/** 触发浏览器下载（Blob 方式兼容性优于超长 data URL） */
export async function downloadBlob(blob: Blob, filename: string): Promise<void> {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

export async function downloadDataUrl(dataUrl: string, filename: string): Promise<void> {
  if (!dataUrl || dataUrl === 'data:,') {
    throw new Error('无效的导出图片数据');
  }
  const blob = dataUrlToBlob(dataUrl);
  await downloadBlob(blob, filename);
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64] = dataUrl.split(',');
  const mime = /:(.*?);/.exec(header)?.[1] ?? 'application/octet-stream';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export interface ShareOptions {
  title?: string;
  text?: string;
  filename: string;
  dataUrl: string;
}

/**
 * 优先调用 Web Share API；不可用或失败则 Blob 下载。
 * @returns 是否成功调用了原生分享面板
 */
export async function sharePngOrDownload(options: ShareOptions): Promise<boolean> {
  const { title, text, filename, dataUrl } = options;
  if (!dataUrl || dataUrl === 'data:,') {
    throw new Error('无效的导出图片数据');
  }

  const blob = dataUrlToBlob(dataUrl);
  const mime = blob.type || 'image/png';

  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };

  if (typeof File !== 'undefined' && nav.canShare && nav.share) {
    try {
      const file = new File([blob], filename, { type: mime });
      if (nav.canShare({ files: [file] })) {
        await nav.share({ title, text, files: [file] });
        return true;
      }
    } catch (err) {
      const e = err as { name?: string };
      if (e?.name === 'AbortError') {
        return false;
      }
      console.warn('Web Share failed, fallback to download', err);
    }
  }

  await downloadBlob(blob, filename);
  return false;
}

export async function downloadText(text: string, filename: string, mime = 'application/json'): Promise<void> {
  const blob = new Blob([text], { type: mime });
  await downloadBlob(blob, filename);
}

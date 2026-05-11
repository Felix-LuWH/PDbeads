# PDbeads · 开发与运行说明

> 实现 [`README.md`](./README.md) 中描述的"移动端拼豆图转换程序方案"。
> 技术栈：**uni-app + Vue 3 + TypeScript + Vite**，主要面向 **H5** 端（移动浏览器）。

---

## 一、快速开始

```bash
# 1. 安装依赖（推荐 pnpm，npm/yarn 也可）
pnpm install

# 2. H5 开发服务器（默认 http://localhost:5173）
pnpm dev:h5

# 3. 构建 H5 静态包到 dist/build/h5
pnpm build:h5

# 4. 类型检查
pnpm type-check
```

> 在手机浏览器调试：
> - 与电脑处于同一 Wi-Fi
> - 用电脑局域网 IP 访问 `http://<your-ip>:5173`
> - 选图、拍照、Web Share 等能力建议在 **HTTPS** 环境下完整体验，可用 [`vite-plugin-mkcert`](https://github.com/liuweiGL/vite-plugin-mkcert) 或本地 SSL 反向代理

---

## 二、目录结构

```
PDbeads/
├── index.html                  # H5 入口
├── package.json
├── vite.config.ts              # Vite 配置（uni 插件 + 全局 SCSS 注入）
├── tsconfig.json
├── README.md                   # 产品方案（需求文档）
├── GETTING_STARTED.md          # 本文件（开发说明）
└── src/
    ├── App.vue                 # 应用根组件
    ├── main.ts                 # 入口
    ├── env.d.ts                # 类型声明
    ├── manifest.json           # uni-app 应用配置
    ├── pages.json              # 路由
    ├── pages/
    │   └── index/
    │       └── index.vue       # 主页面（上传 → 预览 → 保存）
    ├── components/
    │   ├── AppHeader.vue       # 顶部品牌区
    │   ├── AppIcon.vue         # 内联 SVG 图标库（替代 emoji）
    │   ├── BeadCanvas.vue      # Canvas 预览（双击缩放）
    │   ├── ControlPanel.vue    # 网格滑块 / 预设 / 开关
    │   ├── PaletteUsage.vue    # 已用颜色统计
    │   └── Toast.vue           # 全局轻提示
    ├── styles/
    │   ├── tokens.scss         # 设计 token（颜色/间距/圆角/动效，含暗色模式）
    │   └── global.scss         # 全局 reset + 工具类
    └── utils/
        ├── palette.ts          # 30 色拼豆调色板 + 最近色匹配
        ├── converter.ts        # 像素化 + 绘制算法
        ├── debounce.ts         # 防抖
        ├── save.ts             # 下载 / Web Share
        └── toast.ts            # Toast 状态 + 触觉反馈
```

---

## 三、设计系统速查

> 所有视觉值通过 `:root` CSS 变量发布，组件内**不允许出现裸 hex**。
> 暗色模式由 `prefers-color-scheme: dark` 自动切换，颜色经过独立 tonal 调整（不是简单反色）。

| 类别 | 变量示例 | 备注 |
|------|---------|------|
| 主色 | `--c-brand`、`--c-brand-soft` | 珊瑚 `#FF6B6B`，呼应"豆子"温度 |
| 辅色 | `--c-accent` | 薄荷 `#4ECDC4` |
| 表面 | `--c-surface`、`--c-surface-2` | 卡片 / 次级背景 |
| 文字 | `--c-text`、`--c-text-secondary` | 已校验 ≥ 4.5:1 对比度 |
| 间距 | `--s-1`…`--s-8` | 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 |
| 圆角 | `--r-sm`…`--r-xl` | 10 / 14 / 18 / 24 |
| 动效 | `--d-base`、`--ease-out` | 180ms ease-out 为基准 |
| 安全区 | `--safe-top`、`--safe-bottom` | env(safe-area-inset-*) |

新增颜色 / 字号请只动 `src/styles/tokens.scss`。

---

## 四、核心算法（`src/utils/converter.ts`）

```
HTMLImageElement
   │
   ▼ drawImage 缩放到 cols×rows 临时 canvas（高质量平滑）
ImageData
   │
   ▼ 逐像素遍历
nearestBead(r,g,b)        // sRGB 欧几里得距离，30 色板 → 30 次比较
   │
   ▼
ConvertResult { cells[], counts, usedColors }
   │
   ▼ drawBeadsToCanvas(canvas, result, options)
预览 Canvas（带网格线 / 圆豆样式）
```

性能预算：
- 100×100 网格 + 30 色板 ≈ 主线程 < 50ms（M1/iPhone 12 量级）
- 滑块拖动 300ms 防抖，避免重复计算
- 大图自动压缩到 1024px 内（防止 toDataURL 阶段卡顿）

替换调色板：自定义颜色只需在 `palette.ts` 里改 `DEFAULT_PALETTE`，或在调用 `convertImageToBeads` 时传入第二参数 `{ palette: [...] }`。

---

## 五、可访问性 & 移动端规范（已落地）

| 规范 | 位置 |
|------|------|
| 触控目标 ≥ 44×44 pt | 所有按钮 / 滑块 thumb 28px + 容器 44px |
| 仅靠颜色不传达信息 | 颜色块附 ID + 中文名（`PaletteUsage.vue`）|
| 标签可见（非 placeholder-only） | `ControlPanel.vue` 所有滑块都有显式 label |
| 尊重 `prefers-reduced-motion` | `global.scss` + `BeadCanvas.vue` 装饰动画 |
| 安全区适配 | `env(safe-area-inset-*)` 应用于顶栏 / 操作栏 |
| 视口 | `viewport-fit=cover` + 不禁用缩放 |
| Toast 不抢焦点 | `aria-live="polite"`（`Toast.vue`） |
| 图标使用 SVG | 全部图标走 `AppIcon.vue`，**未使用 emoji** |
| 暗色对比独立校准 | tokens.scss 的 dark `:root` |

---

## 六、跨端适配建议

当前实现以 **H5** 为主目标，依赖 DOM Canvas / FileReader / Web Share。
如需迁移到微信小程序 / App，需要替换以下能力：

| 能力 | H5 实现 | 小程序需替换为 |
|------|--------|----------------|
| 选图 | `<input type="file">` | `uni.chooseImage` / `uni.chooseMedia` |
| 相机 | `capture="environment"` | `uni.chooseMedia({ sourceType: ['camera'] })` |
| Canvas | DOM `<canvas>` + `getImageData` | `<canvas type="2d">` + `wx.canvasGetImageData` |
| 保存到相册 | 下载链接 / Web Share | `uni.saveImageToPhotosAlbum` |
| 分享 | `navigator.share` | 小程序原生分享 |

可在 `src/utils/converter.ts` 之上再封一层 platform adapter。

---

## 七、可选增强（未实现，留作后续）

- 颜色匹配从 sRGB 欧几里得切换到 **OKLab** 感知距离（更接近人眼）
- 双指 pinch-zoom（当前用双击 + 容器滚动近似）
- 长按豆子手动改色（README §10）
- PDF 导出（`pdf-lib` / `jspdf`）
- Service Worker 离线缓存（PWA）
- 自定义调色板上传（JSON / 从图片提取）

---

## 八、调色板列表

`src/utils/palette.ts` 内置 30 色，覆盖白 / 黑 / 灰阶 + 红橙黄绿青蓝紫粉棕的明中暗梯度，每色含 ID（H01–H30）+ 中文名 + Hex。可作为打印色卡参考。

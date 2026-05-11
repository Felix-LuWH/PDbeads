import { defineConfig } from 'vite';
import uni from '@dcloudio/vite-plugin-uni';

export default defineConfig({
  plugins: [uni()],
  server: {
    host: '0.0.0.0',
    port: 5173
  },
  css: {
    preprocessorOptions: {
      scss: {
        // Sass 模块系统：避免 Dart Sass 对 @import 的弃用告警（见 sass-lang.com/d/import）
        additionalData: `@use "@/styles/tokens.scss" as *;`,
        // Vite 仍通过旧入口调用 sass，会产生 legacy-js-api；静默直至上游切换 modern-compiler
        silenceDeprecations: ['legacy-js-api']
      }
    }
  },
  resolve: {
    alias: {
      '@': '/src'
    }
  }
});

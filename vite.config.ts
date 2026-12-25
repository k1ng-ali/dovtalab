import path from "path";
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import visualizer from "rollup-plugin-visualizer";
import Components from 'unplugin-vue-components/vite'
import { AntDesignVueResolver } from 'unplugin-vue-components/resolvers'

// Скрипт Telegram нужен только сайту и Mini App. В Android-приложении он блокирует первый кадр,
// пока не ответит telegram.org, поэтому из сборки --mode android его убираем.
function withoutTelegramScript(): Plugin {
  const script = /[ \t]*<script src="https:\/\/telegram\.org\/js\/telegram-web-app\.js[^"]*"><\/script>\r?\n?/
  return {
    name: 'without-telegram-script',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!script.test(html)) throw new Error('index.html: не найден скрипт telegram-web-app.js')
        return html.replace(script, '')
      },
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [vue(),
    mode === 'android' && withoutTelegramScript(),
    visualizer({
      open: true,   // автоматически откроет отчет в браузере
      gzipSize: true,
      brotliSize: true
    }),
    Components({
      resolvers: [
        AntDesignVueResolver({
          importStyle: false,
        }),
      ]
    })
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    }
  },
  base: '/',
  build: {
    outDir: 'dist',
  },
  server: {
    port: 5173,
    strictPort: true,
    host: true,
    allowedHosts: [
        "http://localhost:8000/",
        "https://api.dovtalab.app/",
        "https://t.me/"
    ]
  },
}))

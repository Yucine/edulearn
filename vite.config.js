import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Разрешённые "внешние" хосты для туннелей (localtunnel, ngrok) — без этого
// Vite блокирует запросы с "чужих" адресов в целях безопасности (защита от
// DNS rebinding). Адрес туннеля каждый раз новый, но поддомен один и тот
// же — поэтому достаточно разрешить его один раз через маску
const TUNNEL_HOSTS = ['.loca.lt', '.ngrok-free.app', '.ngrok.io', '.ngrok.app']

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 5173,
    allowedHosts: TUNNEL_HOSTS,
  },
  // Настройки для `npm run preview` (продакшн-сборка) — именно ЕЁ стоит
  // пускать через туннель для демонстрации: там 2-3 файла вместо полусотни
  // несобранных модулей из режима разработки, и туннель не "давится"
  preview: {
    host: true,
    port: 4173,
    allowedHosts: TUNNEL_HOSTS,
  },
})

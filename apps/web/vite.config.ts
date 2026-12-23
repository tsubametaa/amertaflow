import { defineConfig, loadEnv } from 'vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { nitro } from 'nitro/vite'

const serverEnvKeys = [
  'DATABASE_URL',
  'BETTER_AUTH_SECRET',
  'BETTER_AUTH_URL',
  'INTERNAL_API_TOKEN',
  'FASTAPI_BASE_URL',
]

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of serverEnvKeys) {
    if (env[key] && !process.env[key]) process.env[key] = env[key]
  }

  return {
    resolve: { tsconfigPaths: true },
    plugins: [devtools(), nitro(), tailwindcss(), tanstackStart(), viteReact()],
  }
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// In local dev, .env is a 1Password-mounted named pipe. Vite's own env loader
// skips anything that isn't a regular file, so load it into process.env here —
// Vite still exposes VITE_* from process.env. Never overrides vars already set;
// no .env (CI, server build without one) is fine.
try {
  process.loadEnvFile(path.resolve(__dirname, '.env'))
} catch {
  // no .env — nothing to load
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // .env is a 1Password-mounted named pipe (local dev). Watching it makes
    // Vite re-read the pipe repeatedly, which 1Password doesn't support.
    watch: {
      ignored: ['**/.env'],
    },
  },
})

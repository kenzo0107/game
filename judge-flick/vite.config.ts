import { defineConfig } from 'vite'

// 他の 3D ゲームと違い three を共有版に任せない。GLTFLoader など addons は共有版が持たない three の内部 API を使うため、外すと実行時に名前が足りなくなる
export default defineConfig({
  base: './',
  server: {
    fs: {
      allow: ['..'],
    },
  },
})

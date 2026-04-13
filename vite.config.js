import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins:[
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns:['**/*.{js,css,html,ico,png,svg,mp3}']
      },
      manifest: {
        name: 'WordMaster 英语图谱',
        short_name: 'WordMaster',
        description: '基于词根词缀与记忆曲线的英语学习神器',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone'
      }
    })
  ]
});
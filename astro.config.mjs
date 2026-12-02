import { fileURLToPath } from 'url'
import cloudflare from '@astrojs/cloudflare'
import react from '@astrojs/react'
import jaab from '@jaamd/jaab'
import tailwindcss from '@tailwindcss/vite'
// @ts-check
import { defineConfig } from 'astro/config'
import svgr from 'vite-plugin-svgr'
import jaabConfig from './jaab.config.ts'

// https://astro.build/config
export default defineConfig({
    site: jaabConfig.site,
    base: '/',

    vite: {
        plugins: [tailwindcss(), svgr()],
        resolve: {
            alias: {
                '@': fileURLToPath(new URL('./src', import.meta.url)),
            },
            dedupe: ['react', 'react-dom'],
        },
        optimizeDeps: {
            include: ['react', 'react-dom', 'react-intersection-observer'],
        },
        build: {
            sourcemap: false,
            rollupOptions: {
                output: {
                    sourcemap: false,
                },
            },
        },
    },

    integrations: [...jaab(jaabConfig), react()],

    adapter: cloudflare({
        prerenderEnvironment: 'node',
    }),
})

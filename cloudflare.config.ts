import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
    worker: {
        name: 'lucapattocchio-dev',
        compatibilityDate: '2026-09-08',
        compatibilityFlags: ['global_fetch_strictly_public'],
        entrypoint: '@astrojs/cloudflare/entrypoints/server',
        observability: {
            enabled: true,
        },
        env: {
            ASSETS: bindings.assets(),
        },
    },
})

import { defineJaabConfig } from '@jaamd/jaab'

export default defineJaabConfig({
    site: 'https://lucapattocchio.dev',
    title: 'Luca Pattocchio',
    description: 'Abstruse reflections and useless thoughts.',
    lang: 'en',
    theme: { light: 'rose-pine-dawn', dark: 'rose-pine' },
    routeBase: '/blog',
    layout: './src/layouts/Blog.astro',
})

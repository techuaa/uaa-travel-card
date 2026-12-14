import { fileURLToPath } from 'node:url'

export default defineNuxtConfig({
  devtools: { enabled: false },
  css: ['~/assets.css'],
  nitro: {
    serverAssets: [
      {
        baseName: 'data',
        dir: fileURLToPath(new URL('./data', import.meta.url))
      }
    ]
  },
  runtimeConfig: {
    adminPassword: '',
    baseUrl: process.env.CONFIG_BASE_URL || '',
    public: {
      email: '',
      bookingPhone: ''
    }
  },
  app: {
    head: {
      title: 'UAA Travel Card',
      meta: [{ name: 'robots', content: 'noindex,nofollow' }],
      link: [
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Oswald:wght@600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap'
        }
      ]
    }
  }
})

import { staff } from '../utils/store'

export default defineEventHandler((event) => {
  staff(event)
  setHeader(event, 'Cache-Control', 'no-store')
  const baseUrl = String(process.env.CONFIG_BASE_URL || useRuntimeConfig().baseUrl || '').trim()
  return { baseUrl }
})

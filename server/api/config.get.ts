import { networkInterfaces } from 'node:os'
import { staff } from '../utils/store'

function getLanIp(): string {
  const nets = networkInterfaces()
  const candidates: string[] = []
  for (const entries of Object.values(nets)) {
    for (const net of entries || []) {
      if (net.family === 'IPv4' && !net.internal) {
        candidates.push(net.address)
      }
    }
  }
  return (
    candidates.find(
      (ip) => ip.startsWith('192.168.') || ip.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
    ) ||
    candidates[0] ||
    ''
  )
}

export default defineEventHandler((event) => {
  staff(event)
  setHeader(event, 'Cache-Control', 'no-store')
  const baseUrl = String(process.env.CONFIG_BASE_URL || useRuntimeConfig().baseUrl || '').trim()

  let lanUrl = ''
  if (!process.env.VERCEL) {
    const ip = getLanIp()
    if (ip) {
      const host = getRequestHost(event, { xForwardedHost: true }) || 'localhost:3000'
      const port = host.includes(':') ? host.split(':').pop() : ''
      lanUrl = `http://${ip}${port ? ':' + port : ''}`
    }
  }

  return { baseUrl, lanUrl }
})

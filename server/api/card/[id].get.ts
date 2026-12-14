import { readCards } from '../../utils/store'

export default defineEventHandler(async (event) => {
  setHeader(event, 'Cache-Control', 'no-store')
  const id = getRouterParam(event, 'id')
  if (!id || !/^[a-f0-9-]{36}$/.test(id)) {
    throw createError({ statusCode: 404 })
  }
  const cards = await readCards()
  const c = cards.find((item) => item.id === id)
  if (!c || c.status !== 'active') {
    return { status: 'unavailable' }
  }
  return { status: 'active', name: c.name, phone: c.phone }
})

import { randomUUID } from 'node:crypto'
import { mutateCards, readCards, staff, type Card } from '../utils/store'

const PHONE_RE = /^\+[1-9]\d{7,14}$/
const UUID_RE = /^[a-f0-9-]{36}$/

function cleanPhone(raw: unknown): string {
  return String(raw || '').replace(/[\s()-]/g, '')
}

function validateCardInput(nameRaw: unknown, phoneRaw: unknown) {
  const name = String(nameRaw || '').trim()
  const phone = cleanPhone(phoneRaw)
  if (!name || name.length > 100 || !PHONE_RE.test(phone)) {
    return null
  }
  return { name, phone }
}

export default defineEventHandler(async (event) => {
  staff(event)
  setHeader(event, 'Cache-Control', 'no-store')

  const method = getMethod(event)
  if (method === 'GET') {
    return readCards()
  }
  if (method !== 'POST') {
    throw createError({ statusCode: 405 })
  }

  const b = await readBody(event)

  if (b?.action === 'create') {
    const count = Math.min(50, Math.max(1, Math.floor(Number(b.count) || 1)))
    return mutateCards((cards) => {
      const created: Card[] = []
      for (let i = 0; i < count; i++) {
        const card: Card = {
          id: randomUUID(),
          name: '',
          phone: '',
          status: 'unassigned',
          created: new Date().toISOString()
        }
        cards.push(card)
        created.push(card)
      }
      return created
    })
  }

  if (b?.action === 'import') {
    if (b.consent !== true) {
      throw createError({ statusCode: 400, statusMessage: 'Consent confirmation is required for import' })
    }
    const rows = Array.isArray(b.rows) ? b.rows : []
    if (!rows.length || rows.length > 200) {
      throw createError({ statusCode: 400, statusMessage: 'Provide between 1 and 200 CSV rows' })
    }

    const validated = rows.map((row: any, idx: number) => {
      const parsed = validateCardInput(row?.name, row?.phone)
      if (!parsed) {
        throw createError({
          statusCode: 400,
          statusMessage: `Row ${idx + 1}: valid name and international phone (+...) required`
        })
      }
      const id = row?.id ? String(row.id).trim().toLowerCase() : ''
      if (id && !UUID_RE.test(id)) {
        throw createError({ statusCode: 400, statusMessage: `Row ${idx + 1}: invalid card ID` })
      }
      return { id, ...parsed }
    })

    return mutateCards((cards) => {
      let created = 0
      let updated = 0
      const affected: Card[] = []

      for (let i = 0; i < validated.length; i++) {
        const row = validated[i]
        if (row.id) {
          const existing = cards.find((c) => c.id === row.id)
          if (!existing) {
            throw createError({ statusCode: 400, statusMessage: `Row ${i + 1}: card ID ${row.id} not found` })
          }
          Object.assign(existing, { name: row.name, phone: row.phone, status: 'active' as const })
          affected.push(existing)
          updated++
        } else {
          const card: Card = {
            id: randomUUID(),
            name: row.name,
            phone: row.phone,
            status: 'active',
            created: new Date().toISOString()
          }
          cards.push(card)
          affected.push(card)
          created++
        }
      }

      return { created, updated, cards: affected }
    })
  }

  if (b?.action === 'deleteAll') {
    return mutateCards((cards) => {
      const count = cards.length
      cards.length = 0
      return { deletedAll: true, count }
    })
  }

  return mutateCards((cards) => {
    const idx = cards.findIndex((c) => c.id === b?.id)
    if (idx === -1) throw createError({ statusCode: 404 })
    const card = cards[idx]

    if (b.action === 'delete') {
      cards.splice(idx, 1)
      return { deleted: true, id: card.id }
    } else if (b.action === 'disable') {
      card.status = 'disabled'
    } else if (b.action === 'activate') {
      const parsed = validateCardInput(b.name, b.phone)
      if (!parsed || b.consent !== true) {
        throw createError({
          statusCode: 400,
          statusMessage: 'Valid name, international phone and consent required'
        })
      }
      Object.assign(card, { ...parsed, status: 'active' as const })
    } else {
      throw createError({ statusCode: 400 })
    }

    return card
  })
})

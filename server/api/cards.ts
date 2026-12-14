import { randomUUID } from 'node:crypto'
import {
  deleteAllCards,
  deleteCard,
  importCards,
  insertCards,
  listCards,
  staff,
  updateCard,
  type Card
} from '../utils/store'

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
    return listCards()
  }
  if (method !== 'POST') {
    throw createError({ statusCode: 405 })
  }

  const b = await readBody(event)

  if (b?.action === 'create') {
    const count = Math.min(50, Math.max(1, Math.floor(Number(b.count) || 1)))
    const now = new Date().toISOString()
    const batch: Card[] = Array.from({ length: count }, () => ({
      id: randomUUID(),
      name: '',
      phone: '',
      status: 'unassigned',
      created: now
    }))
    return insertCards(batch)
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

    return importCards(validated)
  }

  if (b?.action === 'deleteAll') {
    return deleteAllCards()
  }

  const id = String(b?.id || '').trim().toLowerCase()
  if (!UUID_RE.test(id)) {
    throw createError({ statusCode: 404 })
  }

  if (b.action === 'delete') {
    return deleteCard(id)
  }

  if (b.action === 'disable') {
    return updateCard(id, { status: 'disabled' })
  }

  if (b.action === 'activate') {
    const parsed = validateCardInput(b.name, b.phone)
    if (!parsed || b.consent !== true) {
      throw createError({
        statusCode: 400,
        statusMessage: 'Valid name, international phone and consent required'
      })
    }
    return updateCard(id, { ...parsed, status: 'active' })
  }

  throw createError({ statusCode: 400 })
})

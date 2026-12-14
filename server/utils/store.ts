import { Buffer } from 'node:buffer'
import { randomUUID, timingSafeEqual } from 'node:crypto'

export interface Card {
  id: string
  name: string
  phone: string
  status: 'unassigned' | 'active' | 'disabled'
  created: string
}

function getSupabaseConfig() {
  const c = useRuntimeConfig()
  const url = String(process.env.NUXT_SUPABASE_URL || c.supabaseUrl || '')
    .trim()
    .replace(/\/$/, '')
  const key = String(process.env.NUXT_SUPABASE_KEY || c.supabaseKey || '').trim()
  if (!url || !key) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Configure NUXT_SUPABASE_URL and NUXT_SUPABASE_KEY first'
    })
  }
  return { url, key }
}

async function sbFetch<T>(path: string, init: RequestInit & { prefer?: string } = {}): Promise<T> {
  const { url, key } = getSupabaseConfig()
  const headers: Record<string, string> = {
    apikey: key,
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined)
  }
  if (!key.startsWith('sb_')) {
    headers.Authorization = `Bearer ${key}`
  }
  if (init.prefer) {
    headers.Prefer = init.prefer
  }

  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers
  })

  const text = await res.text()
  let data: any = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = { message: text }
    }
  }

  if (!res.ok) {
    const code = data?.code || ''
    const msg = data?.message || res.statusText || 'Supabase request failed'
    if (code === '42P01' || code === 'PGRST205') {
      throw createError({
        statusCode: 503,
        statusMessage: "Supabase table 'cards' not found. Run supabase/schema.sql in Supabase SQL Editor."
      })
    }
    if (code === '42501') {
      throw createError({
        statusCode: 503,
        statusMessage:
          "Permission denied for table 'cards'. Run the GRANT statements in supabase/schema.sql or use your service_role key in NUXT_SUPABASE_KEY."
      })
    }
    throw createError({
      statusCode: res.status >= 400 && res.status < 500 ? res.status : 502,
      statusMessage: msg
    })
  }

  return data as T
}

export function listCards(): Promise<Card[]> {
  return sbFetch<Card[]>('cards?select=id,name,phone,status,created&order=created.asc')
}

export async function getCardById(id: string): Promise<Card | null> {
  const rows = await sbFetch<Card[]>(
    `cards?select=id,name,phone,status,created&id=eq.${encodeURIComponent(id)}&limit=1`
  )
  return rows[0] || null
}

export function insertCards(cards: Card[]): Promise<Card[]> {
  return sbFetch<Card[]>('cards', {
    method: 'POST',
    prefer: 'return=representation',
    body: JSON.stringify(cards)
  })
}

export async function updateCard(
  id: string,
  patch: Partial<Pick<Card, 'name' | 'phone' | 'status'>>
): Promise<Card> {
  const rows = await sbFetch<Card[]>(`cards?id=eq.${encodeURIComponent(id)}`, {
    method: 'PATCH',
    prefer: 'return=representation',
    body: JSON.stringify(patch)
  })
  if (!rows.length) throw createError({ statusCode: 404 })
  return rows[0]
}

export async function deleteCard(id: string) {
  const rows = await sbFetch<Card[]>(`cards?id=eq.${encodeURIComponent(id)}`, {
    method: 'DELETE',
    prefer: 'return=representation'
  })
  if (!rows.length) throw createError({ statusCode: 404 })
  return { deleted: true, id: rows[0].id }
}

export async function deleteAllCards() {
  const rows = await sbFetch<Card[]>('cards?id=not.is.null', {
    method: 'DELETE',
    prefer: 'return=representation'
  })
  return { deletedAll: true, count: rows.length }
}

export async function importCards(rows: { id: string; name: string; phone: string }[]) {
  const withId = rows.filter((r) => r.id)
  const withoutId = rows.filter((r) => !r.id)

  if (withId.length) {
    const idList = withId.map((r) => r.id).join(',')
    const existing = await sbFetch<{ id: string }[]>(`cards?select=id&id=in.(${idList})`)
    const found = new Set(existing.map((c) => c.id))
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].id && !found.has(rows[i].id)) {
        throw createError({
          statusCode: 400,
          statusMessage: `Row ${i + 1}: card ID ${rows[i].id} not found`
        })
      }
    }
  }

  const updatedCards = withId.length
    ? await Promise.all(
        withId.map((r) => updateCard(r.id, { name: r.name, phone: r.phone, status: 'active' }))
      )
    : []

  const insertedCards = withoutId.length
    ? await insertCards(
        withoutId.map((r) => ({
          id: randomUUID(),
          name: r.name,
          phone: r.phone,
          status: 'active' as const,
          created: new Date().toISOString()
        }))
      )
    : []

  return {
    created: insertedCards.length,
    updated: updatedCards.length,
    cards: [...updatedCards, ...insertedCards]
  }
}

/** Verifies the staff bearer password configured in NUXT_ADMIN_PASSWORD. */
export function staff(event: any) {
  const p = String(process.env.NUXT_ADMIN_PASSWORD || useRuntimeConfig().adminPassword || '').trim()
  const supplied = getHeader(event, 'authorization') || ''
  const expected = 'Bearer ' + p
  if (
    !p ||
    Buffer.byteLength(supplied) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))
  ) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid staff password' })
  }
}

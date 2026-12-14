import { Buffer } from 'node:buffer'
import { timingSafeEqual } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

export interface Card {
  id: string
  name: string
  phone: string
  status: 'unassigned' | 'active' | 'disabled'
  created: string
}

const DATA_FILE = resolve(process.cwd(), 'data/cards.json')

// Serialize writes so concurrent requests never clobber each other.
let writeQueue = Promise.resolve()

/** Reads all cards from the local JSON file, falling back to Nitro's bundled asset in serverless deployments. */
export async function readCards(): Promise<Card[]> {
  try {
    const raw = await readFile(DATA_FILE, 'utf8')
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch (err: any) {
    if (err?.code !== 'ENOENT') throw err
  }

  const bundled = await useStorage('assets:data').getItem('cards.json')
  if (Array.isArray(bundled)) return bundled as Card[]
  if (typeof bundled === 'string') {
    const parsed = JSON.parse(bundled)
    return Array.isArray(parsed) ? parsed : []
  }
  return []
}

/** Runs an atomic read-modify-write update against the local JSON store. */
export function mutateCards<T>(fn: (cards: Card[]) => T | Promise<T>): Promise<T> {
  if (process.env.VERCEL) {
    return Promise.reject(
      createError({
        statusCode: 503,
        statusMessage:
          'This Vercel deployment is read-only. Edit cards locally with npm run dev, commit data/cards.json, and push to redeploy.'
      })
    )
  }

  const task = writeQueue.then(async () => {
    const cards = await readCards()
    const result = await fn(cards)
    try {
      await mkdir(dirname(DATA_FILE), { recursive: true })
      const tmpFile = `${DATA_FILE}.tmp`
      await writeFile(tmpFile, JSON.stringify(cards, null, 2) + '\n', 'utf8')
      await rename(tmpFile, DATA_FILE)
    } catch (err: any) {
      if (err?.code === 'EROFS' || err?.code === 'EACCES' || err?.code === 'EPERM') {
        throw createError({
          statusCode: 503,
          statusMessage:
            'This deployment is read-only. Edit cards locally with npm run dev, commit data/cards.json, and push to redeploy.'
        })
      }
      throw err
    }
    return result
  })
  writeQueue = task.then(() => undefined, () => undefined)
  return task
}

/** Verifies the staff bearer password configured in NUXT_ADMIN_PASSWORD. */
export function staff(event: any) {
  const p = useRuntimeConfig().adminPassword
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

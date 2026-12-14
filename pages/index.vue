<template>
  <main class="shell" :class="{ 'printing-batch': printingBatch }">
    <header class="top no-print">
      <img class="logo" src="/logo.webp" alt="Universal Airport Assistance">
      <button v-if="logged" class="secondary" @click="logout">Sign out</button>
      <small v-else>STAFF PORTAL</small>
    </header>

    <template v-if="!logged">
      <section class="panel" style="max-width: 440px; margin: 60px auto">
        <small>TRAVEL CARD MANAGEMENT</small>
        <h1>Staff access</h1>
        <p class="muted">Sign in to issue, import, and activate travel cards.</p>
        <form @submit.prevent="load">
          <label>
            Staff password
            <input v-model="password" type="password" required autocomplete="current-password">
          </label>
          <button :disabled="busy">{{ busy ? 'Signing in...' : 'Sign in' }}</button>
        </form>
        <p v-if="error" class="error">{{ error }}</p>
        <NuxtLink to="/card/demo">Preview scanned card →</NuxtLink>
      </section>
    </template>

    <template v-else>
      <div class="portal-header no-print">
        <small>OPERATIONS / TRAVEL CARDS</small>
        <h1>Travel card management</h1>
        <p class="muted">Generate QR cards for printing, import traveler details via CSV, or activate individual cards.</p>
        <div class="stats">
          <div class="panel"><small>Total cards</small><strong>{{ cards.length }}</strong></div>
          <div class="panel"><small>Active cards</small><strong>{{ statusCounts.active }}</strong></div>
          <div class="panel"><small>Unassigned</small><strong>{{ statusCounts.unassigned }}</strong></div>
        </div>
        <p v-if="notice" class="notice">{{ notice }}</p>
        <p v-if="error" class="error">{{ error }}</p>
      </div>

      <div class="layout">
        <section class="panel inventory-panel no-print">
          <div class="between" style="margin-bottom: 12px">
            <h2 style="margin: 0">Card inventory</h2>
            <div class="row">
              <button type="button" class="secondary" :disabled="!filtered.length || busy" @click="printBatch">
                Print all ({{ filtered.length }})
              </button>
              <button type="button" class="ghost" :disabled="!cards.length" @click="exportCsv">
                Export CSV
              </button>
              <button type="button" class="danger" :disabled="!cards.length || busy" @click="removeAllCards">
                Delete all
              </button>
            </div>
          </div>

          <div class="row">
            <label>
              Quantity
              <input v-model.number="count" type="number" min="1" max="50" style="width: 85px; margin: 0">
            </label>
            <button :disabled="busy" @click="create">Generate cards</button>
          </div>

          <div class="tabs">
            <button
              v-for="tab in tabs"
              :key="tab.key"
              type="button"
              class="tab"
              :class="{ active: statusFilter === tab.key }"
              @click="statusFilter = tab.key"
            >
              {{ tab.label }} ({{ tab.count }})
            </button>
          </div>

          <input v-model="search" placeholder="Search name, phone or card ID">

          <div class="inventory-list">
            <div
              v-for="c in filtered"
              :key="c.id"
              class="record"
              :class="{ selected: selected?.id === c.id }"
            >
              <div>
                <strong>{{ c.name || 'Unassigned card' }}</strong>
                <span v-if="c.phone" class="muted"> · {{ c.phone }}</span><br>
                <small>{{ c.id.slice(0, 8).toUpperCase() }}</small>
                <span class="pill" :class="c.status">{{ c.status }}</span>
              </div>
              <button class="secondary" @click="select(c)">Manage</button>
            </div>
            <p v-if="!filtered.length" class="muted">No matching cards.</p>
          </div>

          <div class="csv-box">
            <div class="between">
              <div>
                <h3 style="margin-bottom: 2px">Import details from CSV</h3>
                <small>Upload a CSV with <code>name,phone</code> (creates &amp; activates) or <code>id,name,phone</code> (updates existing cards).</small>
              </div>
              <button type="button" class="ghost" @click="downloadCsvTemplate">Sample CSV</button>
            </div>

            <input
              ref="csvInput"
              type="file"
              accept=".csv,text/csv"
              style="margin-top: 10px"
              @change="onCsvFile"
            >

            <div v-if="csvPreview" class="csv-summary">
              <div>
                <strong>{{ csvPreview.valid.length }}</strong> valid row(s) ready
                <span v-if="csvPreview.invalid.length" class="error">
                  · <strong>{{ csvPreview.invalid.length }}</strong> skipped (invalid)
                </span>
              </div>
              <ul v-if="csvPreview.invalid.length" style="margin: 6px 0 0; padding-left: 18px">
                <li v-for="bad in csvPreview.invalid.slice(0, 5)" :key="bad.row" class="error">
                  Row {{ bad.row }}: {{ bad.reason }}
                </li>
              </ul>
              <label v-if="csvPreview.valid.length" class="row" style="margin-top: 10px">
                <input style="width: auto; margin: 0" type="checkbox" v-model="csvConsent">
                All listed cardholders consent to public contact details
              </label>
              <div v-if="csvPreview.valid.length" class="row" style="margin-top: 10px">
                <button type="button" :disabled="busy || !csvConsent" @click="importCsv">
                  Import &amp; activate ({{ csvPreview.valid.length }})
                </button>
                <button type="button" class="secondary" :disabled="busy" @click="clearCsv">Clear</button>
              </div>
            </div>
          </div>
        </section>

        <section class="panel activation-panel">
          <div class="no-print">
            <div class="between" style="margin-bottom: 6px">
              <h2 style="margin: 0">Card print preview &amp; activation</h2>
              <span v-if="selected" class="pill" :class="selected.status">{{ selected.status }}</span>
            </div>
            <p v-if="!selected" class="muted">Select a card from inventory or generate a new card.</p>
          </div>

          <template v-if="selected">
            <small class="no-print">{{ selected.id }}</small>
            <div v-if="lanBaseUrl && staffBaseUrl" class="tabs no-print" style="margin: 8px 0 4px">
              <button
                type="button"
                class="tab"
                :class="{ active: !useLanIp }"
                @click="setQrTarget(false)"
              >
                Live URL ({{ staffBaseUrl }})
              </button>
              <button
                type="button"
                class="tab"
                :class="{ active: useLanIp }"
                @click="setQrTarget(true)"
              >
                Local IP ({{ lanBaseUrl }})
              </button>
            </div>
            <small class="muted no-print" style="display: block; margin-top: 4px; word-break: break-all">
              QR scans to: {{ url }}
            </small>

            <div class="card-preview-wrap">
              <TravelCard mode="qr" :qr-src="qr" :card-id="selected.id" />
            </div>

            <div class="row no-print" style="margin-bottom: 18px">
              <button type="button" @click="printSingle">Print card</button>
              <a v-if="cardPng" class="btn secondary" :href="cardPng" :download="'uaa-card-' + selected.id.slice(0, 8) + '.png'">Download card</a>
              <a v-if="qr" class="btn secondary" :href="qr" :download="selected.id + '.png'">QR only</a>
              <button type="button" class="ghost" @click="copyLink">Copy link</button>
              <a class="btn ghost" :href="url" target="_blank" rel="noopener">View scanned card</a>
            </div>

            <form class="no-print" @submit.prevent="save">
              <label>
                Cardholder name
                <input v-model="name" required maxlength="100" placeholder="e.g. Rajesh Aravind">
              </label>
              <label>
                International phone
                <div class="phone-group" :class="{ 'phone-group-custom': countryCode === 'custom' }">
                  <select v-model="countryCode" aria-label="Country code">
                    <option v-for="c in COUNTRY_CODES" :key="c.code" :value="c.code">{{ c.label }}</option>
                    <option value="custom">Other (+...)</option>
                  </select>
                  <input
                    v-if="countryCode === 'custom'"
                    v-model="customCode"
                    placeholder="+Code"
                    maxlength="5"
                    required
                    aria-label="Custom country code"
                  >
                  <input
                    v-model="localPhone"
                    type="tel"
                    inputmode="tel"
                    placeholder="98765 43210"
                    required
                    aria-label="Phone number"
                  >
                </div>
                <small class="muted phone-hint">
                  Full number: <strong>{{ fullPhone || 'Select country code and enter number' }}</strong>
                </small>
              </label>
              <label class="row">
                <input style="width: auto; margin: 0" type="checkbox" v-model="consent" required>
                Owner consents to public contact details
              </label>
              <div class="row" style="margin-top: 18px">
                <button :disabled="busy">{{ selected.status === 'active' ? 'Save changes' : 'Activate card' }}</button>
                <button type="button" class="secondary" :disabled="busy || selected.status === 'disabled'" @click="disable">Disable</button>
                <button type="button" class="danger" :disabled="busy" @click="removeCard">Delete</button>
              </div>
            </form>
          </template>
        </section>
      </div>

      <div v-if="printingBatch" class="print-batch-only">
        <TravelCard v-for="item in batchItems" :key="item.id" mode="qr" :qr-src="item.qr" :card-id="item.id" />
      </div>
    </template>
  </main>
</template>

<script setup lang="ts">
import QRCode from 'qrcode'

interface CsvRow {
  id?: string
  name: string
  phone: string
}

interface CsvPreview {
  valid: CsvRow[]
  invalid: { row: number; reason: string }[]
}

const SESSION_KEY = 'uaa_staff_password'
const PHONE_RE = /^\+[1-9]\d{7,14}$/
const UUID_RE = /^[a-f0-9-]{36}$/

const COUNTRY_CODES = [
  { code: '+91', label: 'India (+91)' },
  { code: '+971', label: 'UAE (+971)' },
  { code: '+1', label: 'US / Canada (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+966', label: 'Saudi Arabia (+966)' },
  { code: '+974', label: 'Qatar (+974)' },
  { code: '+968', label: 'Oman (+968)' },
  { code: '+965', label: 'Kuwait (+965)' },
  { code: '+973', label: 'Bahrain (+973)' },
  { code: '+65', label: 'Singapore (+65)' },
  { code: '+60', label: 'Malaysia (+60)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+49', label: 'Germany (+49)' },
  { code: '+33', label: 'France (+33)' },
  { code: '+39', label: 'Italy (+39)' },
  { code: '+34', label: 'Spain (+34)' },
  { code: '+31', label: 'Netherlands (+31)' },
  { code: '+41', label: 'Switzerland (+41)' },
  { code: '+81', label: 'Japan (+81)' },
  { code: '+82', label: 'South Korea (+82)' },
  { code: '+86', label: 'China (+86)' },
  { code: '+66', label: 'Thailand (+66)' },
  { code: '+62', label: 'Indonesia (+62)' },
  { code: '+63', label: 'Philippines (+63)' },
  { code: '+94', label: 'Sri Lanka (+94)' },
  { code: '+977', label: 'Nepal (+977)' },
  { code: '+880', label: 'Bangladesh (+880)' },
  { code: '+92', label: 'Pakistan (+92)' },
  { code: '+27', label: 'South Africa (+27)' },
  { code: '+64', label: 'New Zealand (+64)' }
]

const SORTED_COUNTRY_CODES = [...COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length)

const password = ref('')
const logged = ref(false)
const cards = ref<any[]>([])
const selected = ref<any>(null)
const name = ref('')
const countryCode = ref('+91')
const customCode = ref('+')
const localPhone = ref('')
const consent = ref(false)
const count = ref(1)
const search = ref('')
const statusFilter = ref<'all' | 'active' | 'unassigned' | 'disabled'>('all')
const error = ref('')
const notice = ref('')
const busy = ref(false)
const qr = ref('')
const cardPng = ref('')
const url = ref('')
const staffBaseUrl = ref('')
const lanBaseUrl = ref('')
const useLanIp = ref(false)

const csvInput = ref<HTMLInputElement | null>(null)
const csvPreview = ref<CsvPreview | null>(null)
const csvConsent = ref(false)

const printingBatch = ref(false)
const batchItems = ref<{ id: string; qr: string }[]>([])

const config = useRuntimeConfig()

const statusCounts = computed(() => ({
  active: cards.value.filter((c) => c.status === 'active').length,
  unassigned: cards.value.filter((c) => c.status === 'unassigned').length,
  disabled: cards.value.filter((c) => c.status === 'disabled').length
}))

const tabs = computed(() => [
  { key: 'all' as const, label: 'All', count: cards.value.length },
  { key: 'active' as const, label: 'Active', count: statusCounts.value.active },
  { key: 'unassigned' as const, label: 'Unassigned', count: statusCounts.value.unassigned },
  { key: 'disabled' as const, label: 'Disabled', count: statusCounts.value.disabled }
])

const filtered = computed(() =>
  cards.value.filter((c) => {
    if (statusFilter.value !== 'all' && c.status !== statusFilter.value) return false
    const q = search.value.trim().toLowerCase()
    if (!q) return true
    return [c.name, c.phone, c.id].join(' ').toLowerCase().includes(q)
  })
)

const fullPhone = computed(() => {
  const num = localPhone.value.replace(/[\s()-]/g, '')
  if (!num) return ''
  if (num.startsWith('+')) return num
  const rawCode = countryCode.value === 'custom' ? customCode.value.trim() : countryCode.value
  const code = (rawCode.startsWith('+') ? rawCode : '+' + rawCode).replace(/[^\d+]/g, '')
  return code + num
})

const headers = () => ({ Authorization: 'Bearer ' + password.value })

function cardUrl(id: string): string {
  const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  const base =
    useLanIp.value && lanBaseUrl.value
      ? lanBaseUrl.value
      : staffBaseUrl.value || (isLocalHost && lanBaseUrl.value ? lanBaseUrl.value : window.location.origin)
  return `${base.replace(/\/$/, '')}/card/${id}`
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

async function composeCardPng(qrDataUrl: string, cardId: string): Promise<string> {
  const [bg, qrImg] = await Promise.all([loadImage('/card-bg.jpg'), loadImage(qrDataUrl)])
  const canvas = document.createElement('canvas')
  canvas.width = bg.naturalWidth || 864
  canvas.height = bg.naturalHeight || 1152
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  ctx.drawImage(bg, 0, 0, canvas.width, canvas.height)

  const qrSize = Math.round(canvas.width * 0.32)
  const pad = Math.round(canvas.width * 0.022)
  const idFont = Math.round(canvas.width * 0.0205)
  const idGap = cardId ? Math.round(canvas.width * 0.011) + idFont : 0
  const boxW = qrSize + pad * 2
  const boxH = qrSize + pad * 2 + idGap
  const x = Math.round((canvas.width - boxW) / 2)
  const y = Math.round(canvas.height * 0.118)
  const r = Math.round(canvas.width * 0.025)

  ctx.save()
  ctx.shadowColor = 'rgba(8, 61, 119, 0.14)'
  ctx.shadowBlur = Math.round(canvas.width * 0.02)
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + boxW, y, x + boxW, y + boxH, r)
  ctx.arcTo(x + boxW, y + boxH, x, y + boxH, r)
  ctx.arcTo(x, y + boxH, x, y, r)
  ctx.arcTo(x, y, x + boxW, y, r)
  ctx.closePath()
  ctx.fill()
  ctx.restore()

  ctx.drawImage(qrImg, x + pad, y + pad, qrSize, qrSize)

  if (cardId) {
    ctx.font = `700 ${idFont}px 'Plus Jakarta Sans', system-ui, sans-serif`
    ctx.fillStyle = '#083d77'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'bottom'
    ctx.fillText(`ID: ${cardId.slice(0, 8).toUpperCase()}`, Math.round(x + boxW / 2), y + boxH - Math.round(pad * 0.85))
  }

  const footerEmail = String(config.public.email || '').trim()
  const footerPhone = String(config.public.bookingPhone || '').trim()
  if (footerEmail || footerPhone) {
    const fSize = Math.round(canvas.width * 0.0225)
    const lineH = Math.round(fSize * 1.38)
    const centerX = Math.round(canvas.width * 0.325)
    const bottomY = Math.round(canvas.height * 0.952)
    const lines: [string, string][] = []
    if (footerEmail) lines.push(['Email: ', footerEmail])
    if (footerPhone) lines.push(['Booking Team: ', footerPhone])

    ctx.fillStyle = '#084a83'
    ctx.textBaseline = 'bottom'
    ctx.textAlign = 'left'

    lines.forEach(([lbl, val], i) => {
      const yPos = bottomY - (lines.length - 1 - i) * lineH
      ctx.font = `700 ${fSize}px 'Plus Jakarta Sans', system-ui, sans-serif`
      const lblW = ctx.measureText(lbl).width
      ctx.font = `600 ${fSize}px 'Plus Jakarta Sans', system-ui, sans-serif`
      const valW = ctx.measureText(val).width
      const startX = Math.round(centerX - (lblW + valW) / 2)

      ctx.font = `700 ${fSize}px 'Plus Jakarta Sans', system-ui, sans-serif`
      ctx.fillText(lbl, startX, yPos)
      ctx.font = `600 ${fSize}px 'Plus Jakarta Sans', system-ui, sans-serif`
      ctx.fillText(val, startX + lblW, yPos)
    })
  }

  return canvas.toDataURL('image/png')
}

async function load() {
  error.value = ''
  busy.value = true
  try {
    const [cardList, staffCfg] = await Promise.all([
      $fetch<any[]>('/api/cards', { headers: headers() }),
      $fetch<{ baseUrl?: string; lanUrl?: string }>('/api/config', { headers: headers() })
    ])
    cards.value = cardList
    staffBaseUrl.value = staffCfg?.baseUrl || ''
    lanBaseUrl.value = staffCfg?.lanUrl || ''
    if (!logged.value && lanBaseUrl.value) {
      useLanIp.value = true
    }
    logged.value = true
    sessionStorage.setItem(SESSION_KEY, password.value)
    if (selected.value) {
      const updated = cards.value.find((c) => c.id === selected.value.id)
      if (updated) {
        await select(updated)
      } else {
        selected.value = null
        qr.value = ''
        cardPng.value = ''
        if (cards.value.length) await select(cards.value[0])
      }
    } else if (cards.value.length) {
      await select(cards.value[0])
    }
  } catch (e: any) {
    sessionStorage.removeItem(SESSION_KEY)
    error.value = e.data?.statusMessage || e.message
  } finally {
    busy.value = false
  }
}

onMounted(() => {
  const saved = sessionStorage.getItem(SESSION_KEY)
  if (saved) {
    password.value = saved
    load()
  }
})

function logout() {
  sessionStorage.removeItem(SESSION_KEY)
  password.value = ''
  logged.value = false
  cards.value = []
  selected.value = null
  qr.value = ''
  cardPng.value = ''
  staffBaseUrl.value = ''
  lanBaseUrl.value = ''
  useLanIp.value = false
  error.value = ''
  notice.value = ''
  clearCsv()
}

function applyPhoneToInputs(rawPhone: string) {
  const clean = String(rawPhone || '').replace(/[\s()-]/g, '')
  if (!clean) {
    countryCode.value = '+91'
    customCode.value = '+'
    localPhone.value = ''
    return
  }
  const match = SORTED_COUNTRY_CODES.find((item) => clean.startsWith(item.code))
  if (match) {
    countryCode.value = match.code
    customCode.value = '+'
    localPhone.value = clean.slice(match.code.length)
    return
  }
  const fallback = clean.match(/^(\+\d{1,3})(\d+)$/)
  if (fallback) {
    countryCode.value = 'custom'
    customCode.value = fallback[1]
    localPhone.value = fallback[2]
    return
  }
  countryCode.value = '+91'
  localPhone.value = clean
}

async function select(c: any) {
  selected.value = c
  name.value = c.name
  applyPhoneToInputs(c.phone)
  consent.value = c.status === 'active'
  url.value = cardUrl(c.id)
  qr.value = await QRCode.toDataURL(url.value, { width: 600, margin: 2, errorCorrectionLevel: 'M' })
  cardPng.value = await composeCardPng(qr.value, c.id).catch(() => '')
}

function printSingle() {
  printingBatch.value = false
  window.print()
}

async function printBatch() {
  if (!filtered.value.length) return
  busy.value = true
  error.value = ''
  try {
    batchItems.value = await Promise.all(
      filtered.value.map(async (c) => ({
        id: c.id,
        qr: await QRCode.toDataURL(cardUrl(c.id), { width: 600, margin: 2, errorCorrectionLevel: 'M' })
      }))
    )
    printingBatch.value = true
    await nextTick()
    const cleanup = () => {
      printingBatch.value = false
      window.removeEventListener('afterprint', cleanup)
    }
    window.addEventListener('afterprint', cleanup)
    window.print()
  } catch (e: any) {
    error.value = e.message || 'Unable to prepare batch print'
    printingBatch.value = false
  } finally {
    busy.value = false
  }
}

async function copyLink() {
  if (!url.value) return
  try {
    await navigator.clipboard.writeText(url.value)
    notice.value = 'Public card link copied to clipboard.'
  } catch {
    error.value = 'Clipboard unavailable here; copy the URL from View scanned card.'
  }
}

async function action(body: any, successMsg: string) {
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    const result: any = await $fetch('/api/cards', { method: 'POST', headers: headers(), body })
    await load()
    const focusCard = Array.isArray(result) ? result[0] : result?.cards?.[0] || result
    if (focusCard?.id) await select(focusCard)
    notice.value = successMsg
  } catch (e: any) {
    error.value = e.data?.statusMessage || e.message
  } finally {
    busy.value = false
  }
}

function create() {
  const n = Math.min(50, Math.max(1, Math.floor(Number(count.value) || 1)))
  return action({ action: 'create', count: n }, `${n} card${n === 1 ? '' : 's'} generated.`)
}

function save() {
  const wasActive = selected.value.status === 'active'
  return action(
    {
      action: 'activate',
      id: selected.value.id,
      name: name.value,
      phone: fullPhone.value,
      consent: consent.value
    },
    wasActive ? 'Card details updated.' : 'Card activated.'
  )
}

function disable() {
  return action({ action: 'disable', id: selected.value.id }, 'Card disabled.')
}

function setQrTarget(useLocal: boolean) {
  useLanIp.value = useLocal
  if (selected.value) select(selected.value)
}

function removeCard() {
  if (!selected.value) return
  const label = selected.value.name || selected.value.id.slice(0, 8).toUpperCase()
  if (!window.confirm(`Delete card "${label}"? This cannot be undone.`)) return
  const id = selected.value.id
  selected.value = null
  return action({ action: 'delete', id }, 'Card deleted.')
}

function removeAllCards() {
  if (!cards.value.length) return
  if (!window.confirm(`Delete all ${cards.value.length} card(s)? This cannot be undone.`)) return
  selected.value = null
  qr.value = ''
  cardPng.value = ''
  return action({ action: 'deleteAll' }, 'All cards deleted.')
}

function parseCsvRows(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i]
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      row.push(field.trim())
      field = ''
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i++
      row.push(field.trim())
      if (row.some((cell) => cell !== '')) rows.push(row)
      row = []
      field = ''
    } else {
      field += ch
    }
  }
  row.push(field.trim())
  if (row.some((cell) => cell !== '')) rows.push(row)
  return rows
}

function findColumn(headersRow: string[], aliases: string[]): number {
  return headersRow.findIndex((h) => aliases.includes(h.toLowerCase().replace(/[\s_-]+/g, '')))
}

async function onCsvFile(event: Event) {
  error.value = ''
  notice.value = ''
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return

  const parsed = parseCsvRows(await file.text())
  if (!parsed.length) {
    error.value = 'CSV file is empty.'
    return
  }

  const first = parsed[0]
  let idIdx = findColumn(first, ['id', 'cardid', 'uuid'])
  let nameIdx = findColumn(first, ['name', 'cardholder', 'cardholdername', 'fullname', 'owner'])
  let phoneIdx = findColumn(first, ['phone', 'phonenumber', 'mobile', 'contact', 'telephone', 'number'])

  let startRow = 0
  if (nameIdx !== -1 || phoneIdx !== -1) {
    startRow = 1
  } else if (first.length >= 3 && UUID_RE.test(first[0].toLowerCase())) {
    idIdx = 0
    nameIdx = 1
    phoneIdx = 2
  } else {
    idIdx = -1
    nameIdx = 0
    phoneIdx = 1
  }

  if (nameIdx === -1 || phoneIdx === -1) {
    error.value = 'CSV must include name and phone columns.'
    return
  }

  const valid: CsvRow[] = []
  const invalid: { row: number; reason: string }[] = []

  for (let i = startRow; i < parsed.length; i++) {
    const cells = parsed[i]
    const rowNum = i + 1
    const rawId = idIdx >= 0 ? (cells[idIdx] || '').trim().toLowerCase() : ''
    const rawName = (cells[nameIdx] || '').trim()
    const rawPhone = (cells[phoneIdx] || '').replace(/[\s()-]/g, '')

    if (rawId && !UUID_RE.test(rawId)) {
      invalid.push({ row: rowNum, reason: 'Invalid card ID format' })
      continue
    }
    if (!rawName || rawName.length > 100) {
      invalid.push({ row: rowNum, reason: 'Missing or too-long name' })
      continue
    }
    if (!PHONE_RE.test(rawPhone)) {
      invalid.push({ row: rowNum, reason: 'Phone must start with + and country code' })
      continue
    }

    valid.push(rawId ? { id: rawId, name: rawName, phone: rawPhone } : { name: rawName, phone: rawPhone })
  }

  csvConsent.value = false
  csvPreview.value = { valid, invalid }
}

function clearCsv() {
  csvPreview.value = null
  csvConsent.value = false
  if (csvInput.value) csvInput.value.value = ''
}

async function importCsv() {
  if (!csvPreview.value?.valid.length) return
  busy.value = true
  error.value = ''
  notice.value = ''
  try {
    const res: any = await $fetch('/api/cards', {
      method: 'POST',
      headers: headers(),
      body: { action: 'import', consent: csvConsent.value, rows: csvPreview.value.valid }
    })
    await load()
    if (res?.cards?.[0]) await select(res.cards[0])
    notice.value = `Imported ${res.created + res.updated} card(s) (${res.created} created, ${res.updated} updated).`
    clearCsv()
  } catch (e: any) {
    error.value = e.data?.statusMessage || e.message
  } finally {
    busy.value = false
  }
}

function csvCell(val: unknown): string {
  const s = String(val ?? '')
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function triggerDownload(filename: string, content: string, mime = 'text/csv;charset=utf-8') {
  const blobUrl = URL.createObjectURL(new Blob([content], { type: mime }))
  const a = document.createElement('a')
  a.href = blobUrl
  a.download = filename
  a.click()
  URL.revokeObjectURL(blobUrl)
}

function downloadCsvTemplate() {
  triggerDownload('uaa-cards-template.csv', 'name,phone\nRajesh Aravind,+918660135506\n')
}

function exportCsv() {
  const lines = ['id,name,phone,status,created']
  for (const c of cards.value) {
    lines.push([c.id, c.name, c.phone, c.status, c.created].map(csvCell).join(','))
  }
  triggerDownload('uaa-cards-export.csv', lines.join('\n') + '\n')
}
</script>

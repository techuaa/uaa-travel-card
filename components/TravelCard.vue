<template>
  <div class="travel-card">
    <img class="travel-card-bg" src="/card-bg.jpg" alt="Universal Airport Assistance travel card">

    <div v-if="mode === 'qr'" class="travel-card-slot travel-card-slot-qr">
      <div v-if="qrSrc" class="travel-card-qr-frame">
        <img :src="qrSrc" class="travel-card-qr" alt="Card QR code">
        <div v-if="shortId" class="travel-card-qr-id">ID: {{ shortId }}</div>
      </div>
    </div>

    <div v-else-if="mode === 'details'" class="travel-card-slot travel-card-slot-text">
      <div class="travel-card-text-box" :style="{ fontSize: textFontSize }">
        <span class="travel-card-label">NAME :</span>
        <span class="travel-card-value">{{ name }}</span>
        <span class="travel-card-label">CONTACT :</span>
        <a class="travel-card-value travel-card-phone" :href="'tel:' + phone">{{ displayPhone }}</a>
      </div>
    </div>

    <div v-else class="travel-card-slot travel-card-slot-text">
      <div class="travel-card-status">{{ message }}</div>
    </div>

    <div v-if="supportEmail || bookingPhone" class="travel-card-footer">
      <div v-if="supportEmail" class="travel-card-footer-line">
        <span class="travel-card-footer-label">Email:</span>
        <a class="travel-card-footer-val" :href="'mailto:' + supportEmail">{{ supportEmail }}</a>
      </div>
      <div v-if="bookingPhone" class="travel-card-footer-line">
        <span class="travel-card-footer-label">Booking Team:</span>
        <a class="travel-card-footer-val" :href="'tel:' + cleanBookingPhone">{{ bookingPhone }}</a>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
const props = defineProps<{
  mode: 'qr' | 'details' | 'message'
  qrSrc?: string
  cardId?: string
  name?: string
  phone?: string
  message?: string
}>()

const shortId = computed(() => (props.cardId ? props.cardId.slice(0, 8).toUpperCase() : ''))

const config = useRuntimeConfig()
const supportEmail = computed(() => String(config.public.email || '').trim())
const bookingPhone = computed(() => String(config.public.bookingPhone || '').trim())
const cleanBookingPhone = computed(() => bookingPhone.value.replace(/[\s()-]/g, ''))

const displayPhone = computed(() => {
  const raw = String(props.phone || '').trim()
  if (/^\+1\d{10}$/.test(raw)) return `+1 ${raw.slice(2)}`
  if (/^\+\d{2}\d{10}$/.test(raw)) return `${raw.slice(0, 3)} ${raw.slice(3)}`
  return raw
})

const textFontSize = computed(() => {
  const valueLen = Math.max((props.name || '').length, displayPhone.value.length)
  const maxLen = 'CONTACT : '.length + valueLen
  if (maxLen <= 24) return '4.7cqw'
  return `${Math.max(2.8, (4.7 * 24) / maxLen).toFixed(2)}cqw`
})
</script>

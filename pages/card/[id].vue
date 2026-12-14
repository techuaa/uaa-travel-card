<template>
  <main class="public">
    <TravelCard
      v-if="card?.status === 'active'"
      mode="details"
      :name="card.name"
      :phone="card.phone"
    />
    <TravelCard
      v-else-if="status === 'pending'"
      mode="message"
      message="LOADING CARD..."
    />
    <TravelCard
      v-else-if="error"
      mode="message"
      message="UNABLE TO LOAD CARD"
    />
    <TravelCard
      v-else
      mode="message"
      message="THIS CARD IS NOT ACTIVE"
    />

    <template v-if="card?.status === 'active'">
      <div class="public-actions">
        <a class="btn" :href="'tel:' + card.phone">Call cardholder</a>
        <a class="btn secondary" :href="'https://wa.me/' + card.phone.replace(/\D/g, '')">WhatsApp</a>
      </div>
      <p class="muted public-note">
        Found this luggage? Contact the owner above to help reunite them with their belongings.
      </p>
    </template>
  </main>
</template>

<script setup lang="ts">
const route = useRoute()
const demo = route.params.id === 'demo'
const { data: card, status, error } = await useAsyncData('card-' + route.params.id, () =>
  demo
    ? Promise.resolve({ status: 'active', name: 'Rajesh Aravind', phone: '+918660135506' })
    : $fetch<any>('/api/card/' + encodeURIComponent(String(route.params.id)))
)
</script>

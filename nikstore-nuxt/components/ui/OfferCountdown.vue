<template>
  <div v-if="end" class="timer" role="timer">
    <template v-if="left && left.days > 0">
      <span>{{ toPersianDigits(left.days) }} روز</span>
    </template>
    <span>{{ digits('hours') }}</span><span>:</span><span>{{ digits('minutes') }}</span><span>:</span><span>{{ digits('seconds') }}</span>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { toPersianDigits, toPersianDigits2 } from '~/utils/format'
import { timeLeft } from '~/utils/countdown'

// Counts down to the end the admin set. Starts after mount so the server and client markup match.
const props = defineProps({ end: { type: String, default: null } })
const emit = defineEmits(['ended'])

const now = ref(null)
let timer = null
const left = computed(() => (now.value === null ? null : timeLeft(props.end, now.value)))
const digits = (part) => (left.value ? toPersianDigits2(left.value[part]) : '--')

watch(left, (l) => { if (l?.over) emit('ended') })
onMounted(() => {
  now.value = Date.now()
  timer = setInterval(() => { now.value = Date.now() }, 1000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<style scoped>
.timer { display: flex; align-items: center; gap: 4px; flex-shrink: 0; direction: ltr; }
.timer span {
  min-width: 24px; padding: 6px 7px; border-radius: 8px; text-align: center;
  font-size: 12.5px; font-weight: 700; color: #fff; background: rgba(0, 0, 0, .28);
}
[data-theme='light'] .timer span { color: var(--text-primary); background: rgba(255, 255, 255, .65); }
</style>

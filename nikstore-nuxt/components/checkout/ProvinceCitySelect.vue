<template>
  <label :class="['loc', `loc--${variant}`]">
    <span class="loc__label">استان</span>
    <select
      class="loc__control"
      :value="province"
      :required="required"
      autocomplete="address-level1"
      @change="onProvince($event.target.value)"
    >
      <option value="" disabled>انتخاب استان</option>
      <option v-for="p in provinceOptions" :key="p" :value="p">{{ p }}</option>
    </select>
  </label>

  <label :class="['loc', `loc--${variant}`]">
    <span class="loc__label">شهر</span>
    <select
      v-if="!typing"
      class="loc__control"
      :value="city"
      :required="required"
      :disabled="!province"
      autocomplete="address-level2"
      @change="onCity($event.target.value)"
    >
      <option value="" disabled>{{ province ? 'انتخاب شهر' : 'اول استان را انتخاب کنید' }}</option>
      <option v-for="c in cityOptions" :key="c" :value="c">{{ c }}</option>
      <option :value="OTHER">شهر من در فهرست نیست…</option>
    </select>
    <span v-else class="loc__typing">
      <input
        class="loc__control"
        :value="city"
        type="text"
        maxlength="50"
        placeholder="نام شهر را بنویسید"
        :required="required"
        autocomplete="address-level2"
        @input="$emit('update:city', $event.target.value.trim())"
      >
      <button type="button" class="loc__back" @click="backToList">انتخاب از فهرست</button>
    </span>
  </label>
</template>

<script setup>
import { computed, ref } from 'vue'
import { PROVINCES, citiesOf } from '~/utils/iranLocations'

const props = defineProps({
  province: { type: String, default: '' },
  city: { type: String, default: '' },
  required: { type: Boolean, default: false },
  // matches the look of the form it is placed in: 'addr' (checkout), 'gf' (guest), 'field' (profile)
  variant: { type: String, default: 'addr' },
})
const emit = defineEmits(['update:province', 'update:city'])

const OTHER = '__other__'
// true while the customer types a city that is not in the list
const typing = ref(false)

// An address saved earlier as free text may name a province/city that is not in the list — keep it
// selectable instead of silently blanking it.
const provinceOptions = computed(() =>
  props.province && !PROVINCES.includes(props.province) ? [props.province, ...PROVINCES] : PROVINCES,
)
const cityOptions = computed(() => {
  const list = citiesOf(props.province)
  return props.city && !list.includes(props.city) && !typing.value ? [props.city, ...list] : list
})


function onProvince(value) {
  emit('update:province', value)
  emit('update:city', '') // the old city belongs to the old province
  typing.value = false
}

function onCity(value) {
  if (value === OTHER) {
    typing.value = true
    emit('update:city', '')
    return
  }
  emit('update:city', value)
}

function backToList() {
  typing.value = false
  emit('update:city', '')
}
</script>

<style scoped>
.loc { min-width: 0; display: flex; flex-direction: column; font-size: 12px; color: var(--text-secondary); }
.loc__control {
  width: 100%;
  min-width: 0;
  color: var(--text-primary);
  font-family: inherit;
  outline: none;
  border: 1px solid var(--glass-border);
}
.loc__control:disabled { opacity: .6; }
.loc__control:focus { border-color: var(--brand-light); }
[data-theme='light'] .loc__control:focus { border-color: var(--brand-dark); }
.loc__control option { color: #14231c; background: #fff; }

/* checkout address form */
.loc--addr { gap: 5px; }
.loc--addr .loc__control { border-radius: 10px; background: rgba(9, 15, 12, .18); padding: 9px 10px; font-size: 12.5px; }
[data-theme='light'] .loc--addr .loc__control { background: rgba(255, 255, 255, .55); }

/* guest shipping form */
.loc--gf { gap: 5px; }
.loc--gf .loc__control { border-radius: 10px; background: rgba(9, 15, 12, .18); padding: 9px 10px; font-size: 13px; }
[data-theme='light'] .loc--gf .loc__control { background: rgba(255, 255, 255, .55); }

/* profile page */
.loc--field { gap: 6px; }
.loc--field .loc__label { font-weight: 600; }
.loc--field .loc__control { padding: 12px 14px; border-radius: 14px; font-size: 13px; background: var(--glass); }
[data-theme='light'] .loc--field .loc__control { box-shadow: var(--glass-shadow); }

.loc__typing { display: flex; flex-direction: column; gap: 4px; }
.loc__back {
  align-self: flex-start; padding: 0; border: 0; background: none; cursor: pointer;
  font-size: 11.5px; font-weight: 600; color: var(--brand-light); text-decoration: underline;
}
[data-theme='light'] .loc__back { color: var(--brand-dark); }
</style>

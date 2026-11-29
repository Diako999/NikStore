<template>
  <div class="toasts" aria-live="polite">
    <TransitionGroup name="toast">
      <button
        v-for="t in toasts"
        :key="t.id"
        type="button"
        class="toast"
        :class="`toast--${t.type}`"
        :role="t.type === 'error' ? 'alert' : 'status'"
        @click="dismiss(t.id)"
      >
        <span class="toast__dot" aria-hidden="true" />
        <span class="toast__msg">{{ t.message }}</span>
        <span class="toast__x" aria-hidden="true">×</span>
      </button>
    </TransitionGroup>
  </div>
</template>

<script setup>
import { useToast } from '../../composables/useToast'

const { toasts, dismiss } = useToast()
</script>

<style scoped>
.toasts {
  position: fixed;
  top: 16px;
  inset-inline: 0;
  z-index: 300;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 0 16px;
  pointer-events: none;
}
.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: min(560px, 100%);
  padding: 12px 16px;
  border-radius: 14px;
  font-size: 13px;
  line-height: 1.7;
  text-align: start;
  color: var(--text-primary);
  background: var(--glass-strong);
  border: 1px solid var(--glass-border);
  backdrop-filter: blur(18px) saturate(160%);
  -webkit-backdrop-filter: blur(18px) saturate(160%);
  box-shadow: 0 12px 30px rgba(0, 0, 0, .28);
  cursor: pointer;
}
.toast__dot { width: 9px; height: 9px; border-radius: 50%; flex: none; }
.toast--success .toast__dot { background: #3D8B52; }
.toast--error { border-color: #d65757; }
.toast--error .toast__dot { background: #d65757; }
.toast__msg { flex: 1; }
.toast__x { font-size: 18px; line-height: 1; color: var(--text-secondary); }

.toast-enter-active, .toast-leave-active { transition: opacity .2s ease, transform .2s ease; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translateY(-10px); }
</style>

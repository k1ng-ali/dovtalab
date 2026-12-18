<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from './store'
import GoogleIcon from './GoogleIcon.vue'
import { useGoogleLogin } from './composables/useGoogleLogin.ts'

// Вход через Google.
// Веб — официальная кнопка Google Identity Services (свою кнопку для ID-токена Google не даёт сделать).
// Android — своя кнопка, по нажатию системное окно выбора аккаунта (Credential Manager).

// credentialOnly — не входить, а отдать ID-токен (привязка Google, повторный вход перед удалением аккаунта)
const props = defineProps<{ label?: string; credentialOnly?: boolean; busy?: boolean }>()

const emit = defineEmits<{
  success: []
  error: [message: string]
  credential: [idToken: string]
}>()

const { t, locale } = useI18n()
const authStore = useAuthStore()
const { isNative, renderWebButton, releaseWebButton, loginNative } = useGoogleLogin()

// ── State ──
const isSigningIn = ref(false)
const isWebReady = ref(false)
const webFailed = ref(false)
const hostEl = ref<HTMLElement | null>(null)
const gisEl = ref<HTMLElement | null>(null)

const isLoading = computed(() =>
  isSigningIn.value || props.busy || (!props.credentialOnly && authStore.status === 'loading'))

// ── Actions ──
async function signIn(idToken: string) {
  if (props.credentialOnly) {
    emit('credential', idToken)
    return
  }
  isSigningIn.value = true
  try {
    await authStore.loginWithGoogle(idToken)
    message.success(t('auth.signedIn'))
    emit('success')
  } catch (e: any) {
    const msg = e?.response?.data?.detail ?? (e instanceof Error ? e.message : t('auth.loginError'))
    message.error(msg)
    emit('error', msg)
  } finally {
    isSigningIn.value = false
  }
}

// Android: окно выбора аккаунта
async function handleNativeClick() {
  if (isLoading.value) return
  isSigningIn.value = true
  try {
    const idToken = await loginNative()
    if (!idToken) {
      message.info(t('auth.cancelled'))
      return
    }
    await signIn(idToken)
  } catch (e) {
    const msg = e instanceof Error ? e.message : t('auth.authError')
    message.error(msg)
    emit('error', msg)
  } finally {
    isSigningIn.value = false
  }
}

// Веб: кнопка GIS — по ширине контейнера и на языке интерфейса
const onCredential = (idToken: string) => { void signIn(idToken) }

// Ширина, с которой кнопка отрисована: GIS не тянется сам, при смене — перерисовываем
let renderedWidth = 0
let resizeObserver: ResizeObserver | null = null
let resizeTimer: ReturnType<typeof setTimeout> | null = null

async function renderWeb() {
  await nextTick()
  if (!gisEl.value || !hostEl.value) return
  const width = hostEl.value.clientWidth
  if (width === 0) return // ещё скрыт (анимация появления) — дождёмся ResizeObserver
  renderedWidth = width
  try {
    await renderWebButton(gisEl.value, onCredential, {
      width,
      locale: locale.value,
    })
    isWebReady.value = true
    webFailed.value = false
  } catch (e) {
    console.error('[GoogleLogin]', e)
    webFailed.value = true
  }
}

onMounted(() => {
  if (isNative) return
  void renderWeb()
  // Карточка входа появляется с анимацией и меняет ширину вместе с окном
  resizeObserver = new ResizeObserver(([entry]) => {
    const width = Math.round(entry?.contentRect.width ?? 0)
    if (!width || Math.abs(width - renderedWidth) < 8) return
    if (resizeTimer) clearTimeout(resizeTimer)
    resizeTimer = setTimeout(() => void renderWeb(), 150)
  })
  if (hostEl.value) resizeObserver.observe(hostEl.value)
})

watch(locale, () => {
  if (!isNative) void renderWeb()
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  if (resizeTimer) clearTimeout(resizeTimer)
  releaseWebButton(onCredential)
})
</script>

<template>
  <!-- Android: своя кнопка -->
  <button
      v-if="isNative"
      class="g-btn"
      type="button"
      :disabled="isLoading"
      @click="handleNativeClick"
  >
    <span v-if="isLoading" class="g-btn__spinner" />
    <GoogleIcon v-else class="g-btn__icon" />
    <span>{{ isLoading ? $t('auth.connecting') : (label ?? $t('auth.googleLogin')) }}</span>
  </button>

  <!-- Веб: кнопка Google Identity Services -->
  <div v-else ref="hostEl" class="g-web" :class="{ 'g-web--busy': isLoading }">
    <div ref="gisEl" class="g-web__gis" />
    <span v-if="!isWebReady && !webFailed" class="g-web__placeholder">
      <span class="g-btn__spinner" />
    </span>
    <span v-if="webFailed" class="g-web__placeholder g-web__placeholder--error">
      {{ $t('auth.googleUnavailable') }}
    </span>
    <span v-if="isLoading && isWebReady" class="g-web__overlay">
      <span class="g-btn__spinner" />
    </span>
  </div>
</template>

<style scoped lang="scss">
/* ── Android-кнопка ─────────────────────────── */
.g-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
  height: 52px;
  padding: 0 20px;
  border-radius: 30px;
  border: 1.5px solid rgba(35, 73, 112, 0.15);
  background: #fff;
  color: #1F1F1F;
  font-family: inherit;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 2px 10px rgba(35, 73, 112, 0.06);
  transition: all 0.2s ease;

  &:active:not(:disabled) { transform: scale(0.97); }

  &:disabled {
    opacity: 0.7;
    cursor: not-allowed;
  }

  &__icon {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
  }

  &__spinner {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    border: 2px solid rgba(35, 73, 112, 0.2);
    border-top-color: var(--c-navy-900, #234970);
    border-radius: 50%;
    animation: g-spin 0.7s linear infinite;
  }
}

/* ── Веб-кнопка GIS ─────────────────────────── */
.g-web {
  position: relative;
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;

  // iframe Google сам задаёт размеры; центрируем его в контейнере
  &__gis {
    display: flex;
    justify-content: center;
    width: 100%;
    color-scheme: light;
  }

  &--busy &__gis {
    pointer-events: none;
    opacity: 0.5;
  }

  &__placeholder,
  &__overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  &__placeholder--error {
    position: static;
    font-size: 13px;
    color: var(--c-muted-2, #9CA3AF);
    text-align: center;
  }
}

@keyframes g-spin {
  to { transform: rotate(360deg); }
}
</style>

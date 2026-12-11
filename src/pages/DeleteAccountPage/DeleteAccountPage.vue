<script setup lang="ts">
// Удаление аккаунта. Публичная страница (meta.public): её адрес указан в Google Play как ссылка
// на запрос удаления, поэтому она открывается и без входа — с описанием и кнопкой «Войти, чтобы удалить».
// Из профиля сюда ведёт пункт «Удалить аккаунт».
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { message } from 'ant-design-vue'
import { useAuthStore } from '@/features/auth/store.ts'
import { useUserStore } from '@/features/user/store.ts'
import { deleteAccount } from '@/features/user/api.ts'
import { CONTACT_EMAIL } from '@/features/privacy/content.ts'
import LangSwitch from '@/shared/components/LangSwitch.vue'
import logoSvg from '@/assets/logo.svg'
import TrashIcon from '@iconify-vue/solar/trash-bin-trash-linear'
import DangerIcon from '@iconify-vue/solar/danger-triangle-linear'
import ShieldIcon from '@iconify-vue/solar/shield-check-linear'
import LoginIcon from '@iconify-vue/solar/login-2-linear'
import CloseIcon from '@iconify-vue/solar/close-circle-linear'

const PAGE_PATH = '/delete-account'

const { t } = useI18n()
const router = useRouter()
const authStore = useAuthStore()
const userStore = useUserStore()

const DELETED = ['deleted1', 'deleted2', 'deleted3', 'deleted4', 'deleted5', 'deleted6']

// Гость — не аккаунт: ему, как и не вошедшему, предлагаем войти
const canDelete = computed(() => authStore.isAuthenticated && !authStore.isGuest)
const user = computed(() => userStore.user)
const userName = computed(() => {
  const u = user.value
  if (!u) return ''
  return [u.first_name, u.last_name].filter(Boolean).join(' ') || (u.username ? `@${u.username}` : '')
})

onMounted(() => {
  window.scrollTo(0, 0)
  if (canDelete.value && !user.value) void userStore.fetchProfile().catch(() => {})
})

watchEffect(() => { document.title = `${t('deleteAccount.pageTitle')} — Dovtalab` })
onBeforeUnmount(() => { document.title = 'Dovtalab' })

function goBack() {
  if (window.history.state?.back) router.back()
  else router.push('/')
}

// Вход: окно входа приложения показывается на закрытых страницах, после входа — возврат сюда
function goLogin() {
  if (authStore.isGuest) authStore.promptLogin(PAGE_PATH)
  else authStore.loginRedirect = PAGE_PATH
  router.push('/profile')
}

// ── Подтверждение и удаление ──
const confirmOpen = ref(false)
const understood = ref(false)
const deleting = ref(false)
const done = ref(false)

function openConfirm() {
  understood.value = false
  confirmOpen.value = true
}

async function confirmDelete() {
  if (!understood.value || deleting.value) return
  deleting.value = true
  try {
    await deleteAccount()
    confirmOpen.value = false
    done.value = true
    // Сервер уже сбросил refresh-куку; закрываем локальную сессию
    await userStore.logout()
  } catch {
    message.error(t('deleteAccount.error'))
  } finally {
    deleting.value = false
  }
}

function goHome() {
  // Полная перезагрузка: приложение стартует с чистого состояния (экран входа)
  window.location.replace('/')
}
</script>

<template>
  <div class="del">
    <div class="del__bg" aria-hidden="true">
      <span class="blob blob--teal" />
      <span class="blob blob--navy" />
    </div>

    <header class="topbar">
      <button class="topbar__back" type="button" :aria-label="$t('common.back')" @click="goBack">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>
      <div class="topbar__brand">
        <img :src="logoSvg" alt="" class="topbar__logo" />
        <span>Dovtalab</span>
      </div>
      <LangSwitch />
    </header>

    <main class="del__content">
      <!-- Готово -->
      <section v-if="done" class="card done">
        <span class="done__icon"><ShieldIcon /></span>
        <h1 class="done__title">{{ $t('deleteAccount.doneTitle') }}</h1>
        <p class="done__text">{{ $t('deleteAccount.doneText') }}</p>
        <button type="button" class="ui-btn ui-btn--primary ui-btn--block" @click="goHome">
          {{ $t('deleteAccount.toHome') }}
        </button>
      </section>

      <template v-else>
        <section class="hero">
          <div class="hero__icon"><TrashIcon /></div>
          <h1 class="hero__title">{{ $t('deleteAccount.pageTitle') }}</h1>
          <p class="hero__intro">{{ $t('deleteAccount.intro') }}</p>
        </section>

        <!-- Действие -->
        <section class="card action">
          <template v-if="canDelete">
            <p v-if="userName" class="action__who">
              {{ $t('deleteAccount.signedInAs') }} <b>{{ userName }}</b>
            </p>
            <button type="button" class="ui-btn ui-btn--danger ui-btn--block" @click="openConfirm">
              <TrashIcon /> {{ $t('deleteAccount.deleteBtn') }}
            </button>
          </template>
          <button v-else type="button" class="ui-btn ui-btn--primary ui-btn--block" @click="goLogin">
            <LoginIcon /> {{ $t('deleteAccount.loginBtn') }}
          </button>
        </section>

        <section class="card">
          <h2 class="card__title">{{ $t('deleteAccount.deletedTitle') }}</h2>
          <ul class="list list--danger">
            <li v-for="key in DELETED" :key="key">{{ $t(`deleteAccount.${key}`) }}</li>
          </ul>
        </section>

        <section class="card">
          <h2 class="card__title">{{ $t('deleteAccount.keptTitle') }}</h2>
          <ul class="list">
            <li>{{ $t('deleteAccount.kept1') }}</li>
          </ul>
        </section>

        <section class="card">
          <h2 class="card__title">{{ $t('deleteAccount.howTitle') }}</h2>
          <ol class="steps">
            <li>{{ $t('deleteAccount.howApp') }}</li>
            <li>{{ $t('deleteAccount.howWeb') }}</li>
            <li>{{ $t('deleteAccount.howMail', { email: CONTACT_EMAIL }) }}</li>
          </ol>
          <a class="mail" :href="`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent($t('deleteAccount.pageTitle'))}`">
            {{ CONTACT_EMAIL }}
          </a>
        </section>

        <footer class="footer">
          <router-link to="/privacy">{{ $t('deleteAccount.policy') }}</router-link>
          <span>© {{ new Date().getFullYear() }} Dovtalab</span>
        </footer>
      </template>
    </main>

    <!-- Подтверждение -->
    <Teleport to="body">
      <Transition name="ui-sheet">
        <div v-if="confirmOpen" class="ui-sheet-overlay" @click.self="confirmOpen = false">
          <div class="ui-sheet confirm" role="dialog" aria-modal="true">
            <div class="ui-sheet__handle" />
            <div class="ui-sheet__head">
              <h2 class="ui-sheet__title">{{ $t('deleteAccount.confirmTitle') }}</h2>
              <button type="button" class="ui-icon-btn ui-sheet__close" :aria-label="$t('common.cancel')" @click="confirmOpen = false">
                <CloseIcon />
              </button>
            </div>
            <div class="confirm__warn">
              <DangerIcon />
              <p>{{ $t('deleteAccount.confirmText') }}</p>
            </div>
            <label class="confirm__check">
              <input v-model="understood" type="checkbox" />
              <span>{{ $t('deleteAccount.confirmCheck') }}</span>
            </label>
            <div class="confirm__actions">
              <button type="button" class="ui-btn ui-btn--ghost ui-btn--block" @click="confirmOpen = false">
                {{ $t('common.cancel') }}
              </button>
              <button
                  type="button"
                  class="ui-btn ui-btn--danger ui-btn--block"
                  :disabled="!understood || deleting"
                  @click="confirmDelete"
              >
                <span v-if="deleting" class="spinner" />
                {{ $t('deleteAccount.confirmBtn') }}
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped lang="scss">
.del {
  position: relative;
  min-height: 100vh;
  background-color: var(--c-ground);
  background-image: var(--grad-ground);
  color: var(--c-ink);

  &__bg {
    position: fixed;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }

  &__content {
    position: relative;
    max-width: var(--content-max, 860px);
    margin: 0 auto;
    padding: 16px 16px calc(40px + var(--sab, 0px));
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
}

.blob {
  position: absolute;
  border-radius: 50%;
  filter: blur(60px);
  opacity: 0.3;

  &--teal { width: 320px; height: 320px; top: -80px; right: -100px; background: #4EBEC2; }
  &--navy { width: 280px; height: 280px; bottom: -60px; left: -120px; background: var(--c-navy-900); opacity: 0.18; }
}

/* ── Topbar ── */
.topbar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: calc(10px + var(--sat, 0px)) 16px 10px;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);

  &__back {
    width: 40px;
    height: 40px;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    border: 1px solid rgba(255, 255, 255, 0.9);
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.85);
    color: var(--c-navy-900);
    cursor: pointer;
    box-shadow: 0 2px 10px rgba(35, 73, 112, 0.08);

    svg { width: 20px; height: 20px; }
    &:active { transform: scale(0.94); }
  }

  &__brand {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 700;
    font-size: 17px;
    color: var(--c-navy-900);
  }

  &__logo { width: 26px; height: 26px; }
}

/* ── Hero ── */
.hero {
  position: relative;
  overflow: hidden;
  padding: 28px 22px 24px;
  border-radius: 24px;
  background: var(--grad-primary);
  color: #fff;
  box-shadow: 0 12px 32px rgba(35, 73, 112, 0.25);

  &__icon {
    width: 52px;
    height: 52px;
    display: grid;
    place-items: center;
    font-size: 26px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.2);
    border: 1px solid rgba(255, 255, 255, 0.3);
    margin-bottom: 14px;
  }

  &__title {
    margin: 0 0 8px;
    font-size: clamp(24px, 6vw, 32px);
    line-height: 1.2;
    font-weight: 800;
  }

  &__intro {
    margin: 8px 0 0;
    font-size: 15px;
    line-height: 1.65;
    color: rgba(255, 255, 255, 0.92);
  }
}

/* ── Cards ── */
.card {
  padding: 20px 18px;
  background: var(--glass-bg);
  backdrop-filter: var(--glass-blur);
  -webkit-backdrop-filter: var(--glass-blur);
  border: var(--glass-border);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-card);

  &__title {
    margin: 0 0 12px;
    font-size: 18px;
    font-weight: 700;
    color: var(--c-navy-900);
  }
}

.action {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__who {
    margin: 0;
    font-size: 15px;
    color: var(--c-ink-2);
    b { color: var(--c-navy-900); }
  }

  .ui-btn svg { width: 20px; height: 20px; }
}

.list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;

  li {
    position: relative;
    padding-left: 22px;
    font-size: 15px;
    line-height: 1.6;
    color: var(--c-ink-2);

    &::before {
      content: '';
      position: absolute;
      left: 4px;
      top: 8px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--grad-primary);
    }
  }

  &--danger li::before { background: var(--c-danger); }
}

.steps {
  margin: 0;
  padding-left: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 15px;
  line-height: 1.6;
  color: var(--c-ink-2);
}

.mail {
  display: inline-block;
  margin-top: 14px;
  font-weight: 600;
  color: var(--c-teal-600);
  word-break: break-all;
}

/* ── Done ── */
.done {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
  margin-top: 24px;

  &__icon {
    width: 64px;
    height: 64px;
    display: grid;
    place-items: center;
    font-size: 32px;
    border-radius: 20px;
    background: var(--c-teal-tint);
    color: var(--c-teal-600);
  }

  &__title { margin: 0; font-size: 22px; font-weight: 800; color: var(--c-navy-900); }
  &__text { margin: 0 0 8px; font-size: 15px; line-height: 1.6; color: var(--c-ink-2); }
}

/* ── Confirm sheet ── */
.confirm {
  display: flex;
  flex-direction: column;
  gap: 16px;

  &__warn {
    display: flex;
    gap: 12px;
    padding: 12px 14px;
    border-radius: 14px;
    background: var(--c-danger-tint);
    color: var(--c-danger);

    svg { width: 22px; height: 22px; flex-shrink: 0; }
    p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--c-ink); }
  }

  &__check {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 15px;
    color: var(--c-ink);
    cursor: pointer;

    input { width: 20px; height: 20px; accent-color: var(--c-danger); flex-shrink: 0; }
  }

  &__actions {
    display: flex;
    gap: 10px;
  }
}

.spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }

/* ── Footer ── */
.footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding-top: 8px;
  font-size: 13px;
  color: var(--c-muted-2);

  a { color: inherit; }
}

@media (min-width: 768px) {
  .del__content { padding-top: 24px; gap: 20px; }
  .topbar {
    padding-left: max(16px, calc((100% - var(--content-max, 860px)) / 2 + 16px));
    padding-right: max(16px, calc((100% - var(--content-max, 860px)) / 2 + 16px));
  }
  .hero { padding: 40px 36px 32px; }
  .card { padding: 26px 28px; }
}
</style>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { useI18n } from 'vue-i18n'
import CloseIcon from '@iconify-vue/solar/close-circle-linear'
import DangerIcon from '@iconify-vue/solar/danger-triangle-linear'
import TrashIcon from '@iconify-vue/solar/trash-bin-trash-linear'
import ShieldIcon from '@iconify-vue/solar/shield-check-linear'
import ArrowRight from '@iconify-vue/solar/alt-arrow-right-linear'
import GoogleLoginButton from '@/features/auth/GoogleLoginButton.vue'
import TelegramIcon from '@/features/auth/TelegramIcon.vue'
import { useTelegramEnv } from '@/features/auth/composables/useTelegramEnv.ts'
import { useAccountLinkStore, linkErrorMessage } from '../store.ts'
import { useProviderCredential } from '../composables/useProviderCredential.ts'
import type { AccountSummary, LinkProvider, ProviderCredential } from '../types.ts'

// Вход уже привязан к другому аккаунту: карточка того аккаунта и три варианта —
// отменить, удалить тот аккаунт (вход переходит сюда), удалить этот (с повторным входом).

const { t } = useI18n()
const store = useAccountLinkStore()
const { telegramCredential } = useProviderCredential()
const { isTelegramEnv } = useTelegramEnv()

// ── State ──
type Step = 'choose' | 'confirm_other' | 'confirm_current'
const step = ref<Step>('choose')
const conflict = computed(() => store.conflict)

watch(conflict, () => { step.value = 'choose' })

// ── Getters ──
const PROVIDER_NAMES: Record<LinkProvider, string> = { telegram: 'Telegram', google: 'Google' }
const providerName = computed(() => conflict.value ? PROVIDER_NAMES[conflict.value.provider] : '')
// Способы входа этого аккаунта, которые уйдут туда при удалении этого
const currentProvidersName = computed(() =>
  (conflict.value?.reauth_providers ?? []).map((p) => PROVIDER_NAMES[p]).join(', '))

const fullName = (a: AccountSummary) =>
  [a.first_name, a.last_name].filter(Boolean).join(' ') || (a.username ? `@${a.username}` : `#${a.id}`)
const initials = (a: AccountSummary) =>
  ((a.first_name?.[0] ?? '') + (a.last_name?.[0] ?? '')).toUpperCase() || '?'
const otherName = computed(() => conflict.value ? fullName(conflict.value.other) : '')

// Что переходит в остающийся аккаунт — показываем, только если есть
function keptItems(a: AccountSummary): string[] {
  const items: string[] = []
  if (a.classes_count) items.push(t('accountLink.keep.classes', { n: a.classes_count }))
  if (a.subscription) items.push(t('accountLink.keep.subscription', { plan: a.subscription.toUpperCase() }))
  if (a.quizzes_count) items.push(t('accountLink.keep.quizzes', { n: a.quizzes_count }))
  return items
}

// Повторный вход в этот аккаунт: Google внутри Telegram недоступен
const canReauthGoogle = computed(() =>
  conflict.value?.reauth_providers.includes('google') && !isTelegramEnv)
const canReauthTelegram = computed(() => conflict.value?.reauth_providers.includes('telegram'))

// ── Actions ──
function close() {
  if (store.isSubmitting) return
  store.closeConflict()
}

async function resolve(action: 'delete_other' | 'delete_current', reauth?: ProviderCredential) {
  // После ответа конфликт уже закрыт — имена берём заранее
  const name = otherName.value
  const provider = providerName.value
  try {
    const status = await store.resolve(action, reauth)
    message.success(status === 'switched'
      ? t('accountLink.switchedTo', { name })
      : t('accountLink.linkedDone', { provider }))
  } catch (e: any) {
    message.error(linkErrorMessage(e))
    // Выбор устарел — окно больше не актуально
    const detail = e?.response?.data?.detail
    if (detail === 'conflict_changed' || detail === 'conflict_token_invalid') {
      store.closeConflict()
      void store.fetchProviders()
    }
  }
}

async function reauthTelegram() {
  try {
    const credential = await telegramCredential()
    if (credential) await resolve('delete_current', credential)
  } catch (e) {
    message.error(linkErrorMessage(e))
  }
}

const reauthGoogle = (idToken: string) => resolve('delete_current', { provider: 'google', id_token: idToken })
</script>

<template>
  <Transition name="ui-sheet">
    <div v-if="conflict" class="ui-sheet-overlay" @click.self="close">
      <div class="ui-sheet lc" role="dialog" aria-modal="true">
        <div class="ui-sheet__handle" />

        <div class="ui-sheet__head">
          <span class="ui-sheet__title">{{ t('accountLink.conflict.title') }}</span>
          <button type="button" class="ui-icon-btn ui-sheet__close" :aria-label="t('common.close')" @click="close">
            <CloseIcon />
          </button>
        </div>

        <p class="lc__reason">
          {{ t('accountLink.conflict.reason', { provider: providerName, name: otherName }) }}
        </p>

        <!-- Карточка того аккаунта -->
        <div class="lc-acc ui-card">
          <img v-if="conflict.other.avatar_url" :src="conflict.other.avatar_url" class="lc-acc__avatar" alt="" />
          <span v-else class="lc-acc__avatar lc-acc__avatar--fallback">{{ initials(conflict.other) }}</span>
          <div class="lc-acc__info">
            <b class="lc-acc__name">{{ otherName }}</b>
            <span class="lc-acc__logins">
              {{ conflict.other.providers.map((p) => p.label ?? (p.provider === 'google' ? 'Google' : 'Telegram')).join(' · ') }}
            </span>
            <div class="lc-acc__chips">
              <span class="ui-chip">{{ t('accountLink.stats.attempts', { n: conflict.other.attempts_count }) }}</span>
              <span v-if="conflict.other.quizzes_count" class="ui-chip">
                {{ t('accountLink.stats.quizzes', { n: conflict.other.quizzes_count }) }}
              </span>
              <span v-if="conflict.other.classes_count" class="ui-chip">
                {{ t('accountLink.stats.classes', { n: conflict.other.classes_count }) }}
              </span>
              <span v-if="conflict.other.subscription" class="ui-chip ui-chip--teal">
                {{ conflict.other.subscription.toUpperCase() }}
              </span>
            </div>
          </div>
        </div>

        <Transition name="lc-fade" mode="out-in">
          <!-- 1. Выбор варианта -->
          <div v-if="step === 'choose'" key="choose" class="lc__options">
            <button type="button" class="lc-opt ui-card" @click="step = 'confirm_other'">
              <span class="ui-tile-icon lc-opt__icon"><TrashIcon /></span>
              <span class="lc-opt__text">
                <b>{{ t('accountLink.conflict.deleteOther', { provider: providerName }) }}</b>
                <span>{{ t('accountLink.conflict.deleteOtherDesc', { name: otherName }) }}</span>
              </span>
              <ArrowRight class="lc-opt__arrow" />
            </button>

            <button
                type="button"
                class="lc-opt ui-card"
                :disabled="!conflict.can_delete_current"
                @click="step = 'confirm_current'"
            >
              <span class="ui-tile-icon lc-opt__icon"><TrashIcon /></span>
              <span class="lc-opt__text">
                <b>{{ t('accountLink.conflict.deleteCurrent', { provider: currentProvidersName }) }}</b>
                <span v-if="conflict.can_delete_current">
                  {{ t('accountLink.conflict.deleteCurrentDesc', { name: otherName }) }}
                </span>
                <span v-else class="lc-opt__blocked">
                  {{ t('accountLink.conflict.deleteCurrentBlocked', { provider: currentProvidersName }) }}
                </span>
              </span>
              <ArrowRight class="lc-opt__arrow" />
            </button>

            <button type="button" class="ui-btn ui-btn--secondary ui-btn--block" @click="close">
              {{ t('accountLink.conflict.cancel') }}
            </button>
          </div>

          <!-- 2. Подтверждение: удалить тот аккаунт -->
          <div v-else-if="step === 'confirm_other'" key="other" class="lc__confirm">
            <div class="lc-warn">
              <DangerIcon class="lc-warn__icon" />
              <div class="lc-warn__text">
                <b>{{ t('accountLink.confirm.otherTitle', { name: otherName }) }}</b>
                <span>{{ t('accountLink.confirm.lost', { n: conflict.other.attempts_count }) }}</span>
                <span v-if="keptItems(conflict.other).length">
                  {{ t('accountLink.confirm.keptHere', { items: keptItems(conflict.other).join(', ') }) }}
                </span>
              </div>
            </div>
            <button
                type="button"
                class="ui-btn ui-btn--danger ui-btn--block"
                :disabled="store.isSubmitting"
                @click="resolve('delete_other')"
            >
              <span v-if="store.isSubmitting" class="lc__spinner" />
              {{ t('accountLink.confirm.deleteOtherBtn', { provider: providerName }) }}
            </button>
            <button type="button" class="ui-btn ui-btn--ghost ui-btn--block" :disabled="store.isSubmitting" @click="step = 'choose'">
              {{ t('common.back') }}
            </button>
          </div>

          <!-- 3. Подтверждение: удалить этот аккаунт (нужен повторный вход) -->
          <div v-else key="current" class="lc__confirm">
            <div class="lc-warn">
              <DangerIcon class="lc-warn__icon" />
              <div class="lc-warn__text">
                <b>{{ t('accountLink.confirm.currentTitle') }}</b>
                <span>{{ t('accountLink.confirm.lost', { n: conflict.current.attempts_count }) }}</span>
                <span v-if="keptItems(conflict.current).length">
                  {{ t('accountLink.confirm.keptThere', { name: otherName, items: keptItems(conflict.current).join(', ') }) }}
                </span>
              </div>
            </div>

            <p class="lc__reauth">
              <ShieldIcon class="lc__reauth-icon" />
              {{ t('accountLink.confirm.reauth', { provider: currentProvidersName }) }}
            </p>

            <GoogleLoginButton
                v-if="canReauthGoogle"
                credential-only
                :busy="store.isSubmitting"
                @credential="reauthGoogle"
            />
            <button
                v-if="canReauthTelegram"
                type="button"
                class="ui-btn ui-btn--primary ui-btn--block"
                :disabled="store.isSubmitting"
                @click="reauthTelegram"
            >
              <span v-if="store.isSubmitting" class="lc__spinner" />
              <TelegramIcon v-else class="lc__tg" />
              {{ t('accountLink.confirm.reauthTelegram') }}
            </button>
            <p v-if="!canReauthGoogle && !canReauthTelegram" class="lc__hint">
              {{ t('accountLink.googleInBrowser') }}
            </p>

            <button type="button" class="ui-btn ui-btn--ghost ui-btn--block" :disabled="store.isSubmitting" @click="step = 'choose'">
              {{ t('common.back') }}
            </button>
          </div>
        </Transition>
      </div>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
.lc {
  &__reason {
    margin: 0;
    font-size: var(--fs-small);
    line-height: 1.45;
    color: var(--c-ink-2);
  }

  &__options,
  &__confirm {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  &__reauth {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin: 2px 0 0;
    font-size: var(--fs-small);
    color: var(--c-ink-2);
  }

  &__reauth-icon { flex-shrink: 0; font-size: 18px; color: var(--c-teal-600); }

  &__hint {
    margin: 0;
    font-size: var(--fs-caption);
    color: var(--c-muted);
  }

  &__tg { width: 18px; height: 18px; }

  &__spinner {
    width: 16px;
    height: 16px;
    border: 2px solid currentColor;
    border-right-color: transparent;
    border-radius: 50%;
    animation: lc-spin 0.8s linear infinite;
  }
}

/* ── Карточка того аккаунта ── */
.lc-acc {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px;

  &__avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 54px;
    height: 54px;
    flex-shrink: 0;
    border-radius: 50%;
    object-fit: cover;

    &--fallback {
      background: var(--grad-primary);
      color: #FFFFFF;
      font-size: 19px;
      font-weight: 800;
    }
  }

  &__info { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  &__name { font-size: var(--fs-body); color: var(--c-navy-900); }

  &__logins {
    font-size: var(--fs-caption);
    color: var(--c-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
}

/* ── Варианты ── */
.lc-opt {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 14px;
  font-family: inherit;
  text-align: left;
  color: var(--c-ink);
  cursor: pointer;
  transition: transform 0.18s ease;

  &:active:not(:disabled) { transform: scale(0.985); }
  &:disabled { cursor: not-allowed; opacity: 0.6; }

  &__icon {
    width: 40px;
    height: 40px;
    font-size: 20px;
    background: var(--c-danger-tint);
    color: var(--c-danger);
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex: 1;
    min-width: 0;

    b { font-size: var(--fs-small); color: var(--c-navy-900); }
    span { font-size: var(--fs-caption); line-height: 1.4; color: var(--c-muted); }
  }

  &__blocked { color: var(--c-warning-text) !important; }
  &__arrow { flex-shrink: 0; color: var(--c-muted-2); }
}

/* ── Предупреждение ── */
.lc-warn {
  display: flex;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--r-md, 14px);
  background: var(--c-danger-tint);

  &__icon { flex-shrink: 0; font-size: 20px; color: var(--c-danger); }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: var(--fs-small);
    line-height: 1.4;
    color: var(--c-ink-2);

    b { color: var(--c-danger); }
  }
}

.lc-fade-enter-active,
.lc-fade-leave-active { transition: opacity 0.18s ease; }
.lc-fade-enter-from,
.lc-fade-leave-to { opacity: 0; }

@keyframes lc-spin { to { transform: rotate(360deg); } }
</style>

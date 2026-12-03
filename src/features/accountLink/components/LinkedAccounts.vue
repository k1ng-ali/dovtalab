<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { message } from 'ant-design-vue'
import { useI18n } from 'vue-i18n'
import CheckIcon from '@iconify-vue/solar/check-circle-bold'
import LinkIcon from '@iconify-vue/solar/link-linear'
import TelegramIcon from '@/features/auth/TelegramIcon.vue'
import GoogleIcon from '@/features/auth/GoogleIcon.vue'
import GoogleLoginButton from '@/features/auth/GoogleLoginButton.vue'
import { isGoogleAuthEnabled } from '@/features/auth/composables/useGoogleLogin.ts'
import { useTelegramEnv } from '@/features/auth/composables/useTelegramEnv.ts'
import { useAccountLinkStore, linkErrorMessage } from '../store.ts'
import { useProviderCredential } from '../composables/useProviderCredential.ts'
import type { LinkProvider, ProviderCredential } from '../types.ts'
import LinkConflictSheet from './LinkConflictSheet.vue'

// Профиль → «Способы входа»: Telegram и Google, кнопка «Привязать», если ещё нет.

const { t } = useI18n()
const store = useAccountLinkStore()
const { telegramCredential } = useProviderCredential()
const { isTelegramEnv } = useTelegramEnv()

onMounted(() => {
  store.fetchProviders().catch((e) => console.error('[AccountLink]', e))
})

// ── Getters ──
const linked = (p: LinkProvider) => store.providers.find((x) => x.provider === p) ?? null
const telegram = computed(() => linked('telegram'))
const google = computed(() => linked('google'))
// Google внутри Telegram заблокирован, а без Client ID выключен
const googleLinkable = computed(() => isGoogleAuthEnabled && !isTelegramEnv)

// ── Actions ──
async function link(credential: ProviderCredential) {
  const name = credential.provider === 'google' ? 'Google' : 'Telegram'
  try {
    const result = await store.link(credential)
    if (result === 'linked') message.success(t('accountLink.linkedDone', { provider: name }))
    if (result === 'already_linked') message.info(t('accountLink.alreadyLinked', { provider: name }))
  } catch (e) {
    message.error(linkErrorMessage(e))
  }
}

async function linkTelegram() {
  try {
    const credential = await telegramCredential()
    if (credential) await link(credential)
  } catch (e) {
    message.error(linkErrorMessage(e))
  }
}

const linkGoogle = (idToken: string) => link({ provider: 'google', id_token: idToken })
</script>

<template>
  <div class="ui-section-head">
    <h3 class="ui-section-head__title">{{ t('accountLink.title') }}</h3>
  </div>

  <div class="ui-card ui-card--list la">
    <!-- Telegram -->
    <div class="ui-row la__row">
      <span class="ui-tile-icon la__icon la__icon--tg"><TelegramIcon /></span>
      <span class="la__text">
        <b>Telegram</b>
        <span>{{ telegram ? (telegram.label ?? t('accountLink.linked')) : t('accountLink.notLinked') }}</span>
      </span>
      <CheckIcon v-if="telegram" class="la__check" />
      <button
          v-else
          type="button"
          class="ui-btn ui-btn--secondary ui-btn--sm"
          :disabled="store.isSubmitting || store.isLoading"
          @click="linkTelegram"
      >
        <LinkIcon />{{ t('accountLink.link') }}
      </button>
    </div>

    <!-- Google -->
    <div class="ui-row la__row la__row--wrap">
      <div class="la__line">
        <span class="ui-tile-icon la__icon la__icon--g"><GoogleIcon /></span>
        <span class="la__text">
          <b>Google</b>
          <span>
            {{ google
              ? (google.label ?? t('accountLink.linked'))
              : (googleLinkable ? t('accountLink.notLinked') : t('accountLink.googleInBrowser')) }}
          </span>
        </span>
        <CheckIcon v-if="google" class="la__check" />
      </div>
      <!-- Официальная кнопка Google: ID-токен без входа в аккаунт -->
      <GoogleLoginButton
          v-if="!google && googleLinkable && !store.isLoading"
          class="la__google"
          credential-only
          :label="t('accountLink.linkGoogle')"
          :busy="store.isSubmitting"
          @credential="linkGoogle"
      />
    </div>
  </div>

  <LinkConflictSheet />
</template>

<style scoped lang="scss">
.la {
  &__row--wrap {
    flex-direction: column;
    align-items: stretch;
  }

  &__line {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  &__icon {
    width: 40px;
    height: 40px;
    font-size: 20px;

    svg { width: 20px; height: 20px; }

    &--tg { background: rgba(42, 171, 238, 0.14); color: #2AABEE; }
    &--g { background: rgba(255, 255, 255, 0.9); box-shadow: inset 0 0 0 1px var(--c-line-2); }
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1;
    min-width: 0;

    b { font-size: var(--fs-small); color: var(--c-navy-900); }

    span {
      font-size: var(--fs-caption);
      color: var(--c-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  &__check { flex-shrink: 0; font-size: 22px; color: var(--c-success); }
  &__google { margin-top: 4px; }
}
</style>

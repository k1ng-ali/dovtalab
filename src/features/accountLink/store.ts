import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from './api.ts'
import type { LinkConflict, LinkedProvider, LinkResolveAction, ProviderCredential } from './types.ts'
import { useAuthStore } from '@/features/auth/store.ts'
import { useUserStore } from '@/features/user/store.ts'
import i18n from '@/shared/i18n'

const { t, te } = i18n.global

/** Текст ошибки привязки по detail бэкенда (auth_not_fresh, conflict_changed, …) */
export function linkErrorMessage(e: any): string {
    const detail = e?.response?.data?.detail
    if (typeof detail === 'string' && te(`accountLink.errors.${detail}`)) return t(`accountLink.errors.${detail}`)
    if (typeof detail === 'string') return detail
    return e instanceof Error ? e.message : t('common.unknownError')
}

export const useAccountLinkStore = defineStore('accountLink', () => {
    // ── State ──
    const providers = ref<LinkedProvider[]>([])
    const isLoading = ref(false)
    const isSubmitting = ref(false)
    // Вход уже привязан к другому аккаунту — открыт лист выбора
    const conflict = ref<LinkConflict | null>(null)

    // ── Actions ──
    async function fetchProviders() {
        isLoading.value = true
        try {
            const { data } = await api.getProviders()
            providers.value = data
        } finally {
            isLoading.value = false
        }
    }

    /** Привязать вход; 'conflict' — открыт лист выбора */
    async function link(credential: ProviderCredential): Promise<'linked' | 'already_linked' | 'conflict'> {
        isSubmitting.value = true
        try {
            const { data } = await api.linkProvider(credential)
            providers.value = data.providers
            return data.status === 'already_linked' ? 'already_linked' : 'linked'
        } catch (e: any) {
            const detail = e?.response?.data?.detail
            if (e?.response?.status === 409 && detail?.code === 'provider_taken') {
                conflict.value = detail as LinkConflict
                return 'conflict'
            }
            throw e
        } finally {
            isSubmitting.value = false
        }
    }

    /** Удалить тот аккаунт (delete_other) или этот (delete_current, нужен reauth) */
    async function resolve(action: LinkResolveAction, reauth?: ProviderCredential) {
        if (!conflict.value) return
        isSubmitting.value = true
        try {
            const { data } = await api.resolveLink({
                conflict_token: conflict.value.conflict_token,
                action,
                reauth,
            })
            providers.value = data.providers
            if (data.status === 'switched' && data.access_token) {
                // Этот аккаунт удалён — дальше работаем в остающемся
                useAuthStore().applyTokens({ access_token: data.access_token, token_type: 'bearer', expires_in: 0 })
            }
            conflict.value = null
            await useUserStore().fetchProfile(true)
            return data.status
        } finally {
            isSubmitting.value = false
        }
    }

    function closeConflict() {
        conflict.value = null
    }

    return { providers, isLoading, isSubmitting, conflict, fetchProviders, link, resolve, closeConflict }
})

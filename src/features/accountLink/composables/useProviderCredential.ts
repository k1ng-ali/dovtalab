// features/accountLink/composables/useProviderCredential.ts
// Подтверждение Telegram для привязки и повторного входа: тот же вход, что на экране входа,
// но без входа в аккаунт — результат уходит на /auth/link или /auth/link/resolve.
// Google подтверждается кнопкой GoogleLoginButton в режиме credential-only (свою кнопку GIS не даёт).
import { Capacitor } from '@capacitor/core'
import { TelegramAuth } from '@/shared/lib/TelegramAuth.ts'
import { useTelegramLogin } from '@/features/auth/composables/useTelegramLogin.ts'
import i18n from '@/shared/i18n'
import type { ProviderCredential } from '../types.ts'

const { t } = i18n.global

export function useProviderCredential() {
    const { openLoginPopup } = useTelegramLogin()

    /** Вход через Telegram; null — человек закрыл окно */
    const telegramCredential = async (): Promise<ProviderCredential | null> => {
        if (Capacitor.isNativePlatform()) {
            const res = await TelegramAuth.login()
            if (res.success && res.idToken) return { provider: 'telegram', id_token: res.idToken }
            if (!res.error) return null
            throw new Error(res.error)
        }

        try {
            const { code, nonce, code_verifier } = await openLoginPopup()
            return { provider: 'telegram', code, nonce, code_verifier }
        } catch (e) {
            // Закрытое окно — не ошибка, просто отмена
            if (e instanceof Error && e.message === t('auth.popupClosed')) return null
            throw e
        }
    }

    return { telegramCredential }
}

// features/auth/composables/useGoogleLogin.ts
// Вход через Google: веб — Google Identity Services (кнопка Google), Android — Credential Manager.
// Обе ветки возвращают ID-токен, который проверяет бэкенд (POST /auth/google).
import { Capacitor } from '@capacitor/core'
import { GoogleAuth } from '@/shared/lib/GoogleAuth.ts'
import i18n from '@/shared/i18n'

const { t } = i18n.global

/** Web Client ID из Google Cloud Console; пусто — вход через Google скрыт */
export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? ''
export const isGoogleAuthEnabled = GOOGLE_CLIENT_ID.trim() !== ''

const GIS_SRC = 'https://accounts.google.com/gsi/client'

// ── Минимальные типы Google Identity Services ──
interface GisCredentialResponse { credential: string }
interface GisButtonOptions {
    type?: 'standard' | 'icon'
    theme?: 'outline' | 'filled_blue' | 'filled_black'
    size?: 'large' | 'medium' | 'small'
    shape?: 'rectangular' | 'pill' | 'circle' | 'square'
    text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin'
    logo_alignment?: 'left' | 'center'
    width?: number
    locale?: string
}
interface GisId {
    initialize(config: {
        client_id: string
        callback: (response: GisCredentialResponse) => void
        auto_select?: boolean
        cancel_on_tap_outside?: boolean
        context?: 'signin' | 'signup' | 'use'
        ux_mode?: 'popup' | 'redirect'
    }): void
    renderButton(parent: HTMLElement, options: GisButtonOptions): void
    disableAutoSelect(): void
}
declare global {
    interface Window { google?: { accounts: { id: GisId } } }
}

// ── Загрузка скрипта и инициализация (один раз на приложение) ──
let gisPromise: Promise<GisId> | null = null
// Кнопка на экране — получатель токена; initialize допускается только один раз
let credentialHandler: ((idToken: string) => void) | null = null

function loadGis(): Promise<GisId> {
    if (gisPromise) return gisPromise
    gisPromise = new Promise<GisId>((resolve, reject) => {
        const ready = () => {
            const id = window.google?.accounts?.id
            if (!id) return reject(new Error(t('auth.googleUnavailable')))
            id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: ({ credential }) => credentialHandler?.(credential),
                auto_select: false,
                cancel_on_tap_outside: true,
                context: 'signin',
                ux_mode: 'popup',
            })
            resolve(id)
        }
        if (window.google?.accounts?.id) return ready()

        const script = document.createElement('script')
        script.src = GIS_SRC
        script.async = true
        script.defer = true
        script.onload = ready
        script.onerror = () => reject(new Error(t('auth.googleUnavailable')))
        document.head.appendChild(script)
    }).catch((e) => {
        gisPromise = null // разрешаем повторную попытку (сеть, блокировщик)
        throw e
    })
    return gisPromise
}

export function useGoogleLogin() {
    const isNative = Capacitor.isNativePlatform()

    /**
     * Веб: рисует официальную кнопку Google в контейнере.
     * onCredential вызывается с ID-токеном после выбора аккаунта.
     */
    const renderWebButton = async (
        el: HTMLElement,
        onCredential: (idToken: string) => void,
        options: { width: number; locale: string },
    ) => {
        const gis = await loadGis()
        credentialHandler = onCredential
        el.innerHTML = ''
        gis.renderButton(el, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            shape: 'pill',
            text: 'continue_with',
            logo_alignment: 'center',
            width: Math.max(200, Math.min(400, Math.round(options.width))), // лимиты GIS
            locale: options.locale,
        })
    }

    /** Кнопка ушла с экрана — токен больше некому отдавать */
    const releaseWebButton = (onCredential: (idToken: string) => void) => {
        if (credentialHandler === onCredential) credentialHandler = null
    }

    /**
     * Android: системное окно выбора Google-аккаунта (Credential Manager).
     * Возвращает ID-токен или null, если пользователь закрыл окно.
     */
    const loginNative = async (): Promise<string | null> => {
        const res = await GoogleAuth.login({ serverClientId: GOOGLE_CLIENT_ID })
        if (res.success && res.idToken) return res.idToken
        if (res.cancelled) return null
        throw new Error(res.error || t('auth.authError'))
    }

    return { isNative, renderWebButton, releaseWebButton, loginNative }
}

/** После выхода: не входить в тот же аккаунт Google автоматически */
export async function resetGoogleSession() {
    try {
        if (Capacitor.isNativePlatform()) await GoogleAuth.logout()
        else window.google?.accounts?.id?.disableAutoSelect()
    } catch {
        // Плагина нет (старая сборка) или GIS не загружен — сбрасывать нечего
    }
}

// Привязка способов входа — зеркало app/schemas/auth.py (секция «Привязка провайдеров»)

export type LinkProvider = 'telegram' | 'google'

/** Подтверждение провайдера — те же данные, что при входе */
export interface ProviderCredential {
    provider: LinkProvider
    id_token?: string        // Google; Telegram на Android
    code?: string            // Telegram в вебе (OAuth + PKCE)
    nonce?: string
    code_verifier?: string
    redirect_uri?: string
}

export interface LinkedProvider {
    provider: LinkProvider
    label: string | null     // @username в Telegram, email в Google
    linked_at: string | null
}

/** Короткая карточка аккаунта для выбора, какой удалить */
export interface AccountSummary {
    id: number
    first_name: string | null
    last_name: string | null
    username: string | null
    avatar_url: string | null
    created_at: string | null
    providers: LinkedProvider[]
    attempts_count: number
    quizzes_count: number
    classes_count: number
    subscription: string | null
    subscription_expires_at: string | null
}

/** Тело 409: вход уже привязан к другому аккаунту */
export interface LinkConflict {
    code: 'provider_taken'
    provider: LinkProvider
    conflict_token: string
    current: AccountSummary
    other: AccountSummary
    can_delete_current: boolean
    reauth_providers: LinkProvider[]
}

export type LinkResolveAction = 'delete_other' | 'delete_current'

export interface LinkResult {
    status: 'linked' | 'already_linked' | 'switched'
    providers: LinkedProvider[]
    access_token: string | null
    refresh_token: string | null
}

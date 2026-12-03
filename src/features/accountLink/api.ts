import { http } from '@/shared/api/http.ts'
import type { LinkedProvider, LinkResolveAction, LinkResult, ProviderCredential } from './types.ts'

// Способы входа текущего аккаунта
export const getProviders = () =>
    http.get<LinkedProvider[]>('/auth/providers')

// Привязать Telegram / Google; 409 provider_taken — вход у другого аккаунта (LinkConflict в detail)
export const linkProvider = (credential: ProviderCredential) =>
    http.post<LinkResult>('/auth/link', credential)

// Решить конфликт: удалить тот аккаунт или этот (reauth — свежий вход в этот)
export const resolveLink = (data: {
    conflict_token: string
    action: LinkResolveAction
    reauth?: ProviderCredential
}) => http.post<LinkResult>('/auth/link/resolve', data)

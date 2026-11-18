import { registerPlugin } from '@capacitor/core';

export interface GoogleAuthResult {
    /** true — вход успешен, false — ошибка или отмена */
    success: boolean;
    /** ID-токен Google (JWT), только при success = true */
    idToken?: string;
    /** true — пользователь закрыл окно выбора аккаунта */
    cancelled?: boolean;
    /** Описание ошибки, только при success = false */
    error?: string;
}

export interface GoogleAuthPlugin {
    /** serverClientId — Web Client ID: он станет aud ID-токена, его проверяет бэкенд */
    login(options: { serverClientId: string }): Promise<GoogleAuthResult>;
    /** Сбросить выбранный аккаунт (после выхода снова покажется выбор) */
    logout(): Promise<void>;
}

// Нативный плагин Android: android/app/src/main/java/com/dovtalab/app/GoogleAuthPlugin.kt
export const GoogleAuth = registerPlugin<GoogleAuthPlugin>('GoogleAuth');

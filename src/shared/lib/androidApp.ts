import { Capacitor } from '@capacitor/core'

export const ANDROID_PACKAGE = 'com.dovtalab.app'
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`

// Диплинк, который открывает приложение на нужном пути (обрабатывается в App.vue)
const OPEN_HOST = 'open'
export const OPEN_LINK_PREFIX = `${ANDROID_PACKAGE}://${OPEN_HOST}`

/** Обычный браузер на Android — не нативное приложение и не Telegram Mini App */
export function isAndroidWeb(): boolean {
  if (Capacitor.isNativePlatform()) return false
  if ((window as any).Telegram?.WebApp?.initData) return false
  return /Android/i.test(navigator.userAgent)
}

/**
 * Установлено ли приложение. Работает в Chrome на Android через
 * getInstalledRelatedApps (related_applications в manifest.webmanifest +
 * asset_statements в приложении). Где API нет — возвращает null (неизвестно).
 */
export async function isAndroidAppInstalled(): Promise<boolean | null> {
  const nav = navigator as any
  if (typeof nav.getInstalledRelatedApps !== 'function') return null
  try {
    const apps: Array<{ id?: string }> = await nav.getInstalledRelatedApps()
    return apps.some(a => a.id === ANDROID_PACKAGE)
  } catch {
    return null
  }
}

/**
 * Intent-ссылка: Chrome откроет приложение на том же пути, а если его нет —
 * уйдёт на страницу в Google Play (browser_fallback_url).
 */
export function androidAppIntentUrl(path: string): string {
  const query = `path=${encodeURIComponent(path)}`
  return `intent://${OPEN_HOST}?${query}#Intent;scheme=${ANDROID_PACKAGE};package=${ANDROID_PACKAGE};`
    + `S.browser_fallback_url=${encodeURIComponent(PLAY_STORE_URL)};end`
}

const SITE_ORIGIN = 'https://dovtalab.app'

/**
 * Путь в приложении из входящей ссылки, иначе null:
 * - com.dovtalab.app://open?path=/quiz — кнопка «Открыть в приложении» на сайте;
 * - https://dovtalab.app/quiz/КОД — App Link (ссылка на сайт, открытая в приложении).
 */
export function pathFromOpenLink(url: string): string | null {
  if (url.startsWith(SITE_ORIGIN + '/') || url === SITE_ORIGIN) {
    try {
      const u = new URL(url)
      // /quiz/КОД.html — SEO-копия SPA для превью; в приложении это /quiz/КОД
      const pathname = u.pathname.replace(/\.html$/, '') || '/'
      // ?guest=1 — вход гостем для браузера; в приложении свой вход
      u.searchParams.delete('guest')
      return pathname + u.search + u.hash
    } catch {
      return '/'
    }
  }
  if (!url.startsWith(OPEN_LINK_PREFIX)) return null
  try {
    const path = new URL(url).searchParams.get('path') || '/'
    return path.startsWith('/') && !path.startsWith('//') ? path : '/'
  } catch {
    return '/'
  }
}

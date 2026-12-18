import { ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import {
  AppUpdate,
  AppUpdateAvailability,
  type AppUpdateInfo,
} from '@capawesome/capacitor-app-update'

// Сколько не напоминать про ту же версию после «Позже»
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000
const SNOOZE_KEY = 'app_update_snooze'

const info = ref<AppUpdateInfo | null>(null)
const open = ref(false)
const updating = ref(false)

function readSnooze(): { code?: string; until?: number } {
  try {
    return JSON.parse(localStorage.getItem(SNOOZE_KEY) || '{}')
  } catch {
    return {}
  }
}

/**
 * Проверка обновления в Google Play (Play In-App Updates).
 * Работает только в установленном из Play приложении на Android;
 * в браузере, Telegram и debug-сборках — молча ничего не делает.
 */
export function useAppUpdate() {
  async function check() {
    if (Capacitor.getPlatform() !== 'android') return
    try {
      const result = await AppUpdate.getAppUpdateInfo()
      // Обновление уже скачивается/ставится через Play — возвращаем пользователя в него
      if (result.updateAvailability === AppUpdateAvailability.UPDATE_IN_PROGRESS) {
        await AppUpdate.performImmediateUpdate()
        return
      }
      if (result.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE) return

      // Высокий приоритет (задаётся при выкладке в Play) — показываем, даже если откладывали
      const urgent = (result.updatePriority ?? 0) >= 4
      const snooze = readSnooze()
      if (!urgent && snooze.code === result.availableVersionCode && (snooze.until ?? 0) > Date.now()) return

      info.value = result
      open.value = true
    } catch (e) {
      console.warn('[AppUpdate] check failed:', e)
    }
  }

  async function update() {
    if (!info.value) return
    updating.value = true
    try {
      if (info.value.immediateUpdateAllowed) {
        // Полноэкранный экран Play: скачает, установит и перезапустит приложение
        await AppUpdate.performImmediateUpdate()
      } else {
        await AppUpdate.openAppStore()
      }
      open.value = false
    } catch {
      await AppUpdate.openAppStore().catch(() => {})
    } finally {
      updating.value = false
    }
  }

  function later() {
    if (info.value?.availableVersionCode) {
      try {
        localStorage.setItem(SNOOZE_KEY, JSON.stringify({
          code: info.value.availableVersionCode,
          until: Date.now() + SNOOZE_MS,
        }))
      } catch { /* ignore */ }
    }
    open.value = false
  }

  return { info, open, updating, check, update, later }
}

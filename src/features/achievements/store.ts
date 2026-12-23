// src/features/achievements/store.ts — новые ачивки, которые ученик ещё не видел
import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from './api.ts'
import { usePassport } from '@/features/passport/usePassport.ts'
import type { LevelBadge } from './types.ts'

export const useAchievementsStore = defineStore('achievements', () => {
  const { fetch: fetchPassport } = usePassport()

  // ── State ─────────────────────────────────────────────────────────────
  const fresh = ref<LevelBadge[]>([])
  // Уведомления показанных ачивок: станут прочитанными, когда окно закроют
  let shownIds: number[] = []
  // Уже закрытые в этом сеансе — не показываем снова, даже если отметка не дошла до сервера
  const closedIds = new Set<number>()
  let isChecking = false

  // ── Actions ───────────────────────────────────────────────────────────
  /** Есть ли новые ачивки: выдаются при завершении теста и ночью. Не загрузилось — покажем в другой раз. */
  async function checkNew() {
    if (isChecking) return
    isChecking = true
    try {
      const { data } = await api.getUnreadNotifications()
      const items = data.items.filter(n => n.type === 'level_badge' && !closedIds.has(n.id))
      if (!items.length) return

      // Название квиза и текущий уровень есть только в паспорте
      const passport = await fetchPassport(true)
      if (!passport) return
      const quizIds = new Set(items.map(n => n.payload?.quiz_id))
      shownIds = items.map(n => n.id)
      fresh.value = passport.level_badges.filter(b => quizIds.has(b.quiz_id))
      // Квиз удалён вместе с ачивкой — показывать нечего
      if (!fresh.value.length) await close()
    } catch {
      // Окно о новой ачивке не критично
    } finally {
      isChecking = false
    }
  }

  async function close() {
    const ids = shownIds
    shownIds = []
    fresh.value = []
    ids.forEach(id => closedIds.add(id))
    await Promise.allSettled(ids.map(id => api.markNotificationRead(id)))
  }

  /** Выход из аккаунта: чужие ачивки не показываем и не отмечаем. */
  function reset() {
    shownIds = []
    fresh.value = []
  }

  return { fresh, checkNew, close, reset }
})

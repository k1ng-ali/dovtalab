// Общие бейджи: что получено и сколько осталось.
// Пороги — как в StatsService.get_user_passport бэкенда; сам факт получения берём из ответа.
import type { BadgeType, UserPassport } from '@/features/passport/types.ts'

export interface CommonBadge {
  type: BadgeType
  earned: boolean
  /** null — прогресс не показываем (место в рейтинге, подписка) */
  progress: { value: number; goal: number } | null
}

// Старший бейдж заменяет младший в ответе сервера: младший тоже считаем полученным
const REPLACED_BY: Partial<Record<BadgeType, BadgeType>> = {
  beginner: 'speedster',
  top100: 'top10',
}

export function commonBadges(p: UserPassport): CommonBadge[] {
  const received = new Set(p.badges.map(b => b.type))
  const goals: [BadgeType, CommonBadge['progress']][] = [
    ['beginner', { value: p.total_quizzes_completed, goal: 10 }],
    ['speedster', { value: p.total_quizzes_completed, goal: 50 }],
    ['expert', { value: p.total_questions_answered, goal: 500 }],
    ['marathon', { value: p.streak_days, goal: 30 }],
    ['excellent', null],
    ['top100', null],
    ['top10', null],
    ['pro', null],
  ]
  return goals.map(([type, progress]) => {
    const senior = REPLACED_BY[type]
    return { type, progress, earned: received.has(type) || (!!senior && received.has(senior)) }
  })
}

// Ачивки за подтверждённый уровень знаний — зеркало app/schemas/level_badge.py и notification.py

export interface LevelBadge {
  quiz_id: number
  quiz_title: string | null
  level: number              // 2-5
  level_name: string         // по-русски; в интерфейсе — levelNameKey(level)
  achieved_at: string
}

export interface NextLevelBadge {
  level: number
  level_name: string
  answers: number            // учтённых ответов сейчас
  required_answers: number
  // answers — ответить на большее число вопросов; level — ответов хватает, нужно больше верных
  need: 'answers' | 'level'
}

export interface AppNotification {
  id: number
  type: string
  title: string
  message: string | null
  payload: Record<string, unknown> | null
  is_read: boolean
  channel: string
  created_at: string
}

export interface NotificationList {
  items: AppNotification[]
  unread_count: number
}

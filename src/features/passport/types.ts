import type { LevelBadge } from '@/features/achievements/types.ts'

export type BadgeType =
    | 'excellent'
    | 'expert'
    | 'marathon'
    | 'speedster'
    | 'beginner'
    | 'top10'
    | 'top100'
    | 'pro'

/** Карточка 4:5; при экспорте ×2 — 1080×1350 */
export const CARD_WIDTH = 540
export const CARD_HEIGHT = 675

export interface Badge {
    type: BadgeType
}

export interface UserPassport {
    user_id: number
    display_id: string

    first_name: string
    last_name: string | null
    username: string | null
    avatar_url: string | null

    is_pro: boolean
    is_creator: boolean

    total_points: number
    streak_days: number
    accuracy_percent: number
    total_quizzes_completed: number
    total_questions_answered: number

    rank: number
    total_ranked_users: number
    percentile: number | null

    badges: Badge[]
    /** Подтверждённые уровни знаний: сначала высшие, затем новые */
    level_badges: LevelBadge[]
    joined_at: string | null
}

// Уровни знаний: цвета, ключи названий и правила — как в app/ml/skill_levels.py бэкенда

/** Уровни, за которые дают ачивку: «Начинающий» (1) — без неё */
export const BADGE_LEVELS = [2, 3, 4, 5]

/** Какую часть вопросов квиза пройти и максимум ответов, который понадобится */
export const LEVEL_RULES: Record<number, { share: string; maxAnswers: number }> = {
  2: { share: '¼', maxAnswers: 50 },
  3: { share: '½', maxAnswers: 100 },
  4: { share: '¾', maxAnswers: 200 },
  5: { share: '1', maxAnswers: 300 },
}

/** Обычные hex: этими же цветами рисуется паспорт, а html2canvas не понимает color-mix */
const LEVEL_COLORS: Record<number, string> = {
  2: '#0F7A80',
  3: '#1D5FBF',
  4: '#6D3FC0',
  5: '#C98A0C',
}

export const levelColor = (level: number) => LEVEL_COLORS[level] ?? '#6B7A8C'

/** Ключ i18n: бэкенд отдаёт level_name только по-русски */
export const levelNameKey = (level: number) => `achievements.levels.${level - 1}`

export const formatBadgeDate = (iso: string) => new Date(iso).toLocaleDateString('ru-RU')

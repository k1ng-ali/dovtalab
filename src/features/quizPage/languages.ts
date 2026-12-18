// Язык квиза (на нём написаны вопросы). Названия — на самом языке, без перевода.

export type QuizLanguage = 'tg' | 'ru' | 'en'

const QUIZ_LANGUAGES: Record<QuizLanguage, { label: string; short: string }> = {
    tg: { label: 'Тоҷикӣ', short: 'TJ' },
    ru: { label: 'Русский', short: 'RU' },
    en: { label: 'English', short: 'EN' },
}

export function quizLanguage(lang?: string | null) {
    return lang && lang in QUIZ_LANGUAGES ? QUIZ_LANGUAGES[lang as QuizLanguage] : null
}

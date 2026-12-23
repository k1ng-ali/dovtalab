// Зеркало app/schemas/exam_prep.py (/exam-prep/*)
// exam_cluster_id — кластер ММТ; не путать с cluster_id в карте знаний (тема вопросов)

/** Язык, на котором сдают экзамен; не путать с языком приложения */
export type ExamLanguage = 'tg' | 'ru'

export interface ExamQuiz {
  quiz_id: number
  hash_code: string | null
  title: string | null
  language: string | null         // язык вопросов
  exam_language: ExamLanguage     // для какого языка подготовки привязан
}

/** Название на двух языках — выбирается по языку интерфейса (useExamName) */
export interface ExamNamed {
  name_tg: string
  name_ru: string
}

export interface ExamSubject extends ExamNamed {
  id: number
  code: string
  question_count: number | null   // вопросов на экзамене; null — ещё не указано
  quizzes: ExamQuiz[]             // первым — основной; в каталоге — для всех языков, в профиле — для выбранного
}

export interface ExamCluster extends ExamNamed {
  id: number
  code: string
  subjects: ExamSubject[]
}

export interface ExamDirection extends ExamNamed {
  id: number
  code: string
  exam_cluster_id: number
  is_active: boolean
}

export interface ExamCatalog {
  clusters: ExamCluster[]
  directions: ExamDirection[]     // всех кластеров
  min_directions: number
  max_directions: number
}

export interface ExamProfileIn {
  language: ExamLanguage
  exam_cluster_id: number
  direction_ids: number[]
}

export interface ExamProfile {
  language: ExamLanguage
  cluster: ExamCluster
  directions: ExamDirection[]     // в порядке выбора
  needs_update: boolean           // справочник изменился — выбор нужно обновить
}

export interface ExamSubjectScore {
  subject_id: number
  answers: number                 // учтено ответов на новые вопросы
  accuracy: number | null         // доля верных 0–1; null — ответов меньше min_answers
}

export interface ExamDirectionScore {
  direction_id: number
  score: number | null            // null — нет оценки ни по одному предмету
  max_score: number               // максимум по учтённым предметам
  full_score: number              // максимум по всем предметам; меньше 500 — есть отдельное испытание
  missing_subject_ids: number[]   // предметы, которые пока не учтены
}

/** Примерный балл сейчас */
export interface ExamScore {
  min_answers: number
  subjects: ExamSubjectScore[]
  directions: ExamDirectionScore[]
}

export interface ExamPlanTask {
  kind: 'review' | 'learn'        // повторить ошибки | вопросы по предмету
  subject_id: number | null       // у review — null
  quiz_hash: string | null        // какой квиз открыть
  done: number
  target: number
}

/** План на сегодня; пусто — квизов в кластере ещё нет */
export interface ExamPlan {
  tasks: ExamPlanTask[]
}

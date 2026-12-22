// Зеркало app/schemas/exam_prep.py (/exam-prep/*)
// exam_cluster_id — кластер ММТ; не путать с cluster_id в карте знаний (тема вопросов)

export interface ExamQuiz {
  quiz_id: number
  hash_code: string | null
  title: string | null
  language: string | null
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
  quizzes: ExamQuiz[]             // первым — основной; пусто — «скоро»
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
  exam_cluster_id: number
  direction_ids: number[]
}

export interface ExamProfile {
  cluster: ExamCluster
  directions: ExamDirection[]     // в порядке выбора
  needs_update: boolean           // справочник изменился — выбор нужно обновить
}

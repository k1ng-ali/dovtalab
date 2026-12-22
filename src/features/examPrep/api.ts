import { http } from '@/shared/api/http.ts'
import type { ExamCatalog, ExamPlan, ExamProfile, ExamProfileIn, ExamScore } from './types.ts'

export const getExamCatalog = () => http.get<ExamCatalog>('/exam-prep/catalog')

/** null — подготовка ещё не настроена */
export const getExamProfile = () => http.get<ExamProfile | null>('/exam-prep/profile')

/** null — подготовка ещё не настроена */
export const getExamScore = () => http.get<ExamScore | null>('/exam-prep/score')

/** null — подготовка ещё не настроена */
export const getExamPlan = () => http.get<ExamPlan | null>('/exam-prep/plan')

export const saveExamProfile = (body: ExamProfileIn) => http.put<ExamProfile>('/exam-prep/profile', body)

import { http } from '@/shared/api/http.ts'
import type { ExamCatalog, ExamProfile, ExamProfileIn } from './types.ts'

export const getExamCatalog = () => http.get<ExamCatalog>('/exam-prep/catalog')

/** null — подготовка ещё не настроена */
export const getExamProfile = () => http.get<ExamProfile | null>('/exam-prep/profile')

export const saveExamProfile = (body: ExamProfileIn) => http.put<ExamProfile>('/exam-prep/profile', body)

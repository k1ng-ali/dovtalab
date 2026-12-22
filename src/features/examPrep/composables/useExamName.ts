import { useI18n } from 'vue-i18n'
import type { ExamNamed } from '../types.ts'

/** Название из справочника на языке интерфейса; английских названий нет — показываем русские. */
export function useExamName() {
  const { locale } = useI18n()
  return (item: ExamNamed) => (locale.value === 'tg' ? item.name_tg : item.name_ru)
}

// План на день: следующее задание, прогресс и запуск задания в экране теста.
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useQuizFlow } from '@/features/quizPage/useQuizFlow.ts'
import { useHeaderStore } from '@/shared/stores/useHeaderStore.ts'
import type { ExamPlan, ExamPlanTask } from '../types.ts'

export const isTaskDone = (task: ExamPlanTask) => task.done >= task.target

export function useExamPlan(plan: () => ExamPlan | null | undefined) {
  const { t } = useI18n()
  const router = useRouter()
  const headerStore = useHeaderStore()
  const flow = useQuizFlow()

  const isStarting = ref(false)

  const tasks = computed(() => plan()?.tasks ?? [])
  const nextTask = computed(() => tasks.value.find(task => !isTaskDone(task)) ?? null)
  const done = computed(() => tasks.value.reduce((sum, task) => sum + task.done, 0))
  const total = computed(() => tasks.value.reduce((sum, task) => sum + task.target, 0))

  /** Открыть вопросы задания; после последнего — возврат к плану. */
  async function startTask(task: ExamPlanTask) {
    if (isStarting.value || isTaskDone(task) || !task.quiz_hash) return
    isStarting.value = true
    try {
      const mode = task.kind === 'review' ? 'review' : 'practice'
      const isOpened = await flow.openSession(task.quiz_hash, mode, task.target - task.done, '/prep')
      if (isOpened) await router.push('/quiz')
      else headerStore.showNotification(t('examPrep.taskError'), 'error', 3000)
    } finally {
      isStarting.value = false
    }
  }

  return { tasks, nextTask, done, total, isStarting, startTask }
}

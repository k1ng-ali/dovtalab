// Настройка подготовки: язык экзамена → кластер → 2–3 направления → проверка.
import { computed, ref } from 'vue'
import { getLocale } from '@/shared/i18n'
import { useExamPrepStore } from '../store.ts'
import type { ExamCluster, ExamDirection, ExamLanguage } from '../types.ts'

export type SetupStep = 'language' | 'cluster' | 'directions' | 'confirm'
const STEPS: SetupStep[] = ['language', 'cluster', 'directions', 'confirm']

export function useExamSetup() {
  const store = useExamPrepStore()

  // ── State ──
  const step = ref<SetupStep>('language')
  const language = ref<ExamLanguage>('tg')
  const clusterId = ref<number | null>(null)
  const selectedIds = ref<number[]>([])                    // в порядке выбора
  // Направление чужого кластера, по которому спрашиваем о смене
  const foreignDirection = ref<ExamDirection | null>(null)

  // ── Getters ──
  const clusters = computed(() => store.catalog?.clusters ?? [])
  const directions = computed(() => store.catalog?.directions ?? [])
  const minDirections = computed(() => store.catalog?.min_directions ?? 2)
  const maxDirections = computed(() => store.catalog?.max_directions ?? 3)

  const stepIndex = computed(() => STEPS.indexOf(step.value))
  // В каталоге квизы для всех языков — оставляем для выбранного
  const cluster = computed<ExamCluster | null>(() => {
    const found = clusters.value.find(c => c.id === clusterId.value)
    if (!found) return null
    return {
      ...found,
      subjects: found.subjects.map(s => ({
        ...s, quizzes: s.quizzes.filter(q => q.exam_language === language.value),
      })),
    }
  })
  const selected = computed(() =>
    selectedIds.value
      .map(id => directions.value.find(d => d.id === id))
      .filter((d): d is ExamDirection => !!d))
  const isFull = computed(() => selectedIds.value.length >= maxDirections.value)

  const foreignCluster = computed(() =>
    clusters.value.find(c => c.id === foreignDirection.value?.exam_cluster_id) ?? null)

  const canContinue = computed(() => {
    if (step.value === 'language') return true
    if (step.value === 'cluster') return !!cluster.value
    return !!cluster.value
      && selected.value.length >= minDirections.value
      && selected.value.length <= maxDirections.value
  })

  // ── Actions ──
  /** Начать с сохранённого выбора; того, чего больше нет в каталоге, не берём. */
  function init() {
    step.value = 'language'
    foreignDirection.value = null
    const saved = store.profile
    language.value = saved?.language ?? (getLocale() === 'ru' ? 'ru' : 'tg')
    clusterId.value = clusters.value.some(c => c.id === saved?.cluster.id) ? saved!.cluster.id : null
    const savedIds = saved?.directions.map(d => d.id) ?? []
    selectedIds.value = savedIds.filter(id =>
      directions.value.some(d => d.id === id && d.exam_cluster_id === clusterId.value))
  }

  function selectLanguage(value: ExamLanguage) {
    language.value = value
  }

  function selectCluster(id: number) {
    if (clusterId.value === id) return
    clusterId.value = id
    selectedIds.value = []   // направления принадлежат одному кластеру
  }

  function toggleDirection(direction: ExamDirection) {
    if (selectedIds.value.includes(direction.id)) {
      selectedIds.value = selectedIds.value.filter(id => id !== direction.id)
      return
    }
    if (direction.exam_cluster_id !== clusterId.value) {
      foreignDirection.value = direction
      return
    }
    if (!isFull.value) selectedIds.value = [...selectedIds.value, direction.id]
  }

  /** Согласие на смену кластера: прежние направления к новому не подходят. */
  function confirmClusterSwitch() {
    const direction = foreignDirection.value
    if (!direction) return
    clusterId.value = direction.exam_cluster_id
    selectedIds.value = [direction.id]
    foreignDirection.value = null
  }

  function cancelClusterSwitch() {
    foreignDirection.value = null
  }

  function next() {
    if (canContinue.value) step.value = STEPS[stepIndex.value + 1] ?? step.value
  }

  /** false — шагов назад больше нет */
  function back(): boolean {
    if (stepIndex.value === 0) return false
    step.value = STEPS[stepIndex.value - 1]!
    return true
  }

  async function save() {
    await store.saveProfile({
      language: language.value,
      exam_cluster_id: clusterId.value!,
      direction_ids: selected.value.map(d => d.id),
    })
  }

  return {
    step, stepIndex, stepsCount: STEPS.length, language, clusterId, selectedIds, foreignDirection,
    clusters, directions, minDirections, maxDirections, cluster, selected, isFull, foreignCluster, canContinue,
    init, selectLanguage, selectCluster, toggleDirection, confirmClusterSwitch, cancelClusterSwitch, next, back, save,
  }
}

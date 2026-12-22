// src/features/examPrep/store.ts — подготовка к ММТ: каталог, выбор пользователя, примерный балл, план на день
import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from './api.ts'
import type { ExamCatalog, ExamPlan, ExamProfile, ExamProfileIn, ExamScore } from './types.ts'

export const useExamPrepStore = defineStore('examPrep', () => {
  // ── State ─────────────────────────────────────────────────────────────
  const catalog = ref<ExamCatalog | null>(null)
  const profile = ref<ExamProfile | null>(null)
  const score = ref<ExamScore | null>(null)
  const plan = ref<ExamPlan | null>(null)
  // Ответ получен: отличает «ещё не настроено» от «не загрузилось»
  const isProfileLoaded = ref(false)
  const isLoading = ref(false)
  const isSubmitting = ref(false)

  // ── Actions ───────────────────────────────────────────────────────────
  async function fetchProfile() {
    isLoading.value = true
    try {
      const { data } = await api.getExamProfile()
      profile.value = data
      isProfileLoaded.value = true
    } catch {
      isProfileLoaded.value = false
    } finally {
      isLoading.value = false
    }
  }

  /** Каталог; ошибку показывает экран настройки. */
  async function fetchCatalog() {
    const { data } = await api.getExamCatalog()
    catalog.value = data
  }

  /** Примерный балл. Не загрузился — экран работает без него. */
  async function fetchScore() {
    if (!profile.value) {
      score.value = null
      return
    }
    try {
      const { data } = await api.getExamScore()
      score.value = data
    } catch {
      score.value = null
    }
  }

  /** План на сегодня. Не загрузился — экран работает без него. */
  async function fetchPlan() {
    if (!profile.value) {
      plan.value = null
      return
    }
    try {
      const { data } = await api.getExamPlan()
      plan.value = data
    } catch {
      plan.value = null
    }
  }

  async function saveProfile(body: ExamProfileIn) {
    isSubmitting.value = true
    try {
      const { data } = await api.saveExamProfile(body)
      profile.value = data
      isProfileLoaded.value = true
      // Посчитаны для прежнего выбора
      score.value = null
      plan.value = null
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    catalog, profile, score, plan, isProfileLoaded, isLoading, isSubmitting,
    fetchProfile, fetchCatalog, fetchScore, fetchPlan, saveProfile,
  }
})

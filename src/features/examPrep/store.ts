// src/features/examPrep/store.ts — подготовка к ММТ: каталог и выбор пользователя
import { defineStore } from 'pinia'
import { ref } from 'vue'
import * as api from './api.ts'
import type { ExamCatalog, ExamProfile, ExamProfileIn } from './types.ts'

export const useExamPrepStore = defineStore('examPrep', () => {
  // ── State ─────────────────────────────────────────────────────────────
  const catalog = ref<ExamCatalog | null>(null)
  const profile = ref<ExamProfile | null>(null)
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

  async function saveProfile(body: ExamProfileIn) {
    isSubmitting.value = true
    try {
      const { data } = await api.saveExamProfile(body)
      profile.value = data
      isProfileLoaded.value = true
    } finally {
      isSubmitting.value = false
    }
  }

  return { catalog, profile, isProfileLoaded, isLoading, isSubmitting, fetchProfile, fetchCatalog, saveProfile }
})

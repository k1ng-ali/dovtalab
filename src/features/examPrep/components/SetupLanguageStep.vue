<script setup lang="ts">
// Шаг 1: язык, на котором сдают экзамен. Названия языков — на самом языке.
import { useI18n } from 'vue-i18n'
import CheckIcon from '@iconify-vue/solar/check-circle-linear'
import { quizLanguage } from '@/features/quizPage/languages.ts'
import type { ExamLanguage } from '../types.ts'

defineProps<{ selected: ExamLanguage }>()
const emit = defineEmits<{ (e: 'select', language: ExamLanguage): void }>()

const { t } = useI18n()
const LANGUAGES: ExamLanguage[] = ['tg', 'ru']
</script>

<template>
  <div class="languages" role="radiogroup" :aria-label="t('examPrep.languageTitle')">
    <button
        v-for="l in LANGUAGES"
        :key="l"
        type="button"
        role="radio"
        :aria-checked="l === selected"
        class="language ui-card ui-option"
        :class="{ selected: l === selected }"
        :lang="l"
        @click="emit('select', l)"
    >
      <b>{{ quizLanguage(l)!.label }}</b>
      <CheckIcon v-if="l === selected" class="language__check" />
    </button>
  </div>
</template>

<style scoped lang="scss">
.languages { display: flex; flex-direction: column; gap: 10px; }

.language {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  min-height: 60px;
  padding: 16px;
  font-family: inherit;
  text-align: left;
  color: var(--c-ink);

  b { font-size: 16px; color: var(--c-navy-900); }
  &__check { font-size: 22px; color: var(--c-teal-600); }
}
</style>

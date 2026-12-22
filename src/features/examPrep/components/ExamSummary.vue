<script setup lang="ts">
// Кластер, направления и предметы: проверка в настройке и основной экран подготовки.
import { useI18n } from 'vue-i18n'
import ArrowRight from '@iconify-vue/solar/alt-arrow-right-linear'
import { subjectInitials, subjectTint } from '@/shared/lib/subjectTint.ts'
import { useExamName } from '../composables/useExamName.ts'
import type { ExamCluster, ExamDirection, ExamSubject } from '../types.ts'

defineProps<{
  cluster: ExamCluster
  directions: ExamDirection[]
  interactive?: boolean      // предметы открывают тест, есть кнопка «Изменить»
}>()
const emit = defineEmits<{
  (e: 'edit'): void
  (e: 'open-subject', subject: ExamSubject): void
}>()

const { t } = useI18n()
const examName = useExamName()

function subjectHint(s: ExamSubject) {
  if (!s.quizzes.length) return t('examPrep.noQuiz')
  return s.question_count ? t('examPrep.questions', { n: s.question_count }) : (s.quizzes[0]!.title ?? '')
}
</script>

<template>
  <div class="summary">
    <section class="ui-card ui-card--pad choice">
      <div class="choice__head">
        <span class="choice__label">{{ t('examPrep.cluster') }}</span>
        <button v-if="interactive" type="button" class="ui-section-head__link" @click="emit('edit')">
          {{ t('examPrep.change') }}
        </button>
      </div>
      <b class="choice__cluster">{{ examName(cluster) }}</b>
      <span class="choice__label">{{ t('examPrep.directions') }}</span>
      <ol class="choice__list">
        <li v-for="d in directions" :key="d.id">{{ examName(d) }}</li>
      </ol>
    </section>

    <div class="ui-section-head">
      <h2 class="ui-section-head__title">{{ t('examPrep.subjects') }}</h2>
    </div>
    <section class="ui-card ui-card--list">
      <component
          :is="interactive ? 'button' : 'div'"
          v-for="s in cluster.subjects"
          :key="s.id"
          :type="interactive ? 'button' : undefined"
          :disabled="interactive ? !s.quizzes.length : undefined"
          class="ui-row subject"
          :class="{ 'subject--link': interactive && s.quizzes.length }"
          @click="interactive && s.quizzes.length && emit('open-subject', s)"
      >
        <span
            class="ui-tile-icon subject__icon"
            :style="{ background: subjectTint(s.id).bg, color: subjectTint(s.id).color }"
            aria-hidden="true"
        >{{ subjectInitials(examName(s)) }}</span>
        <span class="subject__body">
          <b>{{ examName(s) }}</b>
          <span>{{ subjectHint(s) }}</span>
        </span>
        <span v-if="!s.quizzes.length" class="ui-chip">{{ t('examPrep.soon') }}</span>
        <ArrowRight v-else-if="interactive" class="subject__arrow" />
      </component>
    </section>
  </div>
</template>

<style scoped lang="scss">
.summary { display: flex; flex-direction: column; gap: 14px; }

.choice {
  display: flex;
  flex-direction: column;
  gap: 6px;

  &__head { display: flex; justify-content: space-between; gap: 12px; }
  &__label { font-size: 13px; font-weight: 600; color: var(--c-muted); }
  &__cluster { margin-bottom: 6px; font-size: 18px; color: var(--c-navy-900); }

  &__list {
    margin: 0;
    padding-left: 20px;
    font-size: 15px;
    line-height: 1.5;
    color: var(--c-ink);
  }
}

.subject {
  width: 100%;
  border: none;
  border-bottom: 1px solid var(--c-line);
  background: none;
  font-family: inherit;
  text-align: left;

  &--link { cursor: pointer; }

  &__icon { width: 40px; height: 40px; font-size: 15px; }

  &__body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1;
    min-width: 0;

    b { font-size: 15px; color: var(--c-navy-900); }
    span { font-size: 13px; color: var(--c-muted); }
  }

  &__arrow { font-size: 20px; color: var(--c-muted); }
}
</style>

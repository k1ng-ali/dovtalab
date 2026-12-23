<script setup lang="ts">
// Язык экзамена, кластер, направления и предметы: проверка в настройке и основной экран подготовки.
// Со score у направлений — примерный балл, у предметов — доля верных ответов.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ArrowRight from '@iconify-vue/solar/alt-arrow-right-linear'
import { subjectInitials, subjectTint } from '@/shared/lib/subjectTint.ts'
import { quizLanguage } from '@/features/quizPage/languages.ts'
import { useExamName } from '../composables/useExamName.ts'
import type { ExamCluster, ExamDirection, ExamLanguage, ExamScore, ExamSubject } from '../types.ts'

const props = defineProps<{
  language: ExamLanguage
  cluster: ExamCluster
  directions: ExamDirection[]
  interactive?: boolean      // предметы открывают тест, есть кнопка «Изменить»
  score?: ExamScore | null
}>()
const emit = defineEmits<{
  (e: 'edit'): void
  (e: 'open-subject', subject: ExamSubject): void
}>()

const { t } = useI18n()
const examName = useExamName()

const scoreOf = (d: ExamDirection) => props.score?.directions.find(x => x.direction_id === d.id) ?? null

// ── Что сказать под баллами ──
const hasScore = computed(() => !!props.score?.directions.some(d => d.score !== null))
const missingNames = computed(() => {
  const ids = new Set(props.score?.directions.flatMap(d => d.missing_subject_ids))
  return props.cluster.subjects.filter(s => ids.has(s.id)).map(examName).join(', ')
})

function subjectHint(s: ExamSubject) {
  if (!s.quizzes.length) return t('examPrep.noQuiz')
  const result = props.score?.subjects.find(x => x.subject_id === s.id)
  if (props.score && result) {
    return result.accuracy === null
      ? t('examPrep.answersLeft', { n: props.score.min_answers - result.answers })
      : t('examPrep.accuracy', { n: Math.round(result.accuracy * 100) })
  }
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
      <span class="choice__label">{{ t('examPrep.language') }}</span>
      <b class="choice__language">{{ quizLanguage(language)!.label }}</b>
      <span class="choice__label">{{ t('examPrep.directions') }}</span>
      <ol class="choice__list">
        <li v-for="d in directions" :key="d.id">
          {{ examName(d) }}
          <template v-if="scoreOf(d)?.score != null">
            <span class="score">
              <b>≈ {{ scoreOf(d)!.score }}</b> {{ t('examPrep.scoreOf', { max: scoreOf(d)!.max_score }) }}
            </span>
            <span class="ui-progress score__bar">
              <span class="ui-progress__fill" :style="{ width: `${scoreOf(d)!.score! / scoreOf(d)!.max_score * 100}%` }" />
            </span>
            <span v-if="scoreOf(d)!.full_score < 500" class="score__note">{{ t('examPrep.scoreSeparate') }}</span>
          </template>
        </li>
      </ol>

      <!-- ── Пояснение к баллам ── -->
      <p v-if="hasScore" class="score__note">
        {{ t('examPrep.scoreHint') }}
        <template v-if="missingNames">{{ t('examPrep.scoreMissing', { names: missingNames }) }}</template>
      </p>
      <p v-else-if="score && cluster.subjects.length" class="score__note">
        {{ t('examPrep.scoreEmpty', { n: score.min_answers }) }}
      </p>
    </section>

    <div class="ui-section-head">
      <h2 class="ui-section-head__title">{{ t('examPrep.subjects') }}</h2>
      <span v-if="!cluster.subjects.length" class="ui-chip">{{ t('examPrep.soon') }}</span>
    </div>
    <section v-if="cluster.subjects.length" class="ui-card ui-card--list">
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

  &__language { margin-bottom: 6px; font-size: 15px; font-weight: 600; color: var(--c-ink); }

  &__list {
    margin: 0;
    padding-left: 20px;
    font-size: 15px;
    line-height: 1.5;
    color: var(--c-ink);
  }
}

.choice__list li + li { margin-top: 10px; }

.score {
  display: block;
  font-size: 14px;
  color: var(--c-muted);

  b { font-size: 20px; font-weight: 800; color: var(--c-teal-600); }

  &__bar { display: block; margin: 4px 0; }
  &__bar .ui-progress__fill { display: block; }
  &__note { display: block; margin: 6px 0 0; font-size: 13px; line-height: 1.4; color: var(--c-muted); }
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

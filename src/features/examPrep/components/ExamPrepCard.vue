<script setup lang="ts">
// Подготовка к ММТ на главной: приглашение настроить или мой выбор (тап открывает /prep) и план на день.
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import CapIcon from '@iconify-vue/solar/square-academic-cap-linear'
import ArrowRight from '@iconify-vue/solar/alt-arrow-right-linear'
import { useExamName } from '../composables/useExamName.ts'
import { useExamPlan } from '../composables/useExamPlan.ts'
import type { ExamPlan, ExamProfile, ExamScore } from '../types.ts'

const props = defineProps<{ profile: ExamProfile | null; score?: ExamScore | null; plan?: ExamPlan | null }>()

const { t } = useI18n()
const router = useRouter()
const examName = useExamName()
const { tasks, nextTask, done, total, isStarting, startTask } = useExamPlan(() => props.plan)

// Балл первого направления: его выбрали главным
const main = computed(() => {
  const id = props.profile?.directions[0]?.id
  return props.score?.directions.find(d => d.direction_id === id && d.score !== null) ?? null
})

// Рядом с баллом — только его направление, иначе неясно, к какому он относится
const directions = computed(() => {
  const all = props.profile?.directions ?? []
  return (main.value ? all.slice(0, 1) : all).map(examName).join(', ')
})
</script>

<template>
  <!-- 1. Ещё не настроено -->
  <section v-if="!profile" class="prep-card prep-card--new ui-card">
    <div class="prep-card__top">
      <span class="ui-tile-icon"><CapIcon /></span>
      <span class="prep-card__body">
        <b>{{ t('examPrep.cardTitle') }}</b>
        <span>{{ t('examPrep.cardText') }}</span>
      </span>
    </div>
    <button type="button" class="ui-btn ui-btn--primary ui-btn--block" @click="router.push('/prep')">
      {{ t('examPrep.start') }}
    </button>
  </section>

  <!-- 2. Выбор сделан -->
  <section v-else class="prep-card prep-card--ready ui-card">
    <button type="button" class="prep-card__top prep-card__link" @click="router.push('/prep')">
      <span class="ui-tile-icon"><CapIcon /></span>
      <span class="prep-card__body">
        <b>{{ t('examPrep.title') }}</b>
        <span v-if="profile.needs_update" class="prep-card__warn">{{ t('examPrep.cardUpdate') }}</span>
        <template v-else>
          <span v-if="main" class="prep-card__score">
            <b>≈ {{ main.score }}</b> {{ t('examPrep.scoreOf', { max: main.max_score }) }}
          </span>
          <span v-else>{{ examName(profile.cluster) }}</span>
          <span class="prep-card__directions">{{ directions }}</span>
        </template>
      </span>
      <ArrowRight class="prep-card__arrow" />
    </button>

    <!-- ── План на день ── -->
    <div v-if="tasks.length" class="prep-card__plan">
      <div class="prep-card__progress">
        <span>{{ nextTask ? t('examPrep.plan') : t('examPrep.planDone') }}</span>
        <span>{{ t('examPrep.planCount', { n: done, m: total }) }}</span>
        <div class="ui-progress"><div class="ui-progress__fill" :style="{ width: `${done / total * 100}%` }" /></div>
      </div>
      <button
          v-if="nextTask"
          type="button"
          class="ui-btn ui-btn--secondary ui-btn--sm"
          :disabled="isStarting"
          @click="startTask(nextTask)"
      >
        {{ done ? t('common.continue') : t('examPrep.planStart') }}
      </button>
    </div>
  </section>
</template>

<style scoped lang="scss">
.prep-card {
  width: 100%;
  box-sizing: border-box;
  padding: 16px;
  font-family: inherit;
  text-align: left;
  color: var(--c-ink);

  &--new { display: flex; flex-direction: column; gap: 14px; }

  &--ready { display: flex; flex-direction: column; gap: 14px; }

  &__link {
    width: 100%;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    text-align: left;
    color: inherit;
    cursor: pointer;
  }

  &__plan { display: flex; align-items: center; gap: 14px; }

  &__progress {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 6px 12px;
    flex: 1;
    min-width: 0;
    font-size: 13px;
    font-weight: 600;
    color: var(--c-muted);

    .ui-progress { width: 100%; }
  }

  &__top { display: flex; align-items: center; gap: 14px; }

  &__body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1;
    min-width: 0;

    b { font-size: 16px; color: var(--c-navy-900); }
    span { font-size: 13px; line-height: 1.4; color: var(--c-muted); }
  }

  &__body &__score b { font-size: 18px; font-weight: 800; color: var(--c-teal-600); }
  &__directions { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  &__body &__warn { color: var(--c-warning-text); }
  &__arrow { font-size: 20px; color: var(--c-muted); }

  @media (min-width: 1024px) {
    &--new { flex-direction: row; align-items: center; justify-content: space-between; }
    &--new .ui-btn { width: auto; }
  }
}
</style>

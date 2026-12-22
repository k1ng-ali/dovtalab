<script setup lang="ts">
// План на сегодня: повторение ошибок и предметы дня, «Продолжить» открывает первое незаконченное.
import { useI18n } from 'vue-i18n'
import CheckIcon from '@iconify-vue/solar/check-circle-bold'
import ReviewIcon from '@iconify-vue/solar/restart-linear'
import ArrowRight from '@iconify-vue/solar/alt-arrow-right-linear'
import { subjectInitials, subjectTint } from '@/shared/lib/subjectTint.ts'
import { useExamName } from '../composables/useExamName.ts'
import { isTaskDone, useExamPlan } from '../composables/useExamPlan.ts'
import type { ExamPlan, ExamPlanTask, ExamSubject } from '../types.ts'

const props = defineProps<{ plan: ExamPlan; subjects: ExamSubject[] }>()

const { t } = useI18n()
const examName = useExamName()
const { tasks, nextTask, done, total, isStarting, startTask } = useExamPlan(() => props.plan)

function taskName(task: ExamPlanTask) {
  const subject = props.subjects.find(s => s.id === task.subject_id)
  return subject ? examName(subject) : t('examPrep.planReview')
}
</script>

<template>
  <section class="ui-card plan">
    <div class="plan__head">
      <h2 class="plan__title">{{ nextTask ? t('examPrep.plan') : t('examPrep.planDone') }}</h2>
      <span class="plan__count">{{ t('examPrep.planCount', { n: done, m: total }) }}</span>
    </div>
    <div class="ui-progress">
      <div class="ui-progress__fill" :style="{ width: `${done / total * 100}%` }" />
    </div>

    <div class="plan__tasks">
      <button
          v-for="task in tasks"
          :key="`${task.kind}-${task.subject_id}`"
          type="button"
          class="ui-row task"
          :disabled="isTaskDone(task) || isStarting"
          @click="startTask(task)"
      >
        <span v-if="task.kind === 'review'" class="ui-tile-icon task__icon" aria-hidden="true"><ReviewIcon /></span>
        <span
            v-else
            class="ui-tile-icon task__icon"
            :style="{ background: subjectTint(task.subject_id!).bg, color: subjectTint(task.subject_id!).color }"
            aria-hidden="true"
        >{{ subjectInitials(taskName(task)) }}</span>
        <span class="task__body">
          <b>{{ taskName(task) }}</b>
          <span>{{ t('examPrep.planCount', { n: task.done, m: task.target }) }}</span>
        </span>
        <CheckIcon v-if="isTaskDone(task)" class="task__done" role="img" :aria-label="t('examPrep.taskDone')" />
        <ArrowRight v-else class="task__arrow" />
      </button>
    </div>

    <button
        v-if="nextTask"
        type="button"
        class="ui-btn ui-btn--primary ui-btn--block"
        :disabled="isStarting"
        @click="startTask(nextTask)"
    >
      {{ done ? t('common.continue') : t('examPrep.planStart') }}
    </button>
    <p v-else class="plan__note">{{ t('examPrep.planDoneHint') }}</p>
  </section>
</template>

<style scoped lang="scss">
.plan {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;

  &__head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
  &__title { margin: 0; font-size: 18px; font-weight: 800; color: var(--c-navy-900); }
  &__count { flex-shrink: 0; font-size: 13px; font-weight: 600; color: var(--c-muted); }
  &__tasks { margin: 0 -16px; }
  &__note { margin: 0; font-size: 13px; line-height: 1.4; color: var(--c-muted); }
}

.task {
  width: 100%;
  border: none;
  border-bottom: 1px solid var(--c-line);
  background: none;
  font-family: inherit;
  text-align: left;
  cursor: pointer;

  &:last-child { border-bottom: none; }
  &:disabled { cursor: default; }

  &__icon { width: 40px; height: 40px; font-size: 15px; }
  &__icon svg { font-size: 20px; }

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
  &__done { font-size: 22px; color: var(--c-correct); }
}
</style>

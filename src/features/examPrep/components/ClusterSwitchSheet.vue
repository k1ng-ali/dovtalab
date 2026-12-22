<script setup lang="ts">
// Выбрано направление чужого кластера: сменить кластер или оставить текущий.
import { useI18n } from 'vue-i18n'
import DangerIcon from '@iconify-vue/solar/danger-triangle-linear'
import { useExamName } from '../composables/useExamName.ts'
import type { ExamCluster, ExamDirection } from '../types.ts'

defineProps<{
  direction: ExamDirection | null
  from: ExamCluster | null
  to: ExamCluster | null
  lost: ExamDirection[]        // уже выбранные — при смене будут убраны
}>()
const emit = defineEmits<{ (e: 'confirm'): void; (e: 'cancel'): void }>()

const { t } = useI18n()
const examName = useExamName()
</script>

<template>
  <Transition name="ui-sheet">
    <div v-if="direction && from && to" class="ui-sheet-overlay" @click.self="emit('cancel')">
      <div class="ui-sheet" role="dialog" aria-modal="true" aria-labelledby="cluster-switch-title">
        <div class="ui-sheet__handle" />
        <div class="ui-sheet__head">
          <span id="cluster-switch-title" class="ui-sheet__title">{{ t('examPrep.switchTitle') }}</span>
        </div>
        <p class="switch__text">
          {{ t('examPrep.switchText', { direction: examName(direction), to: examName(to), from: examName(from) }) }}
        </p>
        <p v-if="lost.length" class="switch__lost">
          <DangerIcon class="switch__icon" />
          <span>{{ t('examPrep.switchLost', { names: lost.map(examName).join(', ') }) }}</span>
        </p>
        <button type="button" class="ui-btn ui-btn--primary ui-btn--block" @click="emit('confirm')">
          {{ t('examPrep.switchConfirm') }}
        </button>
        <button type="button" class="ui-btn ui-btn--secondary ui-btn--block" @click="emit('cancel')">
          {{ t('examPrep.switchCancel') }}
        </button>
      </div>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
.switch {
  &__text { margin: 0; font-size: 15px; line-height: 1.5; color: var(--c-ink-2); }

  &__lost {
    display: flex;
    gap: 10px;
    margin: 0;
    padding: 12px 14px;
    border-radius: var(--r-sm);
    background: var(--c-warning-tint);
    font-size: var(--fs-small);
    line-height: 1.4;
    color: var(--c-warning-text);
  }

  &__icon { font-size: 20px; }
}
</style>

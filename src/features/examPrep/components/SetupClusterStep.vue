<script setup lang="ts">
// Шаг 1: кластер и его предметы.
import { useI18n } from 'vue-i18n'
import CheckIcon from '@iconify-vue/solar/check-circle-linear'
import { useExamName } from '../composables/useExamName.ts'
import type { ExamCluster } from '../types.ts'

defineProps<{ clusters: ExamCluster[]; selectedId: number | null }>()
const emit = defineEmits<{ (e: 'select', id: number): void }>()

const { t } = useI18n()
const examName = useExamName()
</script>

<template>
  <div class="clusters" role="radiogroup" :aria-label="t('examPrep.clusterTitle')">
    <button
        v-for="c in clusters"
        :key="c.id"
        type="button"
        role="radio"
        :aria-checked="c.id === selectedId"
        class="cluster ui-card ui-option"
        :class="{ selected: c.id === selectedId }"
        @click="emit('select', c.id)"
    >
      <span class="cluster__head">
        <b>{{ examName(c) }}</b>
        <CheckIcon v-if="c.id === selectedId" class="cluster__check" />
      </span>
      <span v-if="c.subjects.length" class="cluster__subjects">
        <span v-for="s in c.subjects" :key="s.id" class="ui-chip">{{ examName(s) }}</span>
      </span>
    </button>
  </div>
</template>

<style scoped lang="scss">
.clusters { display: flex; flex-direction: column; gap: 10px; }

.cluster {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  padding: 16px;
  font-family: inherit;
  text-align: left;
  color: var(--c-ink);

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-height: 24px;

    b { font-size: 16px; color: var(--c-navy-900); }
  }

  &__check { font-size: 22px; color: var(--c-teal-600); }
  &__subjects { display: flex; flex-wrap: wrap; gap: 6px; }
}
</style>

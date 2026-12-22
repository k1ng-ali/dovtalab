<script setup lang="ts">
// Подготовка к ММТ на главной: приглашение настроить или мой выбор — тап открывает /prep.
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import CapIcon from '@iconify-vue/solar/square-academic-cap-linear'
import ArrowRight from '@iconify-vue/solar/alt-arrow-right-linear'
import { useExamName } from '../composables/useExamName.ts'
import type { ExamProfile } from '../types.ts'

const props = defineProps<{ profile: ExamProfile | null }>()

const { t } = useI18n()
const router = useRouter()
const examName = useExamName()

const directions = computed(() => (props.profile?.directions ?? []).map(examName).join(', '))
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
  <button v-else type="button" class="prep-card prep-card--ready ui-card" @click="router.push('/prep')">
    <span class="ui-tile-icon"><CapIcon /></span>
    <span class="prep-card__body">
      <b>{{ t('examPrep.title') }}</b>
      <span v-if="profile.needs_update" class="prep-card__warn">{{ t('examPrep.cardUpdate') }}</span>
      <template v-else>
        <span>{{ examName(profile.cluster) }}</span>
        <span class="prep-card__directions">{{ directions }}</span>
      </template>
    </span>
    <ArrowRight class="prep-card__arrow" />
  </button>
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

  &--ready {
    display: flex;
    align-items: center;
    gap: 14px;
    cursor: pointer;
    transition: transform 0.2s ease;

    &:active { transform: scale(0.98); }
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

  &__directions { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  &__body &__warn { color: var(--c-warning-text); }
  &__arrow { font-size: 20px; color: var(--c-muted); }

  @media (min-width: 1024px) {
    &--new { flex-direction: row; align-items: center; justify-content: space-between; }
    &--new .ui-btn { width: auto; }
  }
}
</style>

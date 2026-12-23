<script setup lang="ts">
// Экран чтения текста перед блоком вопросов
import { useI18n } from 'vue-i18n'
import ReadIcon from '@iconify-vue/solar/book-2-linear'
import type { ContextIn } from '@/features/quizPage/types.ts'

defineProps<{ context: ContextIn }>()

const { t } = useI18n()
</script>

<template>
  <div class="context-reading">
    <div class="context-card ui-card">
      <span class="ui-chip ui-chip--teal context-card__badge"><ReadIcon />{{ t('quiz.readText') }}</span>
      <h3 class="context-card__title">{{ context.title }}</h3>
      <p class="context-card__text">{{ context.text }}</p>

      <div v-if="context.rule" class="context-card__rule">
        <p class="context-card__rule-label">{{ t('quiz.rule') }}</p>
        <p class="context-card__rule-text">{{ context.rule }}</p>
      </div>
    </div>

    <p class="context-reading__hint">{{ t('quiz.contextHint') }}</p>
  </div>
</template>

<style scoped lang="scss">
.context-reading {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__hint {
    margin: 0;
    text-align: center;
    font-size: 13px;
    color: var(--c-muted);
  }
}

.context-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px;

  &__badge { align-self: flex-start; :deep(svg) { font-size: 14px; } }

  &__title {
    margin: 0;
    font-size: var(--fs-h2);
    font-weight: 800;
    color: var(--c-navy-900);
  }

  &__text {
    margin: 0;
    font-size: 16px;
    line-height: 1.65;
    color: var(--c-ink);
    white-space: pre-wrap;
  }

  &__rule {
    padding: 12px 14px;
    border-radius: var(--r-md);
    background: var(--c-teal-tint);
  }

  &__rule-label {
    margin: 0 0 4px;
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.4px;
    color: var(--c-teal-600);
  }

  &__rule-text { margin: 0; font-size: 14px; line-height: 1.5; color: var(--c-ink); }
}
</style>

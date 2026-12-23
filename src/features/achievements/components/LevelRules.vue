<script setup lang="ts">
// Как получить ачивку: четыре уровня и сколько ответов нужно для каждого.
import { useI18n } from 'vue-i18n'
import LevelBadgeIcon from './LevelBadgeIcon.vue'
import { BADGE_LEVELS, LEVEL_RULES, levelNameKey } from '../levels.ts'

const { t } = useI18n()
</script>

<template>
  <section class="rules ui-card ui-card--pad">
    <p class="rules__text">{{ t('achievements.rulesText') }}</p>
    <ul class="rules__list">
      <li v-for="level in BADGE_LEVELS" :key="level" class="rules__item">
        <LevelBadgeIcon :level="level" :size="36" />
        <b class="rules__name">{{ t(levelNameKey(level)) }}</b>
        <span class="rules__need">
          {{ level === 5
            ? t('achievements.ruleAll', { n: LEVEL_RULES[level]!.maxAnswers })
            : t('achievements.rulePart', { share: LEVEL_RULES[level]!.share, n: LEVEL_RULES[level]!.maxAnswers }) }}
        </span>
      </li>
    </ul>
    <p class="rules__note">{{ t('achievements.rulesNote') }}</p>
  </section>
</template>

<style scoped lang="scss">
.rules {
  display: flex;
  flex-direction: column;
  gap: 14px;

  &__text { margin: 0; font-size: 14px; line-height: 1.5; color: var(--c-ink-2); }
  &__list { display: flex; flex-direction: column; gap: 10px; margin: 0; padding: 0; list-style: none; }
  &__item { display: flex; align-items: center; gap: 12px; }
  &__name { flex: 1; min-width: 0; font-size: 14px; color: var(--c-navy-900); }
  &__need { font-size: 13px; color: var(--c-muted); text-align: right; }
  &__note { margin: 0; font-size: 12px; line-height: 1.45; color: var(--c-muted); }
}
</style>

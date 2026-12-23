<script setup lang="ts">
// Строка ачивки: квиз, уровень и дата, когда он подтверждён.
import { useI18n } from 'vue-i18n'
import LevelBadgeIcon from './LevelBadgeIcon.vue'
import { BADGE_LEVELS, formatBadgeDate, levelColor, levelNameKey } from '../levels.ts'
import type { LevelBadge } from '../types.ts'

defineProps<{ badge: LevelBadge }>()

const { t } = useI18n()
</script>

<template>
  <div class="ui-row level-row">
    <LevelBadgeIcon :level="badge.level" :size="48" />
    <div class="level-row__body">
      <b class="level-row__quiz">{{ badge.quiz_title ?? t('achievements.quiz') }}</b>
      <span class="level-row__meta">
        <b :style="{ color: levelColor(badge.level) }">{{ t(levelNameKey(badge.level)) }}</b>
        · {{ formatBadgeDate(badge.achieved_at) }}
      </span>
    </div>
    <span class="level-row__steps" aria-hidden="true">
      <i
          v-for="l in BADGE_LEVELS"
          :key="l"
          :style="l <= badge.level ? { background: levelColor(badge.level) } : undefined"
      />
    </span>
  </div>
</template>

<style scoped lang="scss">
.level-row {
  min-height: 72px;

  &__body { display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 0; }
  &__quiz { font-size: 15px; line-height: 1.3; color: var(--c-navy-900); overflow-wrap: anywhere; }
  &__meta { font-size: 13px; color: var(--c-muted); }

  &__steps {
    display: flex;
    gap: 3px;

    i { width: 8px; height: 8px; border-radius: 50%; background: rgba(23, 46, 74, 0.12); }
  }
}
</style>

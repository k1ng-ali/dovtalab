<script setup lang="ts">
// Ачивка в квизе и что осталось до следующей — на странице квиза.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import LevelBadgeIcon from './LevelBadgeIcon.vue'
import { levelColor, levelNameKey } from '../levels.ts'
import type { LevelBadge, NextLevelBadge } from '../types.ts'

const props = defineProps<{
  badge: LevelBadge | null
  next: NextLevelBadge | null
}>()

const { t } = useI18n()

const title = computed(() => props.badge
  ? t('achievements.yourLevel', { level: t(levelNameKey(props.badge.level)) })
  : t('achievements.firstLevel'))

const hint = computed(() => {
  const n = props.next
  if (!n) return t('achievements.maxLevel')
  const level = t(levelNameKey(n.level))
  if (n.need === 'level') return t('achievements.needLevel', { level })
  return t('achievements.needAnswers', { level, n: n.required_answers - n.answers }, n.required_answers - n.answers)
})

const percent = computed(() => props.next
  ? Math.min(100, (props.next.answers / props.next.required_answers) * 100)
  : 0)
</script>

<template>
  <section v-if="badge || next" class="lp ui-card">
    <LevelBadgeIcon :level="badge?.level ?? next!.level" :size="48" :locked="!badge" />
    <div class="lp__body">
      <b class="lp__title">{{ title }}</b>
      <span class="lp__hint">{{ hint }}</span>
      <div v-if="next?.need === 'answers'" class="lp__progress">
        <div class="ui-progress">
          <div class="ui-progress__fill" :style="{ width: percent + '%', background: levelColor(next.level) }" />
        </div>
        <span>{{ next.answers }} / {{ next.required_answers }}</span>
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.lp {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;

  &__body { display: flex; flex-direction: column; gap: 3px; flex: 1; min-width: 0; }
  &__title { font-size: 15px; color: var(--c-navy-900); }
  &__hint { font-size: 13px; line-height: 1.4; color: var(--c-muted); }

  &__progress {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 5px;
    font-size: 12px;
    font-weight: 600;
    color: var(--c-muted);
    white-space: nowrap;

    .ui-progress { flex: 1; }
  }
}
</style>

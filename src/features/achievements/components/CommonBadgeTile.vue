<script setup lang="ts">
// Плитка общего бейджа: получен или сколько осталось.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import CheckIcon from '@iconify-vue/solar/check-circle-bold'
import { BADGE_ICONS } from '../badgeIcons.ts'
import type { CommonBadge } from '../badges.ts'

const props = defineProps<{ badge: CommonBadge }>()

const { t } = useI18n()

const percent = computed(() => {
  const p = props.badge.progress
  return p ? Math.min(100, (p.value / p.goal) * 100) : 0
})
</script>

<template>
  <div class="tile ui-stat" :class="{ 'tile--earned': badge.earned }">
    <div class="tile__top">
      <span class="ui-tile-icon tile__icon"><component :is="BADGE_ICONS[badge.type]" /></span>
      <CheckIcon v-if="badge.earned" class="tile__check" role="img" :aria-label="t('achievements.earned')" />
    </div>
    <b class="tile__name">{{ t(`passport.badges.${badge.type}`) }}</b>
    <span class="tile__desc">{{ t(`achievements.conditions.${badge.type}`) }}</span>
    <div v-if="!badge.earned && badge.progress" class="tile__progress">
      <div class="ui-progress"><div class="ui-progress__fill" :style="{ width: percent + '%' }" /></div>
      <span>{{ badge.progress.value }} / {{ badge.progress.goal }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.tile {
  gap: 4px;
  padding: 14px 12px;

  &__top { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 6px; }

  &__icon {
    background: rgba(23, 46, 74, 0.07);
    color: var(--c-muted-2);
  }

  &--earned .tile__icon { background: var(--c-teal-tint); color: var(--c-teal-600); }

  &__check { font-size: 20px; color: var(--c-teal-600); }
  &__name { font-size: 13px; line-height: 1.3; color: var(--c-navy-900); overflow-wrap: anywhere; }
  &__desc { font-size: 12px; line-height: 1.35; color: var(--c-muted); }

  &__progress {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: auto;
    padding-top: 6px;
    font-size: 12px;
    font-weight: 600;
    color: var(--c-muted);
    white-space: nowrap;

    .ui-progress { flex: 1; }
  }
}
</style>

<script setup lang="ts">
// Значок уровня знаний: шестиугольник цвета уровня (Ученик … Эксперт).
import { computed, type Component } from 'vue'
import PupilIcon from '@iconify-vue/solar/medal-ribbon-bold-duotone'
import ConfidentIcon from '@iconify-vue/solar/medal-ribbon-star-bold-duotone'
import AdvancedIcon from '@iconify-vue/solar/medal-star-bold-duotone'
import ExpertIcon from '@iconify-vue/solar/crown-star-bold-duotone'
import { levelColor } from '../levels.ts'

const props = withDefaults(defineProps<{
  level: number
  size?: number
  locked?: boolean          // ещё не получен
}>(), { size: 48, locked: false })

const ICONS: Record<number, Component> = {
  2: PupilIcon, 3: ConfidentIcon, 4: AdvancedIcon, 5: ExpertIcon,
}

const icon = computed(() => ICONS[props.level] ?? PupilIcon)
</script>

<template>
  <span
      class="level-icon"
      :class="{ 'level-icon--locked': locked }"
      :style="{ '--level': levelColor(level), width: size + 'px', height: size + 'px', fontSize: size * 0.46 + 'px' }"
      aria-hidden="true"
  >
    <svg class="level-icon__shape" viewBox="0 0 48 48" width="100%" height="100%">
      <polygon points="24,5 41,14.5 41,33.5 24,43 7,33.5 7,14.5" stroke-width="8" stroke-linejoin="round" />
    </svg>
    <component :is="icon" class="level-icon__sign" />
  </span>
</template>

<style scoped lang="scss">
.level-icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #FFFFFF;

  &__shape {
    position: absolute;
    inset: 0;
    fill: var(--level);
    stroke: var(--level);
  }

  &__sign { position: relative; }

  &--locked {
    color: var(--c-muted-2);

    .level-icon__shape { fill: #DDE4EB; stroke: #DDE4EB; }
  }
}
</style>

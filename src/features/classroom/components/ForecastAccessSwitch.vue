<script setup lang="ts">
// Согласие ученика: показывать учителю класса прогноз ММТ. По умолчанию выключено.
import { useI18n } from 'vue-i18n'

defineProps<{
  enabled: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'change', enabled: boolean): void
}>()

const { t } = useI18n()
</script>

<template>
  <button type="button" class="access" role="switch" :aria-checked="enabled" :disabled="disabled"
          @click="emit('change', !enabled)">
    <span class="access__text">
      <b>{{ t('classes.forecastAccess') }}</b>
      <span>{{ t('classes.forecastAccessHint') }}</span>
    </span>
    <span class="ui-switch" :class="{ on: enabled }" />
  </button>
</template>

<style scoped lang="scss">
.access {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 0;
  border: none;
  background: none;
  font-family: inherit;
  text-align: left;
  cursor: pointer;

  &:disabled { opacity: 0.6; cursor: default; }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    flex: 1;
    min-width: 0;

    b { font-size: 13px; font-weight: 600; color: var(--c-ink); }
    span { font-size: 12px; line-height: 1.4; color: var(--c-muted); }
  }
}
</style>

<script setup lang="ts">
// Шторка «Доступно обновление»: проверяет Google Play при запуске и при возврате в приложение.
import { onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { App as CapApp } from '@capacitor/app'
import type { PluginListenerHandle } from '@capacitor/core'
import CloseIcon from '@iconify-vue/solar/close-circle-linear'
import RefreshIcon from '@iconify-vue/solar/refresh-circle-linear'
import { useAppUpdate } from './useAppUpdate'

const { t } = useI18n()
const { info, open, updating, check, update, later } = useAppUpdate()

let resumeHandle: PluginListenerHandle | null = null

onMounted(async () => {
  check()
  // Приложение могли держать в фоне сутками — проверяем ещё раз при возврате
  resumeHandle = await CapApp.addListener('resume', () => {
    if (!open.value) check()
  })
})

onUnmounted(() => {
  resumeHandle?.remove()
})
</script>

<template>
  <Transition name="ui-sheet">
    <div v-if="open && info" class="ui-sheet-overlay" @click.self="later">
      <div class="ui-sheet au" role="dialog" aria-modal="true">
        <div class="ui-sheet__handle" />

        <div class="ui-sheet__head">
          <span class="ui-sheet__title">{{ t('appUpdate.title') }}</span>
          <button type="button" class="ui-icon-btn ui-sheet__close" :aria-label="t('common.close')" @click="later">
            <CloseIcon />
          </button>
        </div>

        <div class="au__body">
          <span class="ui-tile-icon au__icon"><RefreshIcon /></span>
          <div class="au__text">
            <b class="au__version">
              {{ info.availableVersionName
                ? t('appUpdate.version', { from: info.currentVersionName, to: info.availableVersionName })
                : t('appUpdate.newVersion') }}
            </b>
            <span class="au__desc">{{ t('appUpdate.desc') }}</span>
          </div>
        </div>

        <div class="au__actions">
          <button type="button" class="ui-btn ui-btn--primary ui-btn--block" :disabled="updating" @click="update">
            {{ t('appUpdate.update') }}
          </button>
          <button type="button" class="ui-btn ui-btn--ghost ui-btn--block" @click="later">
            {{ t('appUpdate.later') }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
.au {
  &__body {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 4px 0 20px;
  }

  &__icon {
    flex-shrink: 0;
  }

  &__text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  &__version {
    font-size: 15px;
    font-weight: 700;
    color: var(--c-ink, var(--c-navy-900));
  }

  &__desc {
    font-size: 13px;
    line-height: 1.4;
    color: var(--c-muted);
  }

  &__actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
}
</style>

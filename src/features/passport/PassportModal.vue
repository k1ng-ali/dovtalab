<script setup lang="ts">
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { message } from 'ant-design-vue'
import PassportCard from './PassportCard.vue'
import { CARD_HEIGHT, CARD_WIDTH } from './types'
import { usePassport } from './usePassport'
import { usePassportExport } from './usePassportExport'
import { useI18n } from 'vue-i18n'
import CloseIcon from '@iconify-vue/solar/close-circle-linear'
import ShareIcon from '@iconify-vue/solar/share-linear'
import DownloadIcon from '@iconify-vue/solar/download-minimalistic-linear'

const props  = defineProps<{ open: boolean }>()
const emit   = defineEmits<{ (e: 'close'): void }>()
const { t } = useI18n()

const { passport, loading, fetch } = usePassport()
const { exporting, share, download } = usePassportExport()

const cardWrapRef = ref<HTMLElement | null>(null)
const previewRef  = ref<HTMLElement | null>(null)
const scale       = ref(1)

// Заголовок, кнопки и отступы окна — чтобы карточка помещалась на экран целиком
const SHEET_CHROME = 190

function updateScale() {
  if (!previewRef.value) return
  scale.value = Math.min(
    1,
    previewRef.value.clientWidth / CARD_WIDTH,
    Math.max(0.4, (window.innerHeight - SHEET_CHROME) / CARD_HEIGHT),
  )
}

watch(() => props.open, async (val) => {
  if (!val) return
  await nextTick()
  updateScale()
  await fetch()
})

onMounted(() => window.addEventListener('resize', updateScale))
onUnmounted(() => window.removeEventListener('resize', updateScale))

const onShare = async () => {
  await nextTick()
  const el = cardWrapRef.value
  if (!el) return
  await share(el)
}

const onDownload = async () => {
  await nextTick()
  const el = cardWrapRef.value
  if (!el) return
  try {
    await download(el)
    emit('close')
    message.success(t('passport.saved'))
  } catch {
    message.error(t('passport.saveFailed'))
  }
}
</script>

<template>
  <Transition name="ui-sheet">
    <div v-if="open" class="ui-sheet-overlay pm-overlay" @click.self="emit('close')">
      <div class="ui-sheet pm-sheet" role="dialog" aria-modal="true">
        <div class="ui-sheet__handle" />

        <div class="ui-sheet__head">
          <span class="ui-sheet__title">{{ $t('passport.my') }}</span>
          <button type="button" class="ui-icon-btn ui-sheet__close" @click="emit('close')" :aria-label="$t('common.close')"><CloseIcon /></button>
        </div>

        <!-- Карточка в натуральную величину, уменьшенная до ширины и высоты экрана -->
        <div ref="previewRef" class="pm-preview">
          <div class="pm-frame" :style="{ width: CARD_WIDTH * scale + 'px', height: CARD_HEIGHT * scale + 'px' }">
            <div v-if="passport" class="pm-card-scaler" :style="{ transform: `scale(${scale})` }">
              <div ref="cardWrapRef">
                <PassportCard :passport="passport" />
              </div>
            </div>
            <div v-else-if="loading" class="pm-skeleton" />
            <div v-else class="pm-error">{{ $t('passport.loadFailed') }}</div>
          </div>
        </div>

        <!-- Actions -->
        <div class="pm-actions">
          <button
            type="button"
            class="ui-btn ui-btn--primary pm-btn"
            :disabled="!passport || exporting"
            @click="onShare"
          >
            <span v-if="exporting" class="pm-spinner" />
            <span v-if="exporting">{{ $t('passport.generating') }}</span>
            <template v-else><ShareIcon />{{ $t('passport.share') }}</template>
          </button>
          <button
            type="button"
            class="ui-btn ui-btn--secondary pm-btn"
            :disabled="!passport || exporting"
            @click="onDownload"
          >
            <DownloadIcon />{{ $t('passport.download') }}
          </button>
        </div>

      </div>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
.pm-overlay { z-index: 999; }
.pm-sheet { max-height: 96dvh; }

.pm-preview { display: flex; justify-content: center; }
.pm-frame { position: relative; flex-shrink: 0; }

.pm-card-scaler {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: top left;
}

.pm-skeleton {
  height: 100%;
  border-radius: 20px;
  background: rgba(23, 46, 74, 0.07);
  animation: pulse 1.4s ease infinite;
}

.pm-error {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  text-align: center;
  color: var(--c-muted);
  font-size: 14px;
}

.pm-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.pm-btn { padding: 0 10px; }
.pm-btn :deep(svg) { font-size: 18px; }

.pm-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #FFFFFF;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin { to { transform: rotate(360deg); } }

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
</style>

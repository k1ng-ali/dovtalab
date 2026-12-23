<script setup lang="ts">
// Шаг 3: 2–3 направления. По умолчанию — только свой кластер; поиск идёт по всем,
// направление чужого кластера подписано и при выборе предлагает сменить кластер.
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import CheckIcon from '@iconify-vue/solar/check-circle-linear'
import CloseIcon from '@iconify-vue/solar/close-circle-linear'
import SearchIcon from '@iconify-vue/solar/magnifer-linear'
import { useExamName } from '../composables/useExamName.ts'
import type { ExamCluster, ExamDirection } from '../types.ts'

const props = defineProps<{
  clusters: ExamCluster[]
  directions: ExamDirection[]
  clusterId: number | null
  selected: ExamDirection[]
  max: number
  isFull: boolean
}>()
const emit = defineEmits<{ (e: 'toggle', direction: ExamDirection): void }>()

const { t } = useI18n()
const examName = useExamName()

const query = ref('')
const showOther = ref(false)

// Таджикские буквы есть не на каждой клавиатуре: «точики» должно находить «тоҷикӣ»
const LETTERS: Record<string, string> = { ё: 'е', ӣ: 'и', ӯ: 'у', ғ: 'г', қ: 'к', ҳ: 'х', ҷ: 'ч' }
const normalize = (s: string) => s.toLowerCase().replace(/[ёӣӯғқҳҷ]/g, c => LETTERS[c]!).trim()
const isSelected = (d: ExamDirection) => props.selected.some(s => s.id === d.id)
const isForeign = (d: ExamDirection) => d.exam_cluster_id !== props.clusterId
// Лимит не мешает нажать на чужой кластер: там выбор начинается заново
const isBlocked = (d: ExamDirection) => props.isFull && !isSelected(d) && !isForeign(d)

const clusterName = (id: number) => {
  const c = props.clusters.find(x => x.id === id)
  return c ? examName(c) : ''
}

const visible = computed(() => {
  const words = normalize(query.value).split(/\s+/).filter(Boolean)
  const found = props.directions.filter((d) => {
    if (!words.length) return showOther.value || !isForeign(d)
    // Ищем по обоим языкам: название могут помнить на любом
    const text = normalize(`${d.name_tg} ${d.name_ru} ${d.code}`)
    return words.every(w => text.includes(w))
  })
  // Свой кластер — первым; внутри порядок каталога
  return [...found.filter(d => !isForeign(d)), ...found.filter(isForeign)]
})
</script>

<template>
  <div class="directions">
    <label class="search">
      <SearchIcon class="search__icon" />
      <input
          v-model="query"
          type="search"
          class="ui-input search__input"
          :placeholder="t('examPrep.search')"
          :aria-label="t('examPrep.search')"
      />
    </label>

    <div class="picked" aria-live="polite">
      <span class="picked__count">{{ t('examPrep.selectedCount', { n: selected.length, max }) }}</span>
      <button
          v-for="d in selected"
          :key="d.id"
          type="button"
          class="ui-chip ui-chip--teal picked__chip"
          :aria-label="t('examPrep.remove', { name: examName(d) })"
          @click="emit('toggle', d)"
      >
        <span>{{ examName(d) }}</span><CloseIcon />
      </button>
    </div>
    <p v-if="isFull" class="directions__limit">{{ t('examPrep.limit', { max }) }}</p>

    <div v-if="visible.length" class="ui-card ui-card--list">
      <button
          v-for="d in visible"
          :key="d.id"
          type="button"
          class="ui-row direction"
          :class="{ 'direction--on': isSelected(d) }"
          :aria-pressed="isSelected(d)"
          :disabled="isBlocked(d)"
          @click="emit('toggle', d)"
      >
        <span class="direction__body">
          <span class="direction__name">{{ examName(d) }}</span>
          <span v-if="isForeign(d)" class="direction__cluster">{{ clusterName(d.exam_cluster_id) }}</span>
        </span>
        <CheckIcon v-if="isSelected(d)" class="direction__check" />
      </button>
    </div>

    <div v-else class="ui-empty ui-card">
      <SearchIcon class="ui-empty__icon" />
      <p class="ui-empty__title">{{ t('examPrep.nothingFound') }}</p>
      <p class="ui-empty__text">{{ t('examPrep.nothingFoundHint') }}</p>
    </div>

    <button v-if="!query.trim()" type="button" class="ui-btn ui-btn--ghost" @click="showOther = !showOther">
      {{ showOther ? t('examPrep.hideOther') : t('examPrep.showOther') }}
    </button>
  </div>
</template>

<style scoped lang="scss">
.directions {
  display: flex;
  flex-direction: column;
  gap: 12px;

  &__limit { margin: 0; padding: 0 6px; font-size: 13px; line-height: 1.4; color: var(--c-muted); }
}

.search {
  position: relative;
  display: block;

  &__icon {
    position: absolute;
    top: 50%;
    left: 16px;
    font-size: 20px;
    color: var(--c-muted);
    transform: translateY(-50%);
    pointer-events: none;
  }

  &__input { padding-left: 46px; }
}

.picked {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 0 6px;

  &__count { font-size: 13px; font-weight: 600; color: var(--c-muted); }

  &__chip {
    max-width: 100%;
    min-height: 32px;
    border: none;
    font-family: inherit;
    cursor: pointer;

    span { overflow: hidden; text-overflow: ellipsis; }
    svg { font-size: 16px; }
  }
}

.direction {
  width: 100%;
  border: none;
  border-bottom: 1px solid var(--c-line);
  background: none;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.18s ease;

  &--on { background: rgba(231, 245, 246, 0.85); }
  &:disabled { cursor: not-allowed; opacity: 0.5; }

  &__body { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
  &__name { font-size: 15px; line-height: 1.35; }
  &__cluster { font-size: var(--fs-caption); color: var(--c-warning-text); }
  &__check { font-size: 22px; color: var(--c-teal-600); }
}
</style>

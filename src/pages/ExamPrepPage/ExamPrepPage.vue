<script setup lang="ts">
// Подготовка к ММТ: настройка (язык → кластер → направления → проверка) или мои предметы.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import BsArrowLeft from '@iconify-vue/solar/alt-arrow-left-linear'
import CapIcon from '@iconify-vue/solar/square-academic-cap-linear'
import DangerIcon from '@iconify-vue/solar/danger-triangle-linear'
import ClusterSwitchSheet from '@/features/examPrep/components/ClusterSwitchSheet.vue'
import ExamPlanCard from '@/features/examPrep/components/ExamPlanCard.vue'
import ExamSummary from '@/features/examPrep/components/ExamSummary.vue'
import SetupClusterStep from '@/features/examPrep/components/SetupClusterStep.vue'
import SetupDirectionsStep from '@/features/examPrep/components/SetupDirectionsStep.vue'
import SetupLanguageStep from '@/features/examPrep/components/SetupLanguageStep.vue'
import { useExamPrepStore } from '@/features/examPrep/store.ts'
import { useExamSetup } from '@/features/examPrep/composables/useExamSetup.ts'
import type { ExamSubject } from '@/features/examPrep/types.ts'
import { useHeaderStore } from '@/shared/stores/useHeaderStore.ts'
import { useNavStore } from '@/shared/stores/useNavStore.ts'

type View = 'loading' | 'error' | 'empty' | 'setup' | 'overview'

const { t } = useI18n()
const router = useRouter()
const headerStore = useHeaderStore()
const navStore = useNavStore()
const store = useExamPrepStore()
const setup = useExamSetup()
const { step, language, cluster, selected, foreignDirection, foreignCluster, canContinue } = setup

const view = ref<View>('loading')
const isFirstSetup = computed(() => !store.profile)

// ── Загрузка ─────────────────────────────────────────────────────────────────
async function load() {
  view.value = 'loading'
  await store.fetchProfile()
  if (!store.isProfileLoaded) view.value = 'error'
  else if (store.profile) {
    showOverview()
  } else await openSetup()
}

function showOverview() {
  view.value = 'overview'
  store.fetchPlan()
  store.fetchScore()
}

async function openSetup() {
  view.value = 'loading'
  try {
    await store.fetchCatalog()
  } catch {
    view.value = 'error'
    return
  }
  setup.init()
  view.value = store.catalog?.clusters.length ? 'setup' : 'empty'
}

onMounted(() => {
  if (Capacitor.isNativePlatform()) {
    SystemBars.setStyle({ style: SystemBarsStyle.Light }).catch(() => {})
  }
  load()
})

// До размонтирования: следующая страница настраивает шапку и кнопки уже в setup
onBeforeUnmount(() => {
  headerStore.reset()
  navStore.showTabs()
})

// ── Действия ─────────────────────────────────────────────────────────────────
function goBack() {
  if (view.value === 'setup') {
    if (setup.back()) return
    if (!isFirstSetup.value) {
      view.value = 'overview'
      return
    }
  }
  router.push('/')
}

async function submit() {
  if (step.value !== 'confirm') {
    setup.next()
    return
  }
  if (store.isSubmitting) return
  try {
    await setup.save()
    showOverview()
    headerStore.showNotification(t('examPrep.saved'), 'success', 2000)
  } catch (e: any) {
    // Справочник поменялся, пока выбирали: берём свежий и просим проверить выбор.
    // Об ошибках сети уже сообщил http.ts
    const status = e?.response?.status
    if (status === 404 || status === 409) {
      headerStore.showNotification(t('examPrep.outdated'), 'error', 4000)
      await openSetup()
    } else if (status) {
      headerStore.showNotification(t('common.unknownError'), 'error', 3000)
    }
  }
}

function openSubject(subject: ExamSubject) {
  const hash = subject.quizzes[0]?.hash_code
  if (hash) router.push(`/quiz/${encodeURIComponent(hash)}`)
}

// ── Header / Navigator по экрану ─────────────────────────────────────────────
const nextLabel = computed(() => {
  if (step.value !== 'confirm') return t('common.next')
  return isFirstSetup.value ? t('examPrep.start') : t('examPrep.save')
})

watch([view, nextLabel, canContinue, () => store.isSubmitting], () => {
  headerStore.setTitle(view.value === 'setup' ? t('examPrep.setupTitle') : t('examPrep.title'))
  headerStore.setLeftAction({ icon: BsArrowLeft, onClick: goBack })
  headerStore.setRightAction(null)

  if (view.value !== 'setup') {
    navStore.showTabs()
    return
  }
  navStore.showActions([
    { label: t('common.back'), icon: BsArrowLeft, variant: 'default', onClick: goBack },
    {
      label: nextLabel.value, variant: 'primary',
      disabled: !canContinue.value || store.isSubmitting, onClick: submit,
    },
  ])
}, { immediate: true })

// Новый шаг читается с начала
watch([step, view], () => window.scrollTo({ top: 0 }))
</script>

<template>
  <div class="prep ui-page">
    <Transition name="prep-step" mode="out-in">
      <!-- 1. Загрузка -->
      <div v-if="view === 'loading'" key="loading" class="prep__block">
        <div class="ui-skeleton prep__skeleton" />
        <div class="ui-skeleton prep__skeleton prep__skeleton--tall" />
      </div>

      <!-- 2. Ошибка -->
      <div v-else-if="view === 'error'" key="error" class="ui-empty ui-card">
        <DangerIcon class="ui-empty__icon" />
        <p class="ui-empty__title">{{ t('examPrep.loadError') }}</p>
        <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" @click="load">{{ t('common.retry') }}</button>
      </div>

      <!-- 3. Справочник ещё не заполнен -->
      <div v-else-if="view === 'empty'" key="empty" class="ui-empty ui-card">
        <CapIcon class="ui-empty__icon" />
        <p class="ui-empty__title">{{ t('examPrep.empty') }}</p>
        <p class="ui-empty__text">{{ t('examPrep.emptyText') }}</p>
      </div>

      <!-- 4. Настройка -->
      <div v-else-if="view === 'setup'" :key="`setup-${step}`" class="prep__block">
        <header class="prep__head">
          <span class="prep__step">{{ t('examPrep.step', { n: setup.stepIndex.value + 1, m: setup.stepsCount }) }}</span>
          <h1 class="prep__title">{{ t(`examPrep.${step}Title`) }}</h1>
          <p v-if="step === 'language'" class="prep__hint">{{ t('examPrep.languageHint') }}</p>
          <p v-else-if="step === 'cluster'" class="prep__hint">{{ t('examPrep.clusterHint') }}</p>
          <p v-else-if="step === 'directions'" class="prep__hint">
            {{ t('examPrep.directionsHint', { min: setup.minDirections.value, max: setup.maxDirections.value }) }}
          </p>
        </header>

        <SetupLanguageStep v-if="step === 'language'" :selected="language" @select="setup.selectLanguage" />
        <SetupClusterStep
            v-else-if="step === 'cluster'"
            :clusters="setup.clusters.value"
            :selected-id="setup.clusterId.value"
            @select="setup.selectCluster"
        />
        <SetupDirectionsStep
            v-else-if="step === 'directions'"
            :clusters="setup.clusters.value"
            :directions="setup.directions.value"
            :cluster-id="setup.clusterId.value"
            :selected="selected"
            :max="setup.maxDirections.value"
            :is-full="setup.isFull.value"
            @toggle="setup.toggleDirection"
        />
        <ExamSummary v-else-if="cluster" :language="language" :cluster="cluster" :directions="selected" />
      </div>

      <!-- 5. Мои предметы -->
      <div v-else-if="store.profile" key="overview" class="prep__block">
        <button v-if="store.profile.needs_update" type="button" class="prep__update" @click="openSetup">
          <DangerIcon />
          <span>{{ t('examPrep.needsUpdate') }}</span>
          <b>{{ t('examPrep.change') }}</b>
        </button>
        <ExamPlanCard v-if="store.plan?.tasks.length" :plan="store.plan" :subjects="store.profile.cluster.subjects" />
        <ExamSummary
            interactive
            :language="store.profile.language"
            :cluster="store.profile.cluster"
            :directions="store.profile.directions"
            :score="store.score"
            @edit="openSetup"
            @open-subject="openSubject"
        />
      </div>
    </Transition>

    <ClusterSwitchSheet
        :direction="foreignDirection"
        :from="cluster"
        :to="foreignCluster"
        :lost="selected"
        @confirm="setup.confirmClusterSwitch"
        @cancel="setup.cancelClusterSwitch"
    />
  </div>
</template>

<style scoped lang="scss">
.prep {
  max-width: 640px;

  &__block { display: flex; flex-direction: column; gap: 14px; }

  &__skeleton { height: 150px; }
  &__skeleton--tall { height: 320px; }

  &__head { display: flex; flex-direction: column; gap: 4px; padding: 0 6px; }
  &__step { font-size: 13px; font-weight: 600; color: var(--c-teal-600); }
  &__title { margin: 0; font-size: var(--fs-h1); font-weight: 800; line-height: 1.25; color: var(--c-navy-900); }
  &__hint { margin: 0; font-size: 14px; line-height: 1.4; color: var(--c-muted); }

  &__update {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 12px 16px;
    border: none;
    border-radius: var(--r-md);
    background: var(--c-warning-tint);
    font-family: inherit;
    font-size: var(--fs-small);
    line-height: 1.4;
    text-align: left;
    color: var(--c-warning-text);
    cursor: pointer;

    svg { font-size: 20px; }
    span { flex: 1; }
  }
}

.prep-step-enter-active,
.prep-step-leave-active { transition: opacity 0.18s ease; }
.prep-step-enter-from,
.prep-step-leave-to { opacity: 0; }
</style>

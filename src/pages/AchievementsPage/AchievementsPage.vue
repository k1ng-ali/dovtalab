<script setup lang="ts">
// Достижения: подтверждённые уровни знаний по квизам и общие бейджи.
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import BsArrowLeft from '@iconify-vue/solar/alt-arrow-left-linear'
import MedalIcon from '@iconify-vue/solar/medal-ribbon-star-linear'
import LevelBadgeRow from '@/features/achievements/components/LevelBadgeRow.vue'
import LevelRules from '@/features/achievements/components/LevelRules.vue'
import CommonBadgeTile from '@/features/achievements/components/CommonBadgeTile.vue'
import { commonBadges } from '@/features/achievements/badges.ts'
import { usePassport } from '@/features/passport/usePassport.ts'
import { useHeaderStore } from '@/shared/stores/useHeaderStore.ts'
import { useNavStore } from '@/shared/stores/useNavStore.ts'

const { t } = useI18n()
const router = useRouter()
const headerStore = useHeaderStore()
const navStore = useNavStore()
const { passport, loading, fetch } = usePassport()

const badges = computed(() => passport.value ? commonBadges(passport.value) : [])
const earnedCount = computed(() => badges.value.filter(b => b.earned).length)

onMounted(() => {
  headerStore.setTitle(t('achievements.title'))
  headerStore.setLeftAction({ icon: BsArrowLeft, onClick: () => router.push('/profile') })
  headerStore.setRightAction(null)
  navStore.showTabs()
  if (Capacitor.isNativePlatform()) {
    SystemBars.setStyle({ style: SystemBarsStyle.Light }).catch(() => {})
  }
  fetch(true)
})
</script>

<template>
  <div class="achievements ui-page">
    <!-- 1. Загрузка -->
    <template v-if="loading && !passport">
      <div class="ui-skeleton achievements__skeleton" />
      <div class="ui-skeleton achievements__skeleton" />
    </template>

    <!-- 2. Ошибка -->
    <div v-else-if="!passport" class="ui-empty ui-card">
      <MedalIcon class="ui-empty__icon" />
      <p class="ui-empty__title">{{ t('achievements.loadFailed') }}</p>
      <button type="button" class="ui-btn ui-btn--secondary ui-btn--sm" @click="fetch(true)">
        {{ t('common.retry') }}
      </button>
    </div>

    <!-- 3. Достижения -->
    <template v-else>
      <div class="ui-section-head">
        <h3 class="ui-section-head__title">{{ t('achievements.levelsTitle') }}</h3>
        <span v-if="passport.level_badges.length" class="achievements__count">{{ passport.level_badges.length }}</span>
      </div>
      <div v-if="passport.level_badges.length" class="ui-card ui-card--list">
        <LevelBadgeRow v-for="b in passport.level_badges" :key="b.quiz_id" :badge="b" />
      </div>
      <div v-else class="ui-empty ui-card">
        <MedalIcon class="ui-empty__icon" />
        <p class="ui-empty__title">{{ t('achievements.emptyTitle') }}</p>
        <p class="ui-empty__text">{{ t('achievements.emptyText') }}</p>
        <button type="button" class="ui-btn ui-btn--primary" @click="router.push('/quiz')">
          {{ t('home.chooseTest') }}
        </button>
      </div>

      <div class="ui-section-head">
        <h3 class="ui-section-head__title">{{ t('achievements.rulesTitle') }}</h3>
      </div>
      <LevelRules />

      <div class="ui-section-head">
        <h3 class="ui-section-head__title">{{ t('achievements.badgesTitle') }}</h3>
        <span class="achievements__count">{{ earnedCount }} / {{ badges.length }}</span>
      </div>
      <div class="achievements__grid">
        <CommonBadgeTile v-for="b in badges" :key="b.type" :badge="b" />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss">
.achievements {
  max-width: 640px;

  &__skeleton { height: 220px; }
  &__count { font-size: 14px; font-weight: 600; color: var(--c-muted); }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;

    @media (min-width: 640px) { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  }
}
</style>

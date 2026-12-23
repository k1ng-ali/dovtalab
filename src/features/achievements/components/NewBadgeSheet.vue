<script setup lang="ts">
// Окно «Новый уровень»: ачивки, полученные после теста или ночью, пока ученика не было.
import { computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import LevelBadgeIcon from './LevelBadgeIcon.vue'
import LevelBadgeRow from './LevelBadgeRow.vue'
import { levelColor, levelNameKey } from '../levels.ts'
import { useAchievementsStore } from '../store.ts'

const { t } = useI18n()
const router = useRouter()
const store = useAchievementsStore()

const single = computed(() => store.fresh.length === 1 ? store.fresh[0]! : null)

const openAll = () => {
  store.close()
  router.push('/achievements')
}

onMounted(() => store.checkNew())
onUnmounted(() => store.reset())
</script>

<template>
  <Transition name="ui-sheet">
    <div v-if="store.fresh.length" class="ui-sheet-overlay" @click.self="store.close()">
      <div class="ui-sheet nb" role="dialog" aria-modal="true" aria-labelledby="new-badge-title">
        <div class="ui-sheet__handle" />

        <!-- Одна ачивка -->
        <div v-if="single" class="nb__single">
          <LevelBadgeIcon class="nb__icon" :level="single.level" :size="112" />
          <span class="nb__caption">{{ t('achievements.newLevel') }}</span>
          <h2 id="new-badge-title" class="nb__level" :style="{ color: levelColor(single.level) }">
            {{ t(levelNameKey(single.level)) }}
          </h2>
          <p class="nb__text">
            {{ t('achievements.confirmed', { quiz: single.quiz_title ?? t('achievements.quiz') }) }}
          </p>
        </div>

        <!-- Несколько сразу -->
        <template v-else>
          <h2 id="new-badge-title" class="nb__many">{{ t('achievements.newLevels') }}</h2>
          <div class="nb__list">
            <LevelBadgeRow v-for="b in store.fresh" :key="b.quiz_id" :badge="b" />
          </div>
        </template>

        <div class="nb__actions">
          <button type="button" class="ui-btn ui-btn--primary ui-btn--block" @click="store.close()">
            {{ t('achievements.great') }}
          </button>
          <button type="button" class="ui-btn ui-btn--ghost ui-btn--block" @click="openAll">
            {{ t('achievements.all') }}
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped lang="scss">
.nb {
  max-width: 440px;

  &__single {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding-top: 10px;
    text-align: center;
  }

  &__icon { margin-bottom: 8px; animation: nb-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
  &__caption { font-size: 13px; font-weight: 600; color: var(--c-muted); }
  &__level { margin: 0; font-size: var(--fs-display); font-weight: 800; line-height: 1.15; }
  &__text { margin: 0; max-width: 320px; font-size: 15px; line-height: 1.45; color: var(--c-ink-2); overflow-wrap: anywhere; }

  &__many { margin: 8px 0 0; font-size: 19px; font-weight: 800; color: var(--c-navy-900); text-align: center; }
  &__list { border-radius: var(--r-md); background: rgba(255, 255, 255, 0.7); }

  &__actions { display: flex; flex-direction: column; gap: 6px; }
}

@keyframes nb-pop {
  from { opacity: 0; transform: scale(0.5); }
}
</style>

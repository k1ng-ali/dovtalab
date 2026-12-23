<script setup lang="ts">
// Паспорт — вертикальная карточка 4:5 для сторис и чатов. Её же снимает html2canvas, поэтому здесь нельзя
// object-fit, filter, backdrop-filter и color-mix: фото и узор — фоном блока, цвета — обычные.
import { computed, onMounted, ref } from 'vue'
import QRCode from 'qrcode'
import { useI18n } from 'vue-i18n'
import FireIcon from '@iconify-vue/solar/fire-bold-duotone'
import DiplomaIcon from '@iconify-vue/solar/diploma-verified-bold-duotone'
import RocketIcon from '@iconify-vue/solar/rocket-2-bold-duotone'
import UserIcon from '@iconify-vue/solar/user-bold'
import CrownIcon from '@iconify-vue/solar/crown-minimalistic-bold'
import logoRaw from '@/assets/logo.svg?raw'
import patternRaw from '@/assets/Pattern.svg?raw'
import LevelBadgeIcon from '@/features/achievements/components/LevelBadgeIcon.vue'
import { BADGE_ICONS } from '@/features/achievements/badgeIcons.ts'
import { levelColor, levelNameKey } from '@/features/achievements/levels.ts'
import { vFit } from '@/shared/lib/fitText.ts'
import { CARD_HEIGHT, CARD_WIDTH, type UserPassport } from './types'

const props = defineProps<{ passport: UserPassport }>()

const { t } = useI18n()

const SITE_URL = 'https://dovtalab.app'
// Место в рейтинге — повод для гордости только наверху
const RANK_LIMIT = 100
// Серия короче не впечатляет — показываем решённые вопросы
const MIN_STREAK = 3
const MAX_MORE_LEVELS = 2
const MAX_BADGES = 3

// ── Белые логотип и узор ──
const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
const logoUrl = svgUrl(logoRaw.replace(/#2A2A2A|"black"/g, m => m === '"black"' ? '"#FFFFFF"' : '#FFFFFF'))
const patternUrl = svgUrl(patternRaw.replace(/#f59e0b/gi, '#FFFFFF'))

// ── QR: публичных профилей нет, поэтому ведём на главную ──
const qrUrl = ref('')
onMounted(async () => {
  qrUrl.value = await QRCode.toDataURL(SITE_URL, {
    width: 288,
    margin: 0,
    color: { dark: '#172E4A', light: '#FFFFFF' },
  })
})

// ── Данные ──
const fullName = computed(() => [props.passport.first_name, props.passport.last_name].filter(Boolean).join(' '))

const best = computed(() => props.passport.level_badges[0] ?? null)
const moreLevels = computed(() => props.passport.level_badges.slice(1, 1 + MAX_MORE_LEVELS))
// PRO уже отмечен у имени
const badges = computed(() => props.passport.badges.filter(b => b.type !== 'pro').slice(0, MAX_BADGES))

/** Главное, пока нет подтверждённых уровней */
const hero = computed(() => {
  const { streak_days: days, total_questions_answered: answered } = props.passport
  if (days >= MIN_STREAK) return { kind: 'streak', icon: FireIcon, value: t('plural.days', days), text: t('passport.heroStreak') }
  if (answered > 0) return { kind: 'answers', icon: DiplomaIcon, value: t('plural.questions', answered), text: t('passport.heroAnswers') }
  return { kind: 'start', icon: RocketIcon, value: t('passport.heroStart'), text: t('passport.heroStartText') }
})

const stats = computed(() => {
  const p = props.passport
  const streakShown = !best.value && hero.value.kind === 'streak'
  return [
    { label: t('passport.points'), value: p.total_points.toLocaleString('ru') },
    streakShown
      ? { label: t('passport.tests'), value: p.total_quizzes_completed.toLocaleString('ru') }
      : { label: t('passport.streak'), value: t('plural.days', p.streak_days) },
    { label: t('passport.accuracy'), value: `${Math.round(p.accuracy_percent)}%` },
  ]
})
</script>

<template>
  <div class="passport" :style="{ width: CARD_WIDTH + 'px', height: CARD_HEIGHT + 'px' }">
    <div class="passport__pattern" :style="{ backgroundImage: `url(&quot;${patternUrl}&quot;)` }" />

    <!-- ═══ Шапка ═══ -->
    <div class="passport__head">
      <img :src="logoUrl" class="passport__logo" alt="" />
      <span class="passport__brand">Dovtalab</span>
      <span class="passport__id">{{ passport.display_id }}</span>
    </div>

    <!-- ═══ Ученик ═══ -->
    <div class="passport__person">
      <!-- data-avatar: перед экспортом фото заменяется копией через наш сервер -->
      <div
        class="passport__avatar"
        :data-avatar="passport.avatar_url ?? undefined"
        :style="passport.avatar_url ? { backgroundImage: `url(&quot;${passport.avatar_url}&quot;)` } : undefined"
      >
        <UserIcon v-if="!passport.avatar_url" />
      </div>
      <div class="passport__who">
        <span v-fit="fullName" class="passport__name" :class="{ 'passport__name--long': fullName.length > 20 }" />
        <div class="passport__meta">
          <span v-if="passport.username" class="passport__username">@{{ passport.username }}</span>
          <span v-if="passport.is_pro" class="passport__chip"><CrownIcon />PRO</span>
          <span v-if="passport.rank <= RANK_LIMIT" class="passport__chip">{{ t('passport.rankPlace', { n: passport.rank }) }}</span>
        </div>
      </div>
    </div>

    <!-- ═══ Главное достижение ═══ -->
    <div class="passport__panel">
      <div class="passport__hero">
        <template v-if="best">
          <LevelBadgeIcon :level="best.level" :size="112" />
          <div class="passport__hero-text">
            <span class="passport__hero-caption">{{ t('passport.bestLevel') }}</span>
            <span class="passport__hero-value" :style="{ color: levelColor(best.level) }">{{ t(levelNameKey(best.level)) }}</span>
            <span v-fit="best.quiz_title ?? t('achievements.quiz')" class="passport__hero-sub" />
          </div>
        </template>
        <template v-else>
          <span class="passport__hero-icon"><component :is="hero.icon" /></span>
          <div class="passport__hero-text">
            <span class="passport__hero-value">{{ hero.value }}</span>
            <span class="passport__hero-sub">{{ hero.text }}</span>
          </div>
        </template>
      </div>

      <!-- Ещё уровни; если их нет — бейджи -->
      <div v-if="moreLevels.length" class="passport__more">
        <div v-for="b in moreLevels" :key="b.quiz_id" class="passport__level">
          <LevelBadgeIcon :level="b.level" :size="34" />
          <span v-fit="b.quiz_title ?? t('achievements.quiz')" class="passport__level-quiz" />
          <span class="passport__level-name" :style="{ color: levelColor(b.level) }">{{ t(levelNameKey(b.level)) }}</span>
        </div>
      </div>
      <div v-else-if="badges.length" class="passport__more passport__more--badges">
        <div v-for="b in badges" :key="b.type" class="passport__badge">
          <span class="passport__badge-icon"><component :is="BADGE_ICONS[b.type]" /></span>
          <span class="passport__badge-name">{{ t(`passport.badges.${b.type}`) }}</span>
        </div>
      </div>
    </div>

    <!-- ═══ Цифры: новичку без ответов нули не показываем ═══ -->
    <div v-if="passport.total_questions_answered > 0" class="passport__stats">
      <div v-for="s in stats" :key="s.label" class="passport__stat">
        <span class="passport__stat-value">{{ s.value }}</span>
        <span class="passport__stat-label">{{ s.label }}</span>
      </div>
    </div>

    <!-- ═══ Приглашение ═══ -->
    <div class="passport__foot">
      <div class="passport__cta">
        <span class="passport__cta-title">{{ t('passport.cta') }}</span>
        <span class="passport__cta-url">dovtalab.app</span>
      </div>
      <div class="passport__qr"><img v-if="qrUrl" :src="qrUrl" alt="QR" /></div>
    </div>
  </div>
</template>

<style scoped lang="scss">
/* Мельче 15–16px нельзя: на телефоне карточка сжимается почти вдвое */
.passport {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-sizing: border-box;
  padding: 28px 30px;
  overflow: hidden;
  border-radius: 28px;
  background: linear-gradient(155deg, #12868C 0%, #1B6680 42%, #172E4A 100%);
  color: #FFFFFF;
  font-family: 'Onest', system-ui, sans-serif;
  line-height: 1.2;

  &__pattern {
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    opacity: 0.07;
    background-position: center;
    background-size: cover;
  }

  &__head, &__person, &__panel, &__stats, &__foot { position: relative; }

  /* ── Шапка ── */
  &__head { display: flex; align-items: center; gap: 8px; }
  &__logo { width: 47px; height: 34px; margin-left: -10px; }
  &__brand { flex: 1; font-size: 22px; font-weight: 800; }
  &__id { font-size: 16px; font-weight: 600; color: rgba(255, 255, 255, 0.75); }

  /* ── Ученик ── */
  &__person { display: flex; align-items: center; gap: 18px; }

  &__avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 92px;
    height: 92px;
    box-sizing: border-box;
    border: 3px solid #FFFFFF;
    border-radius: 50%;
    background-color: #2F7F93;
    background-position: center;
    background-size: cover;
    font-size: 48px;
  }

  &__who { display: flex; flex-direction: column; gap: 8px; min-width: 0; }

  &__name {
    max-height: 72px;
    overflow: hidden;
    font-size: 30px;
    font-weight: 800;
    overflow-wrap: anywhere;

    &--long { max-height: 58px; font-size: 24px; }
  }

  &__meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
  &__username { font-size: 17px; color: rgba(255, 255, 255, 0.8); }

  &__chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 11px;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.2);
    font-size: 16px;
    font-weight: 700;
    white-space: nowrap;
  }

  /* ── Главное достижение ── */
  &__panel {
    padding: 18px 20px;
    border-radius: 26px;
    background: #FFFFFF;
    color: #172E4A;
  }

  &__hero { display: flex; align-items: center; gap: 18px; }

  &__hero-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 104px;
    height: 104px;
    border-radius: 32px;
    background: #DDF1F2;
    color: #0B6B70;
    font-size: 62px;
  }

  &__hero-text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
  &__hero-caption { font-size: 16px; font-weight: 600; color: #556274; }
  &__hero-value { font-size: 36px; font-weight: 800; line-height: 1.12; }

  &__hero-sub {
    max-height: 46px;
    overflow: hidden;
    font-size: 18px;
    font-weight: 600;
    line-height: 1.25;
    color: #3E4C5E;
    overflow-wrap: anywhere;
  }

  &__more {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid #E3E9EF;

    &--badges { flex-direction: row; }
  }

  &__level { display: flex; align-items: center; gap: 10px; font-size: 17px; }

  &__level-quiz {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    font-weight: 600;
    white-space: nowrap;
  }

  &__level-name { font-weight: 800; white-space: nowrap; }

  &__badge {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  &__badge-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    border-radius: 16px;
    background: #DDF1F2;
    color: #0B6B70;
    font-size: 28px;
  }

  &__badge-name { font-size: 15px; font-weight: 600; color: #3E4C5E; white-space: nowrap; }

  /* ── Цифры ── */
  &__stats { display: flex; gap: 10px; }

  &__stat {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    min-width: 0;
    padding: 12px 8px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.13);
  }

  &__stat-value { font-size: 24px; font-weight: 800; white-space: nowrap; }
  &__stat-label { font-size: 16px; color: rgba(255, 255, 255, 0.8); white-space: nowrap; }

  /* ── Приглашение ── */
  &__foot { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
  &__cta { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
  &__cta-title { font-size: 21px; font-weight: 800; }
  &__cta-url { font-size: 18px; font-weight: 600; color: #8FD9DC; }

  &__qr {
    flex-shrink: 0;
    box-sizing: border-box;
    width: 96px;
    height: 96px;
    padding: 11px;
    border-radius: 16px;
    background: #FFFFFF;

    img { display: block; width: 74px; height: 74px; }
  }
}
</style>

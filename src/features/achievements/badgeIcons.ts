// Иконки общих бейджей: страница достижений и паспорт
import type { Component } from 'vue'
import TargetIcon from '@iconify-vue/solar/target-bold-duotone'
import BoltIcon from '@iconify-vue/solar/bolt-bold-duotone'
import DiplomaIcon from '@iconify-vue/solar/diploma-verified-bold-duotone'
import FireIcon from '@iconify-vue/solar/fire-bold-duotone'
import StarIcon from '@iconify-vue/solar/star-bold-duotone'
import RibbonsIcon from '@iconify-vue/solar/medal-ribbons-star-bold-duotone'
import CupIcon from '@iconify-vue/solar/cup-star-bold-duotone'
import CrownIcon from '@iconify-vue/solar/crown-minimalistic-bold-duotone'
import type { BadgeType } from '@/features/passport/types.ts'

export const BADGE_ICONS: Record<BadgeType, Component> = {
  beginner: TargetIcon,
  speedster: BoltIcon,
  expert: DiplomaIcon,
  marathon: FireIcon,
  excellent: StarIcon,
  top100: RibbonsIcon,
  top10: CupIcon,
  pro: CrownIcon,
}

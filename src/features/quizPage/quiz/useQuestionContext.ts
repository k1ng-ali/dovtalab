import { computed, onUnmounted, ref, useTemplateRef, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ReadIcon from '@iconify-vue/solar/notebook-linear'
import { useHeaderStore } from '@/shared/stores/useHeaderStore.ts'
import type { ContextIn, QuestionPublic } from '@/features/quizPage/types.ts'

/**
 * Вопросы по тексту: новый текст сначала показываем целиком, потом идут его вопросы.
 * Пока вопрос относится к тексту, в шапке есть кнопка «Контекст», которая открывает его снова.
 * Компоненту нужен <ContextModal ref="contextModal" :context="context" />.
 * preselected — текст, выбранный до старта: его читают ещё до загрузки первого вопроса.
 */
export function useQuestionContext(question: Ref<QuestionPublic | null>, preselected: ContextIn | null = null) {
    const headerStore = useHeaderStore()
    const { t } = useI18n()

    const context = computed(() => question.value ? question.value.context ?? null : preselected)
    const showingContext = ref(false)
    const modal = useTemplateRef<{ open: () => void }>('contextModal')
    let shownId: number | null = null

    const startReading = () => {
        shownId = context.value?.id ?? null
        showingContext.value = true
        window.scrollTo({ top: 0 })
    }
    const stopReading = () => {
        showingContext.value = false
        window.scrollTo({ top: 0 })
    }

    // Вопрос другого текста — сначала экран чтения
    watch(question, () => {
        const id = context.value?.id ?? null
        if (id !== null && id !== shownId) startReading()
        shownId = id
    }, { flush: 'sync' })

    watch([context, showingContext], () => {
        headerStore.setRightAction(context.value && !showingContext.value
            ? { icon: ReadIcon, label: t('quiz.context'), onClick: () => modal.value?.open() }
            : null)
    }, { immediate: true })
    onUnmounted(() => headerStore.setRightAction(null))

    return { context, showingContext, startReading, stopReading }
}

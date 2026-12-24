// Метка визита для счётчика воронки «поиск → вопрос → тест → вход».
// Её создаёт статическая страница /tests/… (VISIT_JS в scripts/seo-pages.mjs) в sessionStorage вкладки,
// приложение только передаёт её серверу. В Telegram и в Android-приложении метки нет.

const KEY = 'dt_visit'
// Полчаса без действий — визит закончен (столько же в VISIT_JS)
const IDLE_MS = 30 * 60 * 1000

/** Код текущего визита или null. Каждый вызов продлевает визит. */
export function currentVisitId(): string | null {
    try {
        const visit = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as { id: string; src: string; t: number } | null
        if (!visit?.id || Date.now() - visit.t > IDLE_MS) return null
        sessionStorage.setItem(KEY, JSON.stringify({ ...visit, t: Date.now() }))
        return visit.id
    } catch {
        // Хранилище недоступно (приватный режим) — просто не считаем
        return null
    }
}

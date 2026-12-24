#!/usr/bin/env node
/**
 * SEO-страницы после `vite build`: GitHub Pages отдаёт только статику, а SPA для поисковика —
 * пустой #app и экран входа. Поэтому публичная часть генерируется в статический HTML:
 *
 *   dist/tests/index.html              — каталог тестов (индексируется)
 *   dist/tests/<код>/index.html        — страница теста: описание, список всех вопросов, «Пройти тест»
 *   dist/tests/<код>/<id>/index.html   — страница вопроса: условие, варианты, правильный ответ, разбор
 *                                        (одна на вопрос: повторы между тестами склеиваются, см. markDuplicates)
 *   dist/quiz/<КОД>.html               — та же SPA, но с title/OG теста: ссылка отвечает 200
 *                                        и даёт превью в Telegram; canonical → /tests/<код>/
 *   dist/index.html                    — в #app главной добавляются текст и ссылки на тесты (Vue их заменяет при запуске)
 *   dist/sitemap.xml, dist/robots.txt
 *   dist/seo-state.json                — отпечатки содержимого и даты изменений: по ним следующая сборка
 *                                        ставит lastmod (см. resolveDates)
 *
 * Данные — публичный API бэкенда (GET /public/quizzes, /public/quizzes/{hash}, /public/quizzes/{hash}/questions).
 * API недоступен — сборка не падает: пишутся только robots.txt и sitemap без тестов.
 *
 *   SEO_API_URL  (по умолчанию https://api.dovtalab.app/api/v1)
 *   SITE_URL     (по умолчанию https://dovtalab.app)
 */
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const API = (process.env.SEO_API_URL ?? 'https://api.dovtalab.app/api/v1').replace(/\/$/, '')
const SITE = (process.env.SITE_URL ?? 'https://dovtalab.app').replace(/\/$/, '')
const PAGE_SIZE = 500
const MAX_QUIZZES = 5000
const CONCURRENCY = 8
const RELATED = 6
// В одном sitemap — не больше 50 000 адресов; больше — делим и пишем индекс sitemap.xml
const SITEMAP_LIMIT = 45000
const BANNER = `${SITE}/dovtalab-banner.png`
const TELEGRAM_APP = 'https://t.me/Dovtalabbot/dovtalab_app'

// ─── Утилиты ──────────────────────────────────────────────────────────────────

const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const clip = (s, n) => {
    const t = String(s ?? '').replace(/\s+/g, ' ').trim()
    return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t
}

/** QZS+R6GO1KGYE5KB → qzs-r6go1kgye5kb (хеш — только A-Z, 0-9 и «+»). */
export const slugOf = (hash) => hash.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const testsUrl = (q) => `${SITE}/tests/${slugOf(q.hash_code)}/`
const questionPath = (q, item) => `/tests/${slugOf(q.hash_code)}/${item.id}/`
const questionUrl = (q, item) => `${SITE}${questionPath(q, item)}`
// Дубль своей страницы не имеет — ссылки ведут на страницу главного вопроса
const pagePath = (q, item) => (item.home ? questionPath(item.home.q, item.home.item) : questionPath(q, item))
// Хеш без кодирования: «+» в пути — обычный символ, и так совпадает с файлом quiz/<КОД>.html
const startUrl = (q) => `/quiz/${q.hash_code}?guest=1`

// JSON внутри <script> — экранируем «<», чтобы текст вопроса не закрыл тег
const jsonLd = (data) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`

function plural(n, one, few, many) {
    const m10 = n % 10, m100 = n % 100
    if (m10 === 1 && m100 !== 11) return one
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few
    return many
}
const questionsLabel = (n) => `${n} ${plural(n, 'вопрос', 'вопроса', 'вопросов')}`
const attemptsLabel = (n) => `${n} ${plural(n, 'прохождение', 'прохождения', 'прохождений')}`

async function getJson(url) {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) })
    if (!res.ok) throw new Error(`${res.status} ${url}`)
    return res.json()
}

async function mapLimit(items, limit, fn) {
    const out = new Array(items.length)
    let next = 0
    const worker = async () => {
        while (next < items.length) {
            const i = next++
            out[i] = await fn(items[i], i)
        }
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
    return out
}

async function write(rel, content) {
    const file = path.join(DIST, rel)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, content, 'utf8')
}

// ─── Данные ───────────────────────────────────────────────────────────────────

async function fetchQuizzes() {
    const all = []
    for (let skip = 0; skip < MAX_QUIZZES; skip += PAGE_SIZE) {
        const page = await getJson(`${API}/public/quizzes?skip=${skip}&limit=${PAGE_SIZE}`)
        all.push(...page)
        if (page.length < PAGE_SIZE) break
    }
    // Разные хеши не должны давать один адрес страницы
    const seen = new Set()
    return all.filter((q) => {
        const slug = slugOf(q.hash_code)
        if (!slug || seen.has(slug)) return false
        seen.add(slug)
        return true
    })
}

async function fetchDetails(quizzes) {
    return mapLimit(quizzes, CONCURRENCY, async (q) => {
        try {
            return await getJson(`${API}/public/quizzes/${encodeURIComponent(q.hash_code)}`)
        } catch (e) {
            console.warn(`[seo] ${q.hash_code}: ${e.message} — страница без примеров вопросов`)
            return { ...q, sample_questions: [] }
        }
    })
}

/** Все опубликованные вопросы теста с ответами; ошибка — пустой список, а тест попадает в failed. */
async function fetchQuestions(q, failed) {
    try {
        return await getJson(`${API}/public/quizzes/${encodeURIComponent(q.hash_code)}/questions`)
    } catch (e) {
        console.warn(`[seo] ${q.hash_code}: вопросы не получены (${e.message}) — без страниц вопросов`)
        failed.add(q.hash_code)
        return []
    }
}

// ─── Язык ─────────────────────────────────────────────────────────────────────
// Тесты в основном на таджикском: язык страницы — по буквам, которых нет в русском

const TG_LETTERS = /[ҳқғҷӯӣҲҚҒҶӮӢ]/
const langOf = (...texts) => (TG_LETTERS.test(texts.join(' ')) ? 'tg' : 'ru')

const L = {
    ru: {
        tests: 'Тесты', allTests: 'Все тесты', app: 'Приложение', catalog: 'Каталог тестов',
        privacy: 'Политика конфиденциальности', telegram: 'Dovtalab в Telegram',
        question: 'Вопрос', of: 'из', answer: 'ответ', correct: 'Правильный ответ', correctMany: 'Правильные ответы',
        pairs: 'Правильные соответствия', explanation: 'Пояснение', start: 'Пройти тест',
        prev: 'Предыдущий вопрос', next: 'Следующий вопрос', allQuestions: 'Все вопросы теста',
        fromTest: 'Вопрос из теста', alsoIn: 'также встречается в', questionsTitle: 'Вопросы теста', free: 'Бесплатно', openTelegram: 'Открыть в Telegram',
        check: 'Проверить', reveal: 'Показать ответ', right: 'Верно!', wrong: 'Неверно', yourAnswer: 'Ваш ответ', choose: 'Выберите пару',
        startNote: 'Проверьте себя: в тесте вопросы идут без подсказок, а результат и ошибки сохраняются.',
    },
    tg: {
        tests: 'Тестҳо', allTests: 'Ҳамаи тестҳо', app: 'Барнома', catalog: 'Каталоги тестҳо',
        privacy: 'Сиёсати махфият', telegram: 'Dovtalab дар Telegram',
        question: 'Савол', of: 'аз', answer: 'ҷавоб', correct: 'Ҷавоби дуруст', correctMany: 'Ҷавобҳои дуруст',
        pairs: 'Мувофиқатҳои дуруст', explanation: 'Шарҳ', start: 'Супоридани тест',
        prev: 'Саволи қаблӣ', next: 'Саволи навбатӣ', allQuestions: 'Ҳамаи саволҳои тест',
        fromTest: 'Савол аз тести', alsoIn: 'инчунин дар', questionsTitle: 'Саволҳои тест', free: 'Ройгон', openTelegram: 'Кушодан дар Telegram',
        check: 'Санҷидан', reveal: 'Нишон додани ҷавоб', right: 'Дуруст!', wrong: 'Нодуруст', yourAnswer: 'Ҷавоби шумо', choose: 'Ҷуфтро интихоб кунед',
        startNote: 'Худро санҷед: дар тест саволҳо бе ишора мебошанд, натиҷа ва хатоҳо нигоҳ дошта мешаванд.',
    },
}

// ─── Дубли ────────────────────────────────────────────────────────────────────
// Один и тот же вопрос часто повторяется в тестах разных лет (ММТ 2025 и 2026). Для поиска это одна
// страница «вопрос — ответ»: дубль = тот же текст и тот же правильный ответ (неверные варианты не важны).
// Замер на проде (12.2026): 879 из 11 467 вопросов. Эмбеддинги не используем: в них нет вариантов
// ответа, и разные вопросы с одной формулировкой («Растании сӯзанбарг.» → коҷ / тис) склеились бы.

/** Регистр, ё/е, пунктуация и пробелы не различают вопросы. */
export const normText = (text) => String(text ?? '').toLowerCase().replace(/ё/g, 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Ключ дубля: тип, текст и правильный ответ; без ответа — null (такой вопрос не склеиваем). */
export function duplicateKey(item) {
    let answer
    if (item.options?.length) answer = item.options.filter((o) => o.correct).map((o) => normText(o.text)).sort()
    else if (item.pairs?.length) answer = item.pairs.map((p) => `${normText(p.left)}=${normText(p.right)}`).sort()
    else answer = (item.answers ?? []).map(normText).sort()
    answer = answer.filter(Boolean)
    const text = normText(item.text)
    return text && answer.length ? `${item.type}|${text}|${answer.join(';')}` : null
}

/**
 * Помечает дубли: item.home = { q, item } — главный вопрос, у которого есть страница;
 * у главного item.alsoIn — другие тесты с этим вопросом. Главный — первый по порядку:
 * тесты приходят популярными первыми, внутри теста — по порядку вопросов.
 * Возвращает число склеенных вопросов.
 */
export function markDuplicates(quizzes, questionsByQuiz) {
    const first = new Map()
    let merged = 0
    for (const q of quizzes) {
        for (const item of questionsByQuiz.get(q.hash_code) ?? []) {
            const key = duplicateKey(item)
            if (!key) continue
            const home = first.get(key)
            if (!home) {
                first.set(key, { q, item })
                continue
            }
            item.home = home
            merged++
            if (home.q.hash_code !== q.hash_code) {
                home.item.alsoIn ??= []
                if (!home.item.alsoIn.some((x) => x.hash_code === q.hash_code)) home.item.alsoIn.push(q)
            }
        }
    }
    return merged
}

// ─── Заголовки и описания для выдачи ──────────────────────────────────────────
// Title: сначала то, что ищут (предмет, экзамен, год), «Dovtalab» в конце — Google обрезает около 60 знаков.
// Экзамен берём из названия и описания теста: в них встречаются ММТ, НЦТ, ЦВЭ и ИМД (имтиҳони марказонидаи дохилшавӣ).

const EXAM = /ММТ|НЦТ|ЦВЭ|ИМД/

/** «Биология (ММТ 2025)» → { subject: 'Биология', year: '2025', exam: true }. */
export function parseQuizTitle(q) {
    const title = String(q.title ?? '').replace(/\s+/g, ' ').trim()
    const year = title.match(/20\d\d/)?.[0] ?? ''
    const subject = title
        .replace(/ММТ|НЦТ|ЦВЭ|ИМД/g, ' ').replace(/20\d\d/g, ' ').replace(/\(на русском\)/i, ' ')
        .replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/[\s.,:;–—-]+$/, '').trim()
    return { subject: subject || title, year, exam: EXAM.test(`${title} ${q.description ?? ''}`) }
}

/** Короткое имя теста: «География ММТ 2026», «Химия НЦТ (ММТ) 2026». */
function quizLabel(q, lang) {
    const { subject, year, exam } = parseQuizTitle(q)
    return [subject, exam && (lang === 'tg' ? 'ММТ' : 'НЦТ (ММТ)'), year].filter(Boolean).join(' ')
}

/** Начало подрезаем до лимита описания, конец сохраняем целиком; после «…» точка не нужна. */
function withTail(lead, tail) {
    const head = clip(lead, Math.max(40, 158 - tail.length)).replace(/[.\s]+$/, '')
    return head ? `${head}${/[…?!]$/.test(head) ? '' : '.'} ${tail}` : tail
}

export function quizMeta(q, lang) {
    const { subject, year, exam } = parseQuizTitle(q)
    const label = quizLabel(q, lang)
    const n = q.questions_count
    if (lang === 'tg') {
        return {
            title: `${label}: ${n} савол бо ҷавобҳо | Dovtalab`,
            description: exam
                ? `${n} саволи тестии ММТ${year && ` ${year}`} аз фанни «${subject}» бо ҷавобҳои дуруст. Онлайн, ройгон ва бе бақайдгирӣ супоред ва худро ба имтиҳон омода кунед.`
                : withTail(q.description, `${n} савол бо ҷавобҳои дуруст. Тестро онлайн, ройгон ва бе бақайдгирӣ супоред.`),
        }
    }
    return {
        title: `${label}: ${questionsLabel(n)} с ответами | Dovtalab`,
        description: exam
            ? `${questionsLabel(n)} НЦТ (ММТ)${year && ` ${year}`} по предмету «${subject}» на русском языке, с правильными ответами. Пройдите тест онлайн бесплатно и без регистрации.`
            : withTail(q.description, `${questionsLabel(n)} с правильными ответами. Пройдите тест онлайн бесплатно и без регистрации.`),
    }
}

/**
 * Страница вопроса. Правильный ответ в описание не пишем: увидев его в выдаче, человек не переходит.
 * Вместо него варианты без отметки — по ним вопрос тоже ищут.
 */
export function questionMeta(q, item, total, lang) {
    const t = L[lang]
    const label = quizLabel(q, lang)
    const text = String(item.text ?? '').replace(/\s+/g, ' ').trim().replace(/[\s.:;,…]+$/, '') || `${t.question} ${item.id}`
    // Общие формулировки («Мувофиқатро муайян намоед», «Растании сӯзанбарг») повторяются — уточняем вариантами
    const details = (item.options?.length ? item.options.map((o) => o.text) : (item.pairs ?? []).map((p) => p.left))
        .map((x) => clip(x, 40).replace(/[\s.;,]+$/, '')).filter(Boolean)
    const named = details.some((x) => x.length > 2) // не «A; B; C; D»
    // «Калимаи мувофиқро … интихоб кунед: «The paramount …»» — в заголовок берём саму фразу
    const quote = text.length > 60 ? text.match(/^[^«»]{15,}:\s*(«[^«»]{12,}»(?: \([^()]+\))?)$/)?.[1] : null
    let heading = quote ?? text
    if (named && item.pairs?.length && text.length <= 75) heading = `${clip(text, 28)}: ${details.join(', ')}`
    else if (named && text.length <= 45) heading = `${text}: ${details.join(', ')}`
    const explained = (item.options ?? []).some((o) => o.correct && o.explanation)
    const more = lang === 'tg'
        ? `Ҷавоби дуруст${explained ? ' бо шарҳ' : ''} ва боз ${total - 1} саволи «${label}».`
        : `Правильный ответ${explained ? ' с пояснением' : ''} и ещё ${questionsLabel(total - 1)} «${label}».`
    const options = (item.options ?? []).map((o) => clip(o.text, 60).replace(/[\s.;,]+$/, '')).filter(Boolean)
    const lead = options.length > 1
        ? `${lang === 'tg' ? 'Вариантҳо' : 'Варианты'}: ${options.join('; ')}`
        : named ? `${lang === 'tg' ? 'Ҷуфтҳои дурустро ёбед' : 'Найдите верные пары'}: ${details.join('; ')}`
            : item.pairs?.length ? (lang === 'tg' ? 'Саволи мувофиқат' : 'Задание на соответствие')
                : (lang === 'tg' ? 'Саволи кушода: ҷавобро худатон ёбед' : 'Открытый вопрос: найдите ответ сами')
    return {
        title: `${clip(heading, quote ? 100 : 60)} — ${t.answer} | ${label}`,
        description: withTail(lead, more),
    }
}

/** Текст правильного ответа одной строкой — для title/description и разметки. */
function answerText(item) {
    if (item.options?.length) return item.options.filter((o) => o.correct).map((o) => o.text).join('; ')
    if (item.pairs?.length) return item.pairs.map((p) => `${p.left} — ${p.right}`).join('; ')
    return (item.answers ?? []).join(' / ')
}

// ─── Даты изменений ───────────────────────────────────────────────────────────
// Сайт пересобирается каждый день, но lastmod должен меняться только вместе с содержимым: постоянно
// «сегодняшним» датам Google перестаёт верить. Дат изменения вопросов в API нет, поэтому сравниваем
// отпечаток содержимого с тем, что опубликовано сейчас (SITE/seo-state.json).

const STATE_FILE = 'seo-state.json'
const fingerprint = (data) => createHash('sha256').update(JSON.stringify(data)).digest('base64url').slice(0, 10)

/** Прошлое состояние: { путь: [отпечаток, дата] }; null — его ещё нет или оно не загрузилось. */
async function fetchState() {
    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const res = await fetch(`${SITE}/${STATE_FILE}`, { signal: AbortSignal.timeout(20000) })
            if (res.status === 404) return null
            if (!res.ok) throw new Error(String(res.status))
            return (await res.json()).pages ?? null
        } catch (e) {
            console.warn(`[seo] ${STATE_FILE}: ${e.message} (попытка ${attempt} из 3)`)
        }
    }
    return null
}

/** Отпечатки страниц. Прохождения и порядок тестов меняются ежедневно — на дату они не влияют. */
export function pageFingerprints(quizzes, questionsByQuiz) {
    const newest = quizzes.map((q) => q.created_at ?? '').sort().at(-1)
    const list = fingerprint(quizzes.map((q) => [q.hash_code, q.title, q.description, q.questions_count]).sort((a, b) => (a[0] < b[0] ? -1 : 1)))
    const pages = [
        { path: '/', hash: list, created: newest },
        { path: '/tests/', hash: list, created: newest },
    ]
    for (const q of quizzes) {
        const items = (questionsByQuiz.get(q.hash_code) ?? []).map((x) => [x.id, fingerprint([
            x.type, x.text, x.image_url, x.context_title, x.context_text, x.context_image_url, x.options, x.pairs, x.answers,
        ]), x.home])
        const base = `/tests/${slugOf(q.hash_code)}/`
        pages.push({ path: base, hash: fingerprint([q.title, q.description, items.map(([id, hash]) => [id, hash])]), created: q.created_at, quiz: q.hash_code })
        for (const [id, hash, home] of items) {
            if (!home) pages.push({ path: `${base}${id}/`, hash, created: q.created_at, quiz: q.hash_code })
        }
    }
    return pages
}

/**
 * Дата изменения каждой страницы: содержимое то же — прежняя дата, изменилось или страница новая — сегодня.
 * Прошлого состояния нет — дата создания теста (единственная известная). Вопросы теста не загрузились
 * (failed) — прежние записи сохраняются, иначе завтра все его страницы стали бы «новыми».
 */
export function resolveDates(pages, previous, today, failed = new Set()) {
    const state = {}
    for (const { path: page, hash, created, quiz } of pages) {
        const old = previous?.[page]
        if (failed.has(quiz)) {
            for (const [key, value] of Object.entries(previous ?? {})) if (key.startsWith(page)) state[key] = value
            continue
        }
        const date = old?.[0] === hash ? old[1] : previous ? today : created?.slice(0, 10)
        state[page] = [hash, date ?? null]
    }
    return state
}

const writeState = (pages) => write(STATE_FILE, JSON.stringify({ pages }))

// ─── Оформление статических страниц ───────────────────────────────────────────

const CSS = `
:root{--ground:#EEF3F8;--card:rgba(255,255,255,.82);--line:rgba(35,73,112,.10);--ink:#0F1B2D;--ink2:#3E4C5E;
--muted:#556274;--bad:#C0392B;--navy:#172E4A;--teal:#1F9E8F;--grad:linear-gradient(135deg,#234970 0%,#1F9E8F 100%)}
@media (prefers-color-scheme:dark){:root{--ground:#0E1622;--card:rgba(25,36,52,.86);--line:rgba(255,255,255,.08);
--ink:#EEF3F8;--ink2:#C3CEDB;--muted:#93A1B3;--bad:#FF8A7E;--navy:#EEF3F8}}
*{box-sizing:border-box}
body{margin:0;background:var(--ground);color:var(--ink);font:16px/1.5 Onest,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:inherit}
.wrap{max-width:880px;margin:0 auto;padding:16px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 0 20px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;text-decoration:none;color:var(--navy)}
.brand img{width:32px;height:32px}
.nav{display:flex;gap:16px;font-size:14px;font-weight:600}
.nav a{text-decoration:none;color:var(--muted)}
.nav a:hover{color:var(--ink)}
.card{background:var(--card);border:1px solid var(--line);border-radius:24px;padding:24px;
box-shadow:0 8px 30px rgba(23,46,74,.06);backdrop-filter:blur(18px)}
.crumbs{font-size:13px;color:var(--muted);margin:0 0 12px}
.crumbs a{text-decoration:none}
h1{margin:0 0 10px;font-size:clamp(26px,5vw,36px);line-height:1.15;letter-spacing:-.5px}
h2{margin:28px 0 12px;font-size:20px}
.lead{margin:0 0 18px;color:var(--ink2);font-size:17px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px;padding:0;list-style:none}
.chips li{padding:6px 12px;border-radius:999px;background:rgba(31,158,143,.12);color:var(--teal);font-size:13px;font-weight:700}
.actions{display:flex;flex-wrap:wrap;gap:10px}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:16px;
font-weight:700;text-decoration:none;white-space:nowrap}
.btn--primary{background:var(--grad);color:#fff}
.btn--ghost{border:1px solid var(--line);background:transparent;color:var(--ink)}
.samples{margin:0;padding-left:22px;color:var(--ink2)}
.samples li{margin:0 0 10px}
.note{font-size:13px;color:var(--muted)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin:0;padding:0;list-style:none}
.tile{display:flex;flex-direction:column;gap:6px;height:100%;padding:16px;border-radius:20px;background:var(--card);
border:1px solid var(--line);text-decoration:none}
.tile:hover{border-color:var(--teal)}
.tile b{font-size:16px;line-height:1.3}
.tile span{font-size:13px;color:var(--muted)}
.tile p{margin:0;font-size:14px;color:var(--ink2)}
.search{width:100%;min-height:48px;margin:0 0 16px;padding:0 18px;border-radius:999px;border:1px solid var(--line);
background:var(--card);color:var(--ink);font:inherit}
.foot{margin:32px 0 8px;font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;gap:16px}
.ctx{margin:0 0 18px;padding:14px 16px;border-radius:16px;background:rgba(35,73,112,.06);color:var(--ink2);white-space:pre-line}
.ctx b{display:block;margin-bottom:4px;color:var(--ink)}
.qimg{display:block;max-width:100%;height:auto;margin:0 0 16px;border-radius:16px}
.qtext{white-space:pre-line}
.opts{margin:0 0 18px;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
.opts li{padding:12px 14px;border-radius:14px;border:1px solid var(--line);color:var(--ink2)}
.opts li.ok{border-color:var(--teal);background:rgba(31,158,143,.10);color:var(--ink);font-weight:600}
.opts li.ok::before{content:"✓ ";color:var(--teal)}
.opts small{display:block;margin-top:4px;font-weight:400;color:var(--muted)}
.answer{margin:0 0 20px;padding:14px 16px;border-radius:16px;border-left:4px solid var(--teal);background:rgba(31,158,143,.08)}
.answer b{display:block;margin-bottom:2px;font-size:13px;color:var(--teal);text-transform:uppercase;letter-spacing:.4px}
.opts button{display:block;width:100%;min-height:48px;padding:12px 14px;border:0;border-radius:inherit;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
.opts button:disabled{cursor:default}
.js .play .opts li{padding:0}
.play:not(.done) .opts li:hover{border-color:var(--teal)}
.opts li.picked{border-color:var(--teal);color:var(--ink)}
.opts li.bad,.match li.bad{border-color:var(--bad);background:rgba(200,69,59,.10);color:var(--ink)}
.js .play .opts li.ok::before{content:none}
.play.done .opts li.ok button::before{content:"✓ ";color:var(--teal)}
.play.done .opts li.bad button::before{content:"✕ ";color:var(--bad)}
.js .play:not(.done) .opts li.ok{border-color:var(--line);background:none;color:var(--ink2);font-weight:400}
.js .play:not(.done) .opts li.ok::before{content:none}
.js .play:not(.done) .opts li.ok.picked{border-color:var(--teal);color:var(--ink)}
.js .play:not(.done) .reveal,.play .ui{display:none}
.js .play .ui{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:0 0 18px}
.js .play.done .ui,.play .after{display:none}
.js .play.done .after{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 20px}
.ui input{flex:1 1 160px;min-height:48px;padding:0 16px;border-radius:16px;border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit}
.play button.btn{font:inherit;font-weight:700;cursor:pointer}
.play button.btn--primary{border:0}
.play button.btn:disabled{opacity:.45;cursor:default}
.play :focus-visible{outline:3px solid var(--teal);outline-offset:2px}
.verdict{margin:0 0 12px;font-weight:800;font-size:18px}
.verdict:empty{display:none}
.verdict.good{color:var(--teal)}
.verdict.fail{color:var(--bad)}
.match{margin:0 0 14px;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
.match li{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:10px 14px;border-radius:14px;border:1px solid var(--line);color:var(--ink2)}
.match li.good{border-color:var(--teal);background:rgba(31,158,143,.10);color:var(--ink)}
.match select{flex:none;width:72px;min-height:44px;padding:0 8px;border-radius:12px;border:1px solid var(--line);background:var(--ground);color:var(--ink);font:inherit;font-weight:700}
html:not(.js) .match select{display:none}
.letters{margin:0 0 18px;padding:0;list-style:none;color:var(--ink2)}
.letters li{margin:0 0 6px}
.pager{display:flex;justify-content:space-between;gap:12px;margin-top:20px;font-size:14px;font-weight:600}
.pager a{text-decoration:none;color:var(--teal)}
.qlist{margin:0;padding-left:24px;color:var(--ink2)}
.qlist li{margin:0 0 8px}
.qlist a{text-decoration:none}
.qlist a:hover{color:var(--teal)}
@media (max-width:480px){.card{padding:18px;border-radius:20px}.btn{flex:1}}
`

/** Счётчик визитов (public/tests/visit.js). page: home | catalog | quiz | question. */
const visitTag = (page, lang, q) =>
    `<script src="/tests/visit.js" defer data-page="${page}" data-lang="${lang}"${q ? ` data-quiz="${esc(q.hash_code)}"` : ''}></script>`

function layout({ title, description, canonical, body, ld = [], noindex = false, lang = 'ru', page, quiz }) {
    const t = L[lang] ?? L.ru
    return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
${noindex ? '<meta name="robots" content="noindex">' : ''}
<link rel="icon" href="/Dovtalab-logo.png">
<meta name="theme-color" content="#EEF3F8">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Dovtalab">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${BANNER}">
<meta property="og:locale" content="${lang === 'tg' ? 'tg_TJ' : 'ru_RU'}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${BANNER}">
${ld.map(jsonLd).join('\n')}
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
<header class="top">
  <a class="brand" href="/"><img src="/Dovtalab-logo.png" alt="" width="32" height="32">Dovtalab</a>
  <nav class="nav"><a href="/tests/">${t.allTests}</a><a href="/">${t.app}</a></nav>
</header>
<main>
${body}
</main>
<footer class="foot">
  <span>© Dovtalab</span>
  <a href="/tests/">${t.catalog}</a>
  <a href="/privacy">${t.privacy}</a>
  <a href="${TELEGRAM_APP}" rel="noopener">${t.telegram}</a>
</footer>
</div>
${visitTag(page, lang, quiz)}
</body>
</html>
`
}

function tile(q, lang = 'ru') {
    return `<li><a class="tile" href="/tests/${slugOf(q.hash_code)}/">
  <b>${esc(q.title)}</b>
  <span>${lang === 'tg' ? `${q.questions_count} савол · ${q.attempts_count} маротиба` : `${questionsLabel(q.questions_count)} · ${attemptsLabel(q.attempts_count)}`}</span>
  ${q.description ? `<p>${esc(clip(q.description, 140))}</p>` : ''}
</a></li>`
}

const qLabel = (lang, n) => (lang === 'tg' ? `${n} савол` : questionsLabel(n))
const aLabel = (lang, n) => (lang === 'tg' ? `${n} маротиба супорида шуд` : attemptsLabel(n))

/** Язык теста — по названию, описанию и первым вопросам. */
const quizLang = (q, questions) =>
    langOf(q.title, q.description ?? '', ...(questions.length ? questions.slice(0, 20).map((x) => x.text) : q.sample_questions ?? []))

function quizPage(q, related, questions) {
    const lang = quizLang(q, questions)
    const t = L[lang]
    const { title, description } = quizMeta(q, lang)
    // Нет страниц вопросов (API без метода) — показываем примеры формулировок, как раньше
    const samples = questions.length ? [] : (q.sample_questions ?? []).map((x) => clip(x, 300)).filter(Boolean)
    const list = questions.length ? `
  <h2 id="questions">${t.questionsTitle} · ${questions.length}</h2>
  <ol class="qlist">${questions.map((item) => `<li><a href="${pagePath(q, item)}">${esc(clip(item.text, 180))}</a></li>`).join('')}</ol>`
        : samples.length ? `
  <h2>Примеры вопросов</h2>
  <ol class="samples">${samples.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : ''
    const body = `
<article class="card">
  <p class="crumbs"><a href="/tests/">${t.tests}</a> / ${esc(clip(q.title, 60))}</p>
  <h1>${esc(q.title)}</h1>
  ${q.description ? `<p class="lead">${esc(q.description)}</p>` : ''}
  <ul class="chips">
    <li>${qLabel(lang, q.questions_count)}</li>
    ${q.attempts_count ? `<li>${aLabel(lang, q.attempts_count)}</li>` : ''}
    <li>${t.free}</li>
  </ul>
  <div class="actions">
    <a class="btn btn--primary" href="${esc(startUrl(q))}" rel="nofollow">${t.start}</a>
    <a class="btn btn--ghost" href="${TELEGRAM_APP}" rel="noopener">${t.openTelegram}</a>
  </div>
  ${list}
</article>
${related.length ? `<h2>${lang === 'tg' ? 'Тестҳои монанд' : 'Похожие тесты'}</h2><ul class="grid">${related.map((r) => tile(r, lang)).join('')}</ul>` : ''}
`
    const parts = questions.length ? questions.slice(0, 5).map((x) => x.text) : samples
    return layout({
        title,
        description,
        canonical: testsUrl(q),
        body,
        lang,
        page: 'quiz',
        quiz: q,
        ld: [
            {
                '@context': 'https://schema.org',
                '@type': 'Quiz',
                name: q.title,
                description: q.description || description,
                url: testsUrl(q),
                inLanguage: lang,
                isAccessibleForFree: true,
                educationalUse: 'practice',
                ...(q.created_at ? { dateCreated: q.created_at } : {}),
                ...(parts.length ? {
                    hasPart: parts.map((text) => ({ '@type': 'Question', name: clip(text, 160), text })),
                } : {}),
                provider: { '@type': 'Organization', name: 'Dovtalab', url: SITE },
            },
            breadcrumbs([[t.tests, `${SITE}/tests/`], [q.title, testsUrl(q)]]),
        ],
    })
}

const breadcrumbs = (items) => ({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name: clip(name, 110), item })),
})

const EDU_TYPE = { single_choice: 'Multiple choice', multiple_choice: 'Checkbox', matching: 'Matching', input: 'Short answer' }

/**
 * Интерактив вопроса. В HTML ответ есть всегда (без скриптов страница читается как раньше), а со скриптами
 * он скрыт до выбора. Ошибка в скрипте — снимаем класс js, и ответ снова виден.
 */
const PLAY_JS = `(function(){var root=document.documentElement,p=document.querySelector('.play');
try{
var v=p.querySelector('.verdict'),lis=[].slice.call(p.querySelectorAll('.opts li')),sel=[].slice.call(p.querySelectorAll('.match select')),
inp=p.querySelector('.ui input'),chk=p.querySelector('[data-check]'),show=p.querySelector('[data-reveal]');
var norm=function(s){return s.toLowerCase().replace(/\\s+/g,'').replace(/[\\u2212\\u2013\\u2014]/g,'-').replace(/,/g,'.').replace(/^\\+/,'')};
var same=function(a,b){a=norm(a);b=norm(b);return a===b||(a!==''&&b!==''&&Number(a)===Number(b))};
var done=function(r){if(p.classList.contains('done'))return;p.classList.add('done');
document.dispatchEvent(new CustomEvent('dt:answer',{detail:r===null?'reveal':r?'right':'wrong'}));
if(r!==null){v.textContent=r?p.dataset.right:p.dataset.wrong+(inp?' · '+p.dataset.your+': '+inp.value.trim():'');v.className='verdict '+(r?'good':'fail')}
lis.forEach(function(l){l.firstChild.disabled=true});sel.forEach(function(x){x.disabled=true})};
var multi=p.dataset.type==='multiple_choice';
var picked=function(l){return l.classList.contains('picked')},ok=function(l){return l.classList.contains('ok')};
var grade=function(){lis.forEach(function(l){if(picked(l)&&!ok(l))l.classList.add('bad')});done(lis.every(function(l){return picked(l)===ok(l)}))};
lis.forEach(function(l){var b=document.createElement('button');b.type='button';while(l.firstChild)b.appendChild(l.firstChild);l.appendChild(b);
if(multi)b.setAttribute('aria-pressed','false');
b.addEventListener('click',function(){if(multi){b.setAttribute('aria-pressed',String(l.classList.toggle('picked')));chk.disabled=!lis.some(picked)}else{l.classList.add('picked');grade()}})});
var ready=function(){chk.disabled=inp?!inp.value.trim():sel.some(function(x){return !x.value})};
if(inp){inp.addEventListener('input',ready);inp.addEventListener('keydown',function(e){if(e.key==='Enter'&&!chk.disabled)chk.click()})}
sel.forEach(function(x){x.addEventListener('change',ready)});
if(chk){chk.disabled=true;chk.addEventListener('click',function(){
if(inp)return done(JSON.parse(p.dataset.answers).some(function(a){return same(a,inp.value)}));
if(sel.length){var all=true;sel.forEach(function(x){var g=x.dataset.ok.split(' ').indexOf(x.value)>=0;all=all&&g;x.parentNode.classList.add(g?'good':'bad')});return done(all)}
grade()})}
show.addEventListener('click',function(){done(null)});
}catch(e){root.classList.remove('js')}})();`

/** Страница одного вопроса: условие, варианты, ответ по нажатию, разбор и переходы. */
export function questionPage(q, item, index, questions, lang) {
    const t = L[lang]
    const n = index + 1
    // Листаем только вопросы с собственной страницей в этом тесте
    const prev = questions.slice(0, index).reverse().find((x) => !x.home)
    const next = questions.slice(index + 1).find((x) => !x.home)
    const answer = answerText(item)
    const correctCount = (item.options ?? []).filter((o) => o.correct).length
    const explanations = (item.options ?? []).filter((o) => o.correct && o.explanation)

    const context = item.context_text || item.context_title ? `
  <div class="ctx">${item.context_title ? `<b>${esc(item.context_title)}</b>` : ''}${item.context_text ? esc(item.context_text) : ''}</div>` : ''
    const ctxImg = item.context_image_url ? `<img class="qimg" src="${esc(item.context_image_url)}" alt="" loading="lazy">` : ''
    const img = item.image_url ? `<img class="qimg" src="${esc(item.image_url)}" alt="${esc(clip(item.text, 120))}" loading="lazy">` : ''

    let answers = ''
    if (item.options?.length) {
        answers = `
  <ul class="opts">${item.options.map((o) => `<li${o.correct ? ' class="ok"' : ''}>${esc(o.text)}${o.explanation && !o.correct ? `<small>${esc(o.explanation)}</small>` : ''}</li>`).join('')}</ul>
  <div class="answer reveal"><b>${correctCount > 1 ? t.correctMany : t.correct}</b>${esc(answer)}</div>`
    } else if (item.pairs?.length) {
        // Правые части по алфавиту: порядок пар в данных выдал бы ответ. Одинаковые правые части равнозначны
        const rights = item.pairs.map((p) => p.right).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
        const letters = rights.map((_, i) => String.fromCharCode(65 + i))
        const okLetters = (p) => letters.filter((_, i) => rights[i] === p.right).join(' ')
        answers = `
  <ul class="match">${item.pairs.map((p) => `<li><span>${esc(p.left)}</span><select data-ok="${okLetters(p)}" aria-label="${esc(`${t.choose}: ${clip(p.left, 80)}`)}"><option value="">?</option>${letters.map((x) => `<option>${x}</option>`).join('')}</select></li>`).join('')}</ul>
  <ul class="letters">${rights.map((r, i) => `<li><b>${letters[i]}.</b> ${esc(r)}</li>`).join('')}</ul>
  <div class="answer reveal"><b>${t.pairs}</b>${item.pairs.map((p) => `${esc(p.left)} — ${esc(p.right)}`).join('<br>')}</div>`
    } else {
        answers = `
  <div class="answer reveal"><b>${t.correct}</b>${esc(answer)}</div>`
    }
    const explain = explanations.length ? `
  <div class="reveal"><h2>${t.explanation}</h2>${explanations.map((o) => `<p class="lead qtext">${esc(o.explanation)}</p>`).join('')}</div>` : ''
    const isInput = !item.options?.length && !item.pairs?.length
    const ui = `
  <div class="ui">${isInput ? `<input type="text" inputmode="decimal" autocomplete="off" placeholder="${t.yourAnswer}" aria-label="${t.yourAnswer}">` : ''}${item.type === 'single_choice' ? '' : `<button class="btn btn--primary" type="button" data-check>${t.check}</button>`}<button class="btn btn--ghost" type="button" data-reveal>${t.reveal}</button></div>`

    const body = `
<article class="card">
  <p class="crumbs"><a href="/tests/">${t.tests}</a> / <a href="/tests/${slugOf(q.hash_code)}/">${esc(clip(q.title, 50))}</a> / ${t.question} ${n}</p>
  ${context}${ctxImg}
  <h1 class="qtext">${esc(item.text)}</h1>
  ${img}
  <script>document.documentElement.classList.add('js')</script>
  <div class="play" data-type="${esc(item.type)}" data-right="${t.right}" data-wrong="${t.wrong}" data-your="${t.yourAnswer}"${isInput ? ` data-answers="${esc(JSON.stringify(item.answers ?? []))}"` : ''}>
  <p class="verdict" role="status"></p>
  ${answers}
  ${ui}
  ${explain}
  <div class="after">${next ? `<a class="btn btn--primary" href="${questionPath(q, next)}">${t.next} →</a>` : `<a class="btn btn--primary" href="${esc(startUrl(q))}" rel="nofollow">${t.start}</a>`}</div>
  </div>
  <script>${PLAY_JS}</script>
  <p class="note">${t.question} ${n} ${t.of} ${questions.length} · ${t.fromTest} «<a href="/tests/${slugOf(q.hash_code)}/">${esc(q.title)}</a>»${item.alsoIn?.length ? `; ${t.alsoIn} ${item.alsoIn.map((o) => `«<a href="/tests/${slugOf(o.hash_code)}/">${esc(o.title)}</a>»`).join(', ')}` : ''}. ${t.startNote}</p>
  <div class="actions">
    <a class="btn btn--primary" href="${esc(startUrl(q))}" rel="nofollow">${t.start}</a>
    <a class="btn btn--ghost" href="/tests/${slugOf(q.hash_code)}/#questions">${t.allQuestions}</a>
  </div>
  <nav class="pager">
    ${prev ? `<a href="${questionPath(q, prev)}" rel="prev">← ${t.prev}</a>` : '<span></span>'}
    ${next ? `<a href="${questionPath(q, next)}" rel="next">${t.next} →</a>` : '<span></span>'}
  </nav>
</article>
`
    const suggested = (item.options ?? []).map((o, i) => ({ '@type': 'Answer', position: i, text: o.text }))
    const accepted = item.options?.length
        ? item.options.map((o, i) => ({ o, i })).filter(({ o }) => o.correct).map(({ o, i }) => ({
            '@type': 'Answer', position: i, text: o.text,
            ...(o.explanation ? { answerExplanation: { '@type': 'Comment', text: o.explanation } } : {}),
        }))
        : [{ '@type': 'Answer', text: answer }]

    return layout({
        ...questionMeta(q, item, questions.length, lang),
        canonical: questionUrl(q, item),
        body,
        lang,
        page: 'question',
        quiz: q,
        ld: [
            {
                '@context': 'https://schema.org',
                '@type': 'Quiz',
                about: { '@type': 'Thing', name: q.title },
                inLanguage: lang,
                isAccessibleForFree: true,
                educationalUse: 'practice',
                hasPart: [{
                    '@type': 'Question',
                    eduQuestionType: EDU_TYPE[item.type] ?? 'Short answer',
                    learningResourceType: 'Practice problem',
                    text: item.text,
                    ...(suggested.length ? { suggestedAnswer: suggested } : {}),
                    acceptedAnswer: accepted.length === 1 ? accepted[0] : accepted,
                }],
            },
            breadcrumbs([[t.tests, `${SITE}/tests/`], [q.title, testsUrl(q)], [`${t.question} ${n}`, questionUrl(q, item)]]),
        ],
    })
}

function catalogPage(quizzes) {
    const body = `
<section class="card">
  <h1>Тесты ММТ онлайн с ответами</h1>
  <p class="lead" lang="tg">Тестҳои ММТ бо ҷавобҳо — онлайн, ройгон ва бе бақайдгирӣ.</p>
  <p class="lead">Тесты к ММТ (НЦТ) и школьным экзаменам с реальными форматами заданий. Проходите онлайн без регистрации — прогресс сохранится, когда войдёте через Telegram.</p>
  <div class="actions"><a class="btn btn--primary" href="/">Открыть приложение</a></div>
</section>
<h2>Все тесты · ${quizzes.length}</h2>
<input class="search" type="search" placeholder="Найти тест" aria-label="Найти тест" id="q">
<ul class="grid" id="list">${quizzes.map((q) => tile(q)).join('')}</ul>
<script>
(function(){var q=document.getElementById('q'),items=[].slice.call(document.querySelectorAll('#list > li'));
q.addEventListener('input',function(){var v=q.value.trim().toLowerCase();
items.forEach(function(li){li.hidden=v&&li.textContent.toLowerCase().indexOf(v)<0;});});})();
</script>
`
    return layout({
        title: 'Тесты ММТ с ответами — Тестҳои ММТ бо ҷавобҳо | Dovtalab',
        description: `Бесплатные тесты ММТ (НЦТ) онлайн: биология, химия, математика, история, языки. Тестҳои ММТ бо ҷавобҳои дуруст — ройгон ва бе бақайдгирӣ.`,
        canonical: `${SITE}/tests/`,
        body,
        page: 'catalog',
        ld: [{
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Тесты Dovtalab',
            numberOfItems: quizzes.length,
            itemListElement: quizzes.slice(0, 100).map((q, i) => ({
                '@type': 'ListItem', position: i + 1, url: testsUrl(q), name: q.title,
            })),
        }],
    })
}

// Стили лежат внутри #app и уходят вместе с блоком, когда запускается приложение
const HOME_CSS = `
.home{max-width:880px;margin:0 auto;padding:24px 16px;color:#0F1B2D;font:16px/1.5 Onest,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.home h1{margin:0 0 10px;font-size:28px;line-height:1.2}
.home h2{margin:24px 0 12px;font-size:20px}
.home p{margin:0 0 12px;color:#3E4C5E}
.home ul{margin:0 0 20px;padding-left:20px}
.home li{margin:0 0 6px;color:#556274}
.home a{color:#187A6F}
.home-off .home{display:none}
`

/**
 * Главная без скриптов — пустой #app. Кладём в него описание и ссылки на все тесты: их видят поисковик
 * и новый посетитель, пока грузится приложение. Не показываем тем, кто уже вошёл, в Telegram Mini App
 * и на других адресах (из этого же файла делается 404.html).
 */
export function homeShell(template, quizzes) {
    const block = `<style>${HOME_CSS}</style>
<script>try{if(location.pathname!=='/'||location.search||/tgWebApp/.test(location.hash)||(window.Telegram&&Telegram.WebApp&&Telegram.WebApp.initData)||localStorage.getItem('access_token'))document.documentElement.classList.add('home-off')}catch(e){}</script>
<main class="home">
<h1>Тесты ММТ онлайн с ответами</h1>
<p>Бесплатные онлайн-тесты с реальными форматами заданий, правильными ответами и разбором ошибок. Можно проходить без регистрации, прогресс сохранится после входа.</p>
<p><a href="/tests/">Каталог тестов</a></p>
<h2>Все тесты</h2>
<ul>
${quizzes.map((q) => `<li><a href="/tests/${slugOf(q.hash_code)}/">${esc(q.title.trim())}</a> — ${questionsLabel(q.questions_count)}</li>`).join('\n')}
</ul>
</main>`
    // Функция, а не строка: в названии теста может встретиться «$&»
    const html = template.replace('<div id="app"></div>', () => `<div id="app">${block}</div>`)
    if (html === template) console.warn('[seo] в index.html нет пустого #app — ссылки на главную не добавлены')
    // Счётчик — в head, а не в #app: его содержимое Vue заменяет при запуске
    return html.replace('</head>', () => `${visitTag('home', 'ru')}\n</head>`)
}

/** SPA-оболочка с мета-тегами теста — для превью ссылки /quiz/КОД (Telegram, соцсети). */
function spaShell(template, q) {
    const title = `${clip(q.title, 60)} — тест | Dovtalab`
    const description = clip(q.description || `Тест «${q.title}»: ${questionsLabel(q.questions_count)}.`, 160)
    const setMeta = (html, attr, key, value) => html.replace(
        new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`), `$1${esc(value)}$2`,
    )
    let html = template.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
    html = setMeta(html, 'name', 'description', description)
    html = setMeta(html, 'property', 'og:title', title)
    html = setMeta(html, 'property', 'og:description', description)
    html = setMeta(html, 'property', 'og:url', testsUrl(q))
    html = setMeta(html, 'name', 'twitter:title', title)
    html = setMeta(html, 'name', 'twitter:description', description)
    html = html.replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(testsUrl(q))}">`)
    return html
}

/** Адреса для sitemap: страницы сайта, тесты и все вопросы. Больше SITEMAP_LIMIT — несколько файлов и индекс. */
async function writeSitemaps(quizzes, questionsByQuiz = new Map(), dates = {}) {
    // Дата неизвестна — без lastmod: Google советует не указывать его вместо выдуманного
    const url = (loc, priority) => {
        const date = dates[loc.slice(SITE.length)]?.[1]
        return `  <url><loc>${esc(loc)}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}<priority>${priority}</priority></url>`
    }
    const urls = [
        url(`${SITE}/`, '1.0'), url(`${SITE}/tests/`, '0.9'), url(`${SITE}/privacy`, '0.2'),
        ...quizzes.map((q) => url(testsUrl(q), '0.8')),
        ...quizzes.flatMap((q) => (questionsByQuiz.get(q.hash_code) ?? []).filter((item) => !item.home)
            .map((item) => url(questionUrl(q, item), '0.6'))),
    ]
    const urlset = (list) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${list.join('\n')}
</urlset>
`
    if (urls.length <= SITEMAP_LIMIT) {
        await write('sitemap.xml', urlset(urls))
        return urls.length
    }
    const files = []
    for (let i = 0; i < urls.length; i += SITEMAP_LIMIT) {
        const name = `sitemap-${files.length + 1}.xml`
        await write(name, urlset(urls.slice(i, i + SITEMAP_LIMIT)))
        files.push(name)
    }
    await write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${files.map((f) => `  <sitemap><loc>${SITE}/${f}</loc></sitemap>`).join('\n')}
</sitemapindex>
`)
    return urls.length
}

const robots = () => `User-agent: *
Allow: /
# Кнопка «Пройти тест» создаёт гостевой аккаунт — роботам не нужно
Disallow: /*?guest=

Sitemap: ${SITE}/sitemap.xml
`

// ─── Сборка ───────────────────────────────────────────────────────────────────

async function main() {
    await write('robots.txt', robots())

    // Публичные страницы приложения отдаём с кодом 200, а не через 404.html:
    // /delete-account — ссылка на удаление аккаунта в Google Play, её проверяют автоматически
    const shell = await readFile(path.join(DIST, 'index.html'), 'utf8')
    for (const page of ['privacy', 'delete-account']) await write(`${page}.html`, shell)

    const previous = await fetchState()
    let quizzes = []
    try {
        quizzes = await fetchDetails(await fetchQuizzes())
    } catch (e) {
        console.warn(`[seo] API недоступен (${e.message}) — страницы тестов не сгенерированы`)
        await writeSitemaps([], new Map(), previous ?? {})
        // Даты не теряем: следующая удачная сборка сравнит страницы с ними
        if (previous) await writeState(previous)
        return
    }

    const template = await readFile(path.join(DIST, 'index.html'), 'utf8')
    // Популярные первыми (так отдаёт API) — они же «похожие тесты» на страницах
    const popular = quizzes.slice(0, RELATED + 1)

    await write('tests/index.html', catalogPage(quizzes))

    // Сначала все вопросы всех тестов: дубли ищутся между тестами
    const questionsByQuiz = new Map()
    const failed = new Set()
    await mapLimit(quizzes, CONCURRENCY, async (q) => questionsByQuiz.set(q.hash_code, await fetchQuestions(q, failed)))
    const merged = markDuplicates(quizzes, questionsByQuiz)

    let pages = 0
    await mapLimit(quizzes, CONCURRENCY, async (q) => {
        const questions = questionsByQuiz.get(q.hash_code)
        const related = popular.filter((r) => r.hash_code !== q.hash_code).slice(0, RELATED)
        await write(`tests/${slugOf(q.hash_code)}/index.html`, quizPage(q, related, questions))
        // GitHub Pages отдаёт /quiz/КОД из quiz/КОД.html без редиректа на «/» в конце
        await write(`quiz/${q.hash_code}.html`, spaShell(template, q))
        const lang = quizLang(q, questions)
        for (let i = 0; i < questions.length; i++) {
            if (questions[i].home) continue
            await write(`tests/${slugOf(q.hash_code)}/${questions[i].id}/index.html`, questionPage(q, questions[i], i, questions, lang))
            pages++
        }
    })
    // После страниц /quiz/: им нужна оболочка без текста главной
    await write('index.html', homeShell(template, quizzes))

    const today = new Date().toISOString().slice(0, 10)
    const state = resolveDates(pageFingerprints(quizzes, questionsByQuiz), previous, today, failed)
    await writeState(state)
    const total = await writeSitemaps(quizzes, questionsByQuiz, state)
    const changed = previous ? Object.values(state).filter(([, date]) => date === today).length : null
    console.log(`[seo] даты: ${changed === null ? 'прошлого состояния нет, взяты даты создания тестов' : `новых и изменённых сегодня страниц — ${changed}`}`)
    console.log(`[seo] ${quizzes.length} тестов, ${pages} страниц вопросов (склеено дублей: ${merged}) → dist/tests, dist/quiz; sitemap: ${total} адресов`)
}

// Запуск как скрипт; при импорте (тесты) — только экспортируемые функции
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    main().catch((e) => {
        console.error('[seo] ошибка генерации:', e)
        process.exit(1)
    })
}

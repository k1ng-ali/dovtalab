/**
 * Счётчик визитов со статических страниц: воронка «поиск → вопрос → тест → вход» в админке.
 *
 * Код визита случайный и живёт в памяти вкладки (sessionStorage), без cookie; полчаса без действий —
 * новый визит. Приложение передаёт этот код серверу (src/shared/lib/visit.ts), и тот сам отмечает
 * начало и конец теста и вход. Страницы подключают файл тегом visitTag из scripts/seo-pages.mjs.
 *
 * Любая ошибка глотается: страница работает и без счётчика.
 */
(function () {
  try {
    var KEY = 'dt_visit'
    var IDLE_MS = 30 * 60 * 1000 // столько же в src/shared/lib/visit.ts
    var LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
    // Локальная сборка не должна попадать в настоящую статистику
    var API = LOCAL ? 'http://localhost:8001/api/v1' : 'https://api.dovtalab.app/api/v1'

    var script = document.currentScript
    var root = document.documentElement
    // «compatible;» и «google» — роботы без слова bot (GoogleOther); тот же список в web_analytics_service.py
    var BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless|compatible;|google|externalhit/i
    if (navigator.webdriver || BOT.test(navigator.userAgent)) return
    // Главная для вошедшего или Telegram — это приложение, а не страница сайта (класс ставит homeShell)
    if (root.classList.contains('home-off')) return

    var sourceOf = function (referrer) {
      if (!referrer) return 'direct'
      var host = new URL(referrer).hostname
      if (host === location.hostname) return 'internal'
      if (/(^|\.)google\./.test(host)) return 'google'
      if (/(^|\.)(yandex\.|ya\.ru$)/.test(host)) return 'yandex'
      if (/(^|\.)bing\.com$/.test(host)) return 'bing'
      if (/(^|\.)(t\.me|telegram\.org|org\.telegram\..+)$/.test(host)) return 'telegram'
      return 'other'
    }

    var newId = function () {
      if (crypto.randomUUID) return crypto.randomUUID()
      var bytes = crypto.getRandomValues(new Uint8Array(16))
      bytes[6] = (bytes[6] & 15) | 64
      bytes[8] = (bytes[8] & 63) | 128
      return [].map.call(bytes, function (b, i) {
        return (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + (b + 256).toString(16).slice(1)
      }).join('')
    }

    var currentVisit = function () {
      var visit = JSON.parse(sessionStorage.getItem(KEY) || 'null')
      var now = Date.now()
      if (!visit || !visit.id || now - visit.t > IDLE_MS) visit = { id: newId(), src: sourceOf(document.referrer) }
      visit.t = now
      sessionStorage.setItem(KEY, JSON.stringify(visit))
      return visit
    }

    var send = function (type, result) {
      try {
        var visit = currentVisit()
        var event = { type: type, visit_id: visit.id, source: visit.src, page: script.dataset.page, lang: script.dataset.lang }
        if (script.dataset.quiz) event.quiz = script.dataset.quiz
        if (result) event.result = result
        // Строка уходит как text/plain: без предварительного OPTIONS запрос успевает до перехода на другую страницу
        fetch(API + '/public/events', { method: 'POST', body: JSON.stringify(event), keepalive: true, credentials: 'omit' })
          .catch(function () {})
      } catch (e) { /* без счётчика */ }
    }

    // Ответ на вопрос: событие шлёт скрипт вопроса (PLAY_JS)
    document.addEventListener('dt:answer', function (e) { send('answer', e.detail) })

    // Вкладку, открытую в фоне, считаем, когда её увидели
    var view = function () {
      if (document.visibilityState !== 'visible') return
      document.removeEventListener('visibilitychange', view)
      send('page_view')
    }
    document.addEventListener('visibilitychange', view)
    view()
  } catch (e) { /* без счётчика */ }
})()

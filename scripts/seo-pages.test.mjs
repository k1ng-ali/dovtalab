// Отсев дублей SEO-страниц вопросов. Запуск: node --test scripts/seo-pages.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'

import { duplicateKey, markDuplicates, normText } from './seo-pages.mjs'

const single = (id, text, options, correct) => ({
    id, type: 'single_choice', text,
    options: options.map((o, i) => ({ text: o, correct: i === correct })), pairs: [], answers: [],
})

test('normText: регистр, ё, пунктуация и пробелы', () => {
    assert.equal(normText('  Ёлка, Моддаҳои  мураккаб!'), 'елка моддаҳои мураккаб')
})

test('duplicateKey: важен правильный ответ, неверные варианты — нет', () => {
    const a = single(1, 'Кадом воқеаро номидаанд?', ['Буҳрони Куба', 'X'], 0)
    const b = single(2, 'кадом воқеаро номидаанд', ['Y', 'буҳрони куба', 'Z'], 1)
    const c = single(3, 'Кадом воқеаро номидаанд?', ['Буҳрони Куба', 'X'], 1)
    assert.equal(duplicateKey(a), duplicateKey(b))
    assert.notEqual(duplicateKey(a), duplicateKey(c))
    assert.equal(duplicateKey(single(4, 'Без ответа', ['A'], -1)), null)
    assert.equal(duplicateKey({ id: 5, type: 'input', text: 'O?', answers: ['O2'] }), 'input|o|o2')
})

test('markDuplicates: главный — из первого (популярного) теста, ссылки и alsoIn', () => {
    const q26 = { hash_code: 'QZS+B26', title: 'Биология 2026' }
    const q25 = { hash_code: 'QZS+B25', title: 'Биология 2025' }
    const main = single(10, 'Кадом растанӣ?', ['шафтолу', 'себ'], 0)
    const sameTextOtherAnswer = single(11, 'Кадом растанӣ?', ['шафтолу', 'себ'], 1)
    const dupInside = single(12, 'Кадом растанӣ?', ['шафтолу'], 0)
    const dupOld = single(20, 'Кадом растанӣ?', ['себ', 'шафтолу', 'нок'], 1)
    const byQuiz = new Map([[q26.hash_code, [main, sameTextOtherAnswer, dupInside]], [q25.hash_code, [dupOld]]])

    assert.equal(markDuplicates([q26, q25], byQuiz), 2)
    assert.equal(main.home, undefined)
    assert.equal(sameTextOtherAnswer.home, undefined)
    assert.equal(dupInside.home.item, main)
    assert.equal(dupOld.home.item, main)
    assert.equal(dupOld.home.q, q26)
    assert.deepEqual(main.alsoIn, [q25])
})

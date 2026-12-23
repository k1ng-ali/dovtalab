// v-fit="text" — текст, укороченный многоточием до размеров блока (ширина или max-height).
// Настоящие символы вместо text-overflow: html2canvas его не рисует.
import type { Directive } from 'vue'

function fit(el: HTMLElement, text: string) {
  el.textContent = text
  // Буквы сами на пару пикселей выше строки — лишней считаем высоту больше половины строки
  const spare = parseFloat(getComputedStyle(el).fontSize) / 2
  const overflows = () => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + spare
  let length = text.length
  while (length > 1 && overflows()) {
    length--
    el.textContent = text.slice(0, length).trimEnd() + '…'
  }
}

export const vFit: Directive<HTMLElement, string> = {
  mounted: (el, { value }) => fit(el, value),
  updated: (el, { value, oldValue }) => {
    if (value !== oldValue) fit(el, value)
  },
}

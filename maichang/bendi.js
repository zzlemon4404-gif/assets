'use strict'

const L = Ledger
const s = L.fresh()
const view = 'floor'
const act = Object.create(null)
const $ = selector => document.querySelector(selector)
const all = selector => [...document.querySelectorAll(selector)]
const page = $('#page')
const dlg = $('#dlg')
const task = () => L.active(s)
const arrSum = (items, value) => items.reduce((sum, item) => sum + value(item), 0)
const num = value => value == null ? '—' : new Intl.NumberFormat('zh-CN').format(value)
const dt = value => new Date(value).toLocaleString('zh-CN')
const stamp = value => {
  const date = new Date(value)
  return new Date(date - date.getTimezoneOffset() * 60000).toISOString()
}

const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => entities[character])
const icon = name => name ? `<i data-lucide="${name}"></i>` : ''
const btn = (action, title, glyph, classes = '', value = '', attributes = '') =>
  `<button type="button" class="${classes}" data-do="${action}" data-val="${esc(value)}" ${attributes}>${icon(glyph)}${title}</button>`

let toastTimer
function toast(message) {
  const status = $('#toast')
  clearTimeout(toastTimer)
  status.textContent = message
  status.hidden = false
  toastTimer = setTimeout(() => { status.hidden = true }, 4500)
}

async function guarded(action) {
  try {
    await action()
  } catch (error) {
    console.error(error)
    toast(error.message)
  }
}

const floor = initFloor({standalone: true})
function render() {
  floor.unmount()
  page.innerHTML = `<div class="stack">${floor.view()}</div>`
  floor.mount()
  lucide.createIcons()
}

document.addEventListener('click', event => {
  const button = event.target.closest('button[data-do]')
  if (!button || button.disabled || !act[button.dataset.do]) return
  guarded(() => act[button.dataset.do](button.dataset.val, button))
})

guarded(render)

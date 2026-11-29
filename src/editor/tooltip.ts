import type { Directive } from 'vue'

let tooltipEl: HTMLElement | null = null

function getTooltip(): HTMLElement {
	if (!tooltipEl) {
		tooltipEl = document.createElement('div')
		tooltipEl.className = 'typad-tooltip'
		tooltipEl.style.display = 'none'
		document.body.appendChild(tooltipEl)
	}
	return tooltipEl
}

function show(el: HTMLElement, text: string): void {
	const tip = getTooltip()
	tip.textContent = text
	tip.style.display = 'block'
	const rect = el.getBoundingClientRect()
	tip.style.left = `${Math.round(rect.left + rect.width / 2)}px`
	tip.style.top = `${Math.round(rect.top - 8)}px`
}

function hide(): void {
	if (tooltipEl) {
		tooltipEl.style.display = 'none'
	}
}

/**
 * Shows an instant, fixed-position tooltip on hover/focus.
 * Usage: v-tooltip="'Bold'"
 */
export const vTooltip: Directive<HTMLElement, string> = {
	mounted(el, binding) {
		const showFn = () => show(el, binding.value)
		el.addEventListener('mouseenter', showFn)
		el.addEventListener('mouseleave', hide)
		el.addEventListener('focus', showFn)
		el.addEventListener('blur', hide)
	},
	unmounted(el) {
		hide()
	},
}

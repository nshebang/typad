import type { Extension } from '@codemirror/state'
import { ViewPlugin, type EditorView, type ViewUpdate } from '@codemirror/view'

/** Left padding of `.cm-line` (must match the editor theme). */
const LINE_PADDING_LEFT = 6

/**
 * Parse a comma-separated column list such as `"80"` or `"80,100"` into a
 * sorted list of positive column numbers. Invalid entries are ignored.
 */
export function parseRulerColumns(raw: string): number[] {
	return raw
		.split(',')
		.map((part) => Number.parseInt(part.trim(), 10))
		.filter((column) => Number.isFinite(column) && column > 0)
		.sort((a, b) => a - b)
}

/**
 * Draw a vertical guide line for each column. The lines live inside the
 * scroller so they scroll horizontally together with the text.
 */
export function rulerExtension(columns: number[]): Extension {
	if (columns.length === 0) {
		return []
	}

	return ViewPlugin.fromClass(
		class Ruler {
			private readonly wrap: HTMLDivElement
			private raf = 0

			constructor(private readonly view: EditorView) {
				this.wrap = document.createElement('div')
				this.wrap.className = 'cm-ruler'
				this.wrap.setAttribute('aria-hidden', 'true')
				this.wrap.style.cssText =
					'position:absolute;top:0;left:0;width:0;overflow:visible;pointer-events:none;z-index:2;'
				this.view.scrollDOM.appendChild(this.wrap)
				// Measure after the first layout pass so metrics are non-zero.
				this.raf = requestAnimationFrame(() => this.render())
			}

			private render(): void {
				this.wrap.textContent = ''
				const charWidth = this.view.defaultCharacterWidth
				if (charWidth <= 0) {
					return
				}

				const scrollRect = this.view.scrollDOM.getBoundingClientRect()
				const contentRect = this.view.contentDOM.getBoundingClientRect()
				// Layout offset (unaffected by horizontal scroll): gutter width.
				const gutterWidth = contentRect.left - scrollRect.left + this.view.scrollDOM.scrollLeft
				// Span the whole document so the guides stay visible on every line
				// as the editor scrolls vertically (height:100% would only cover
				// the visible viewport).
				this.wrap.style.height = `${this.view.contentHeight}px`

				for (const column of columns) {
					const line = document.createElement('div')
					line.className = 'cm-ruler__line'
					line.style.cssText =
						'position:absolute;top:0;bottom:0;width:1px;background:var(--typad-accent-border);'
					line.style.left = `${gutterWidth + LINE_PADDING_LEFT + column * charWidth}px`
					this.wrap.appendChild(line)
				}
			}

			update(update: ViewUpdate): void {
				if (update.geometryChanged) {
					this.render()
				}
			}

			destroy(): void {
				cancelAnimationFrame(this.raf)
				this.wrap.remove()
			}
		},
	)
}

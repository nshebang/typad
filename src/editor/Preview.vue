<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { compileTypstToSvg } from './typst'
import { readProjectFiles } from './projectFiles'
import { preferences } from './useEditorStore'
import type { FileKind } from './fileTypes'

const props = defineProps<{
	source: string
	kind: FileKind
	visible: boolean
	directory: string
	mainName: string
}>()

const emit = defineEmits<{
	error: [message: string]
	clear: []
}>()

const svg = ref('')
const html = ref('')
const loading = ref(false)
const error = ref('')
let timer: number | undefined

function messageOf(error: unknown): string {
	return error instanceof Error ? error.message : String(error)
}

function inline(text: string): string {
	return text
		.replace(/`([^`]+)`/g, '<code>$1</code>')
		.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
		.replace(/\*([^*]+)\*/g, '<em>$1</em>')
		.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>')
}

function renderMarkdown(source: string): string {
	const esc = source.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
	let out = ''
	let inList = false
	for (const line of esc.split('\n')) {
		const h = line.match(/^(#{1,6})\s+(.*)$/)
		const ul = line.match(/^[-*]\s+(.*)$/)
		if (h) {
			if (inList) { out += '</ul>'; inList = false }
			out += `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`
		} else if (ul) {
			if (!inList) { out += '<ul>'; inList = true }
			out += `<li>${inline(ul[1])}</li>`
		} else {
			if (inList) { out += '</ul>'; inList = false }
			if (line.trim() === '') { continue }
			out += `<p>${inline(line)}</p>`
		}
	}
	if (inList) { out += '</ul>' }
	return out
}

watch([() => props.source, () => props.visible, () => preferences.livePreview], () => {
	window.clearTimeout(timer)
	svg.value = ''
	html.value = ''
	error.value = ''
	emit('clear')
	if (!props.visible || !preferences.livePreview) {
		return
	}
	if (props.kind === 'markdown') {
		html.value = renderMarkdown(props.source)
		return
	}
	if (props.kind !== 'typ') {
		return
	}
	if (props.source.trim() === '') {
		return
	}
	timer = window.setTimeout(async () => {
		loading.value = true
		error.value = ''
		try {
			const files = await readProjectFiles(props.directory, props.mainName)
			svg.value = await compileTypstToSvg(props.source, files)
		} catch (err) {
			const message = messageOf(err)
			error.value = message
			emit('error', message)
		} finally {
			loading.value = false
		}
	}, preferences.previewDelay)
}, { immediate: true })

onBeforeUnmount(() => window.clearTimeout(timer))
</script>

<template>
	<div v-if="visible" class="preview">
		<div v-if="loading" class="preview__loading">Compiling…</div>
		<div v-else-if="error" class="preview__error">
			<div class="preview__error-title">Compilation failed</div>
			<pre class="preview__error-body">{{ error }}</pre>
		</div>
		<div v-else-if="kind === 'typ' && svg" class="preview__svg" v-html="svg" />
		<div v-else-if="kind === 'markdown' && html" class="preview__md" v-html="html" />
		<div v-else class="preview__empty">Preview</div>
	</div>
</template>

<style scoped>
.preview {
	flex: 1 1 50%;
	min-width: 0;
	overflow: auto;
	background: var(--color-background-darker, var(--color-main-background));
	border-left: none;
}

.preview__loading,
.preview__empty {
	padding: 16px;
	color: var(--color-text-maxcontrast);
	font-size: 13px;
}

.preview__error {
	padding: 16px;
	color: var(--typad-error);
}

.preview__error-title {
	font-weight: 600;
	font-size: 13px;
	margin-bottom: 8px;
}

.preview__error-body {
	margin: 0;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 12px;
	line-height: 1.5;
	white-space: pre-wrap;
	user-select: text;
}

.preview__svg :deep(svg) {
	max-width: 100%;
	height: auto;
	display: block;
	margin: 0 auto;
}

.preview__md {
	padding: 16px 24px;
	color: var(--color-main-text);
	line-height: 1.6;
}

.preview__md :deep(h1),
.preview__md :deep(h2),
.preview__md :deep(h3) {
	margin: 0.6em 0 0.3em;
}

.preview__md :deep(p) {
	margin: 0.4em 0;
}

.preview__md :deep(code) {
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	background: var(--typad-accent-hover);
	padding: 1px 4px;
	border-radius: 4px;
}

.preview__md :deep(a) {
	color: var(--typad-accent-deep);
}
</style>

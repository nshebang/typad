<script setup lang="ts">
import { onMounted, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { errorMessage } from './errors'
import { deleteSystemFont, fetchSystemFonts, uploadSystemFont, type SystemFont } from './fonts'
import { icons } from './icons'
import { reloadBrowserFonts } from './typstBrowser'

const fonts = ref<SystemFont[]>([])
const admin = ref(false)
const busy = ref(false)
const error = ref('')
const fileInput = ref<HTMLInputElement | null>(null)

function formatSize(bytes: number): string {
	if (bytes < 1024) {
		return `${bytes} B`
	}
	if (bytes < 1024 * 1024) {
		return `${(bytes / 1024).toFixed(1)} KB`
	}
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

async function refresh(): Promise<void> {
	try {
		const data = await fetchSystemFonts()
		admin.value = data.admin
		fonts.value = data.fonts
	} catch (e) {
		error.value = errorMessage(e)
	}
}

function pick(): void {
	fileInput.value?.click()
}

async function onFile(event: Event): Promise<void> {
	const input = event.target as HTMLInputElement
	const file = input.files?.[0]
	if (!file) {
		return
	}
	busy.value = true
	error.value = ''
	try {
		const data = await uploadSystemFont(file)
		fonts.value = data.fonts
		reloadBrowserFonts()
	} catch (e) {
		error.value = errorMessage(e)
	} finally {
		busy.value = false
		input.value = ''
	}
}

async function remove(name: string): Promise<void> {
	busy.value = true
	error.value = ''
	try {
		const data = await deleteSystemFont(name)
		fonts.value = data.fonts
		reloadBrowserFonts()
	} catch (e) {
		error.value = errorMessage(e)
	} finally {
		busy.value = false
	}
}

onMounted(() => {
	void refresh()
})
</script>

<template>
	<div class="sysfonts">
		<p class="field__hint">
			Fonts stored on this Nextcloud server and passed to the Typst compiler — they never
			leave your instance.
			<span v-if="!admin">Only administrators can upload or remove fonts.</span>
			<span v-else>Requires <code>.ttf</code> or <code>.otf</code>.</span>
		</p>

		<input
			ref="fileInput"
			type="file"
			accept=".ttf,.otf,font/ttf,font/otf"
			class="sysfonts__file"
			@change="onFile">

		<button v-if="admin"
			class="sysfonts__upload"
			type="button"
			:disabled="busy"
			@click="pick">
			<AppIcon :icon="icons.plus" :size="13" />
			Upload font
		</button>

		<div v-if="error" class="sysfonts__error">
			{{ error }}
		</div>

		<div class="sysfonts__list">
			<div v-if="fonts.length === 0" class="sysfonts__empty">
				No fonts installed yet.
			</div>
			<div v-for="font in fonts" :key="font.name" class="sysfonts__item">
				<span class="sysfonts__name">{{ font.name }}</span>
				<span class="sysfonts__size">{{ formatSize(font.size) }}</span>
				<button
					v-if="admin"
					v-tooltip="'Remove font'"
					class="sysfonts__remove"
					type="button"
					:disabled="busy"
					@click="remove(font.name)">
					<AppIcon :icon="icons.trash" :size="13" />
				</button>
			</div>
		</div>
	</div>
</template>

<style scoped>
.sysfonts {
	display: flex;
	flex-direction: column;
	gap: 12px;
}

.sysfonts__file {
	display: none;
}

.sysfonts__upload {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
	padding: 6px 12px;
	border: none;
	border-radius: 6px;
	background: var(--typad-accent-soft);
	color: var(--typad-accent-deep);
	font-size: 13px;
	font-weight: 600;
	cursor: pointer;
	align-self: flex-start;
	transition: background-color 0.15s ease, opacity 0.15s ease;
}

.sysfonts__upload:hover:not(:disabled) {
	background: var(--typad-accent-hover);
}

.sysfonts__upload:disabled {
	opacity: 0.5;
	cursor: default;
}

.sysfonts__error {
	font-size: 12px;
	color: var(--typad-error);
}

.sysfonts__list {
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.sysfonts__empty {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.sysfonts__item {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 6px 8px;
	border-radius: 6px;
}

.sysfonts__item:hover {
	background: var(--typad-accent-hover);
}

.sysfonts__name {
	flex: 1 1 auto;
	min-width: 0;
	font-size: 13px;
	color: var(--color-main-text);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.sysfonts__size {
	flex: 0 0 auto;
	font-size: 11px;
	color: var(--color-text-maxcontrast);
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}

.sysfonts__remove {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	flex: 0 0 auto;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-text-maxcontrast);
	cursor: pointer;
	transition: background-color 0.15s ease, color 0.15s ease;
}

.sysfonts__remove:hover:not(:disabled) {
	background: rgba(233, 50, 45, 0.12);
	color: var(--typad-error);
}

.sysfonts__remove:disabled {
	opacity: 0.5;
	cursor: default;
}
</style>

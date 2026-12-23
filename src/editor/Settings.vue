<script setup lang="ts">
import { ref } from 'vue'
import AppIcon from './AppIcon.vue'
import { icons } from './icons'
import { TYPAD_LICENSE, TYPST_LICENSE } from './licenses'
import { getNextcloudAccent } from './palette'
import SystemFonts from './SystemFonts.vue'
import { preferences } from './useEditorStore'

const emit = defineEmits<{
	close: []
}>()

type SettingsTab = 'editor' | 'compiler' | 'keys' | 'fonts' | 'about'

const TABS: Array<{ id: SettingsTab; label: string }> = [
	{ id: 'editor', label: 'Editor' },
	{ id: 'compiler', label: 'Compiler' },
	{ id: 'keys', label: 'Key bindings' },
	{ id: 'fonts', label: 'Fonts' },
	{ id: 'about', label: 'About' },
]

const activeTab = ref<SettingsTab>('editor')

function resetAccent(): void {
	preferences.accent = getNextcloudAccent()
}

const KEYBINDINGS: Array<[string, string]> = [
	['Ctrl+S', 'Save'],
	['Ctrl+Shift+S', 'Save as…'],
	['Ctrl+O', 'Open…'],
	['Ctrl+P', 'Search files in current directory'],
	['Ctrl+F', 'Find / replace'],
	['Ctrl+E', 'Quick export (download PDF)'],
	['Ctrl+Shift+E', 'Export PDF as…'],
	['Ctrl+,', 'Settings'],
	['Ctrl+T', 'Toggle preview'],
	['Ctrl+Enter', 'Compile on demand'],
	['Ctrl+W', 'Close tab'],
	['Ctrl++ / Ctrl+- / Ctrl+0', 'Zoom'],
	['Alt+Z', 'Toggle word wrap'],
	['Alt+N', 'Toggle line numbers'],
]

type FontFamily = 'monospace' | 'serif' | 'sans-serif'
const FONT_OPTIONS: Array<{ value: FontFamily; label: string }> = [
	{ value: 'monospace', label: 'Monospace' },
	{ value: 'sans-serif', label: 'Sans-serif' },
	{ value: 'serif', label: 'Serif' },
]

const COMPILE_MODE_OPTIONS: Array<{ value: 'native' | 'browser'; label: string }> = [
	{ value: 'native', label: 'Server-side (native binary)' },
	{ value: 'browser', label: 'Browser-side (WebAssembly)' },
]
</script>

<template>
	<div class="settings-overlay" @click.self="emit('close')">
		<div class="settings" role="dialog" aria-label="Settings">
			<div class="settings__tabs">
				<button
					v-for="tab in TABS"
					:key="tab.id"
					:class="{ 'settings__tab--active': activeTab === tab.id }"
					@click="activeTab = tab.id">
					{{ tab.label }}
				</button>
			</div>

			<div class="settings__body">
				<section v-if="activeTab === 'editor'" class="settings__section">
					<div class="field">
						<span class="field__label">Accent color</span>
						<div class="accent-row">
							<input
								v-model="preferences.accent"
								type="color"
								class="accent-input">
							<span class="accent-value">{{ preferences.accent }}</span>
							<button class="link-btn" type="button" @click="resetAccent">
								Reset to Nextcloud accent
							</button>
						</div>
					</div>

					<label class="switch">
						<input v-model="preferences.lineNumbers" type="checkbox">
						<span class="switch__slider" />
						<span>Line numbers</span>
					</label>

					<label class="switch">
						<input v-model="preferences.wordWrap" type="checkbox">
						<span class="switch__slider" />
						<span>Soft word wrap</span>
					</label>

					<div class="field">
						<span class="field__label">Editor font</span>
						<div class="font-row">
							<button
								v-for="option in FONT_OPTIONS"
								:key="option.value"
								class="font-chip"
								:class="{
									'font-chip--active': preferences.fontFamily === option.value,
								}"
								type="button"
								@click="preferences.fontFamily = option.value">
								{{ option.label }}
							</button>
						</div>
						<span class="field__hint">
							The exact typeface follows your Nextcloud and browser settings.
						</span>
					</div>

					<label class="switch">
						<input v-model="preferences.rulerEnabled" type="checkbox">
						<span class="switch__slider" />
						<span>Column ruler</span>
					</label>

					<div v-if="preferences.rulerEnabled" class="field">
						<label class="field__label" for="ruler-columns">
							Ruler column(s)
						</label>
						<input
							id="ruler-columns"
							v-model="preferences.rulerColumns"
							type="text"
							placeholder="80 or 80,100"
							class="text-input">
						<span class="field__hint">
							Comma-separated character columns, e.g.
							<code>80</code> or <code>80,100</code>.
						</span>
					</div>

					<label class="switch">
						<input v-model="preferences.regexpSearch" type="checkbox">
						<span class="switch__slider" />
						<span>Vim search &amp; replace in Ctrl+F</span>
					</label>

					<div class="field">
						<span class="field__label">Indentation</span>
						<span class="field__hint">
							Tabs (rendered as 4 spaces) — per the project's .editorconfig.
						</span>
					</div>
				</section>

				<section v-else-if="activeTab === 'compiler'" class="settings__section">
					<div class="field">
						<span class="field__label">Compilation mode</span>
						<div class="font-row">
							<button
								v-for="option in COMPILE_MODE_OPTIONS"
								:key="option.value"
								class="font-chip"
								:class="{
									'font-chip--active': preferences.compileMode === option.value,
								}"
								type="button"
								@click="preferences.compileMode = option.value">
								{{ option.label }}
							</button>
						</div>
						<span class="field__hint">
							Server-side compiles with the native Typst binary on your Nextcloud
							server (default). Browser-side compiles with Typst WebAssembly in a
							worker on this device — experimental, without Typst Universe
							packages.
						</span>
					</div>

					<label class="switch">
						<input v-model="preferences.livePreview" type="checkbox">
						<span class="switch__slider" />
						<span>Live realtime preview (.typ)</span>
					</label>

					<div class="field">
						<span class="field__label">Preview compilation delay (ms)</span>
						<input
							v-model.number="preferences.previewDelay"
							type="number"
							min="100"
							max="5000"
							step="50">
					</div>
				</section>

				<section v-else-if="activeTab === 'keys'" class="settings__section">
					<label class="switch">
						<input v-model="preferences.vimMode" type="checkbox">
						<span class="switch__slider" />
						<span>Use Vim mode</span>
					</label>
					<p class="field__hint">
						When enabled, modal editing replaces the <code>Ctrl+…</code> shortcuts.
						<code>:</code> opens the command palette, <code>:w</code> saves,
						<code>:q</code> closes the tab, <code>:s/…/…/g</code> searches &amp;
						replaces. <code>Ctrl+C</code>, <code>Ctrl+V</code> and <code>Ctrl+P</code>
						keep working.
					</p>
					<dl v-if="!preferences.vimMode" class="keys">
						<template v-for="[keys, label] in KEYBINDINGS" :key="keys">
							<dt>{{ label }}</dt>
							<dd>{{ keys }}</dd>
						</template>
					</dl>
				</section>

				<section v-else-if="activeTab === 'fonts'" class="settings__section">
					<SystemFonts />
				</section>

				<section v-else class="settings__section">
					<dl class="about">
						<dt>Typad version</dt>
						<dd>1.1.0</dd>
						<dt>Typst compiler</dt>
						<dd>
							0.15.1 ({{ preferences.compileMode === 'browser' ? 'WebAssembly, browser-side' : 'native, server-side' }})
						</dd>
						<dt>Repository</dt>
						<dd>
							<a
								href="https://github.com/nshebang/typad"
								target="_blank"
								rel="noreferrer">
								github.com/nshebang/typad
							</a>
						</dd>
						<dt>Compiler type</dt>
						<dd>
							{{ preferences.compileMode === 'browser' ? 'Browser WebAssembly (opt-in)' : 'Native server binary' }}
						</dd>
					</dl>
					<p class="field__hint">
						Typad is privacy-focused and does not — and will never — send personal
						information or automated diagnostics to a third-party server. Documents are
						compiled on your own Nextcloud server and only stored there.
					</p>
					<details class="license">
						<summary>Typad — GNU AGPL v3 or later</summary>
						<pre class="license__text">{{ TYPAD_LICENSE }}</pre>
					</details>
					<details class="license">
						<summary>Typst compiler — Apache License 2.0</summary>
						<pre class="license__text">{{ TYPST_LICENSE }}</pre>
					</details>
				</section>
			</div>

			<button
				v-tooltip="'Close (Esc)'"
				class="settings__close"
				@click="emit('close')">
				<AppIcon :icon="icons.close" />
			</button>
		</div>
	</div>
</template>

<style scoped>
.settings-overlay {
	position: fixed;
	inset: 0;
	z-index: 300;
	background: rgba(0, 0, 0, 0.25);
	display: flex;
	align-items: center;
	justify-content: center;
}

.settings {
	position: relative;
	display: flex;
	width: 620px;
	max-width: 92vw;
	height: 460px;
	max-height: 85vh;
	background: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: 12px;
	box-shadow: var(--color-box-shadow);
	overflow: hidden;
}

.settings__tabs {
	display: flex;
	flex-direction: column;
	flex: 0 0 auto;
	width: 160px;
	padding: 10px 8px;
	gap: 2px;
	border-right: 1px solid var(--color-border);
}

.settings__tabs button {
	text-align: left;
	padding: 8px 12px;
	border: none;
	border-radius: 7px;
	background: transparent;
	color: var(--color-main-text);
	font-size: 13px;
	cursor: pointer;
	transition: background-color 0.15s ease, color 0.15s ease;
}

.settings__tabs button:hover {
	background: var(--typad-accent-hover);
}

.settings__tabs .settings__tab--active {
	background: var(--typad-accent-soft);
	color: var(--typad-accent-deep);
}

.settings__body {
	flex: 1 1 auto;
	min-width: 0;
	padding: 20px 24px;
	overflow-y: auto;
	scrollbar-gutter: stable;
}

.settings__section {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.field {
	display: flex;
	flex-direction: column;
	gap: 6px;
}

.field__label {
	font-size: 13px;
	font-weight: 600;
	color: var(--color-main-text);
}

.field__hint {
	margin: 0;
	font-size: 12px;
	color: var(--color-text-maxcontrast);
	line-height: 1.5;
}

.field input[type='number'] {
	padding: 6px 10px;
	border: 1px solid var(--color-border);
	border-radius: 6px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 13px;
	width: 140px;
}

.field input[type='number']:focus-visible {
	outline: 2px solid var(--typad-accent-muted);
	outline-offset: -1px;
}

.field .text-input {
	padding: 6px 10px;
	border: 1px solid var(--color-border);
	border-radius: 6px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 13px;
	width: 180px;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}

.field .text-input:focus-visible {
	outline: 2px solid var(--typad-accent-muted);
	outline-offset: -1px;
}

.field code {
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}

.accent-row {
	display: flex;
	align-items: center;
	gap: 10px;
}

.accent-input {
	width: 40px;
	height: 28px;
	padding: 0;
	border: 1px solid var(--color-border);
	border-radius: 6px;
	background: transparent;
	cursor: pointer;
}

.accent-value {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}

.link-btn {
	padding: 4px 0;
	border: none;
	background: transparent;
	color: var(--typad-accent-deep);
	font-size: 12px;
	cursor: pointer;
}

.link-btn:hover {
	text-decoration: underline;
}

.switch {
	display: flex;
	align-items: center;
	gap: 10px;
	cursor: pointer;
	font-size: 13px;
	color: var(--color-main-text);
	user-select: none;
}

.switch input {
	position: absolute;
	opacity: 0;
	width: 0;
	height: 0;
}

.switch__slider {
	flex: 0 0 auto;
	width: 38px;
	height: 22px;
	border-radius: 11px;
	background: var(--color-border);
	position: relative;
	transition: background-color 0.2s ease;
}

.switch__slider::after {
	content: '';
	position: absolute;
	top: 3px;
	left: 3px;
	width: 16px;
	height: 16px;
	border-radius: 50%;
	background: var(--color-main-background);
	box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
	transition: transform 0.2s ease;
}

.switch input:checked + .switch__slider {
	background: var(--typad-accent);
}

.switch input:checked + .switch__slider::after {
	transform: translateX(16px);
}

.switch input:focus-visible + .switch__slider {
	outline: 2px solid var(--typad-accent-muted);
	outline-offset: 2px;
}

.font-row {
	display: flex;
	gap: 6px;
}

.font-chip {
	padding: 5px 12px;
	border: 1px solid var(--color-border);
	border-radius: 6px;
	background: var(--color-main-background);
	color: var(--color-main-text);
	font-size: 12px;
	cursor: pointer;
	transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}

.font-chip:hover {
	background: var(--typad-accent-hover);
}

.font-chip--active {
	background: var(--typad-accent-soft);
	border-color: var(--typad-accent);
	color: var(--typad-accent-deep);
}

.keys {
	display: grid;
	grid-template-columns: 1fr auto;
	gap: 6px 24px;
	font-size: 13px;
	margin: 0;
}

.keys dt {
	color: var(--color-text-maxcontrast);
}

.keys dd {
	margin: 0;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
}

.about {
	display: grid;
	grid-template-columns: auto 1fr;
	gap: 6px 24px;
	font-size: 13px;
	margin: 0;
}

.about dt {
	color: var(--color-text-maxcontrast);
}

.about dd {
	margin: 0;
	word-break: break-all;
}

.about a {
	color: var(--typad-accent-deep);
}

.license {
	font-size: 12px;
	color: var(--color-text-maxcontrast);
}

.license summary {
	cursor: pointer;
	color: var(--typad-accent-deep);
	font-weight: 600;
	user-select: none;
}

.license__text {
	margin: 8px 0 0;
	padding: 10px 12px;
	max-height: 40vh;
	overflow-y: auto;
	background: var(--color-background-darker, var(--color-main-background));
	border: 1px solid var(--color-border);
	border-radius: 6px;
	font-size: 11px;
	line-height: 1.5;
	color: var(--color-main-text);
	white-space: pre-wrap;
	overflow-wrap: break-word;
}

.settings__close {
	position: absolute;
	top: 10px;
	right: 10px;
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 28px;
	height: 28px;
	border: none;
	border-radius: 6px;
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
	transition: background-color 0.15s ease;
}

.settings__close:hover {
	background: var(--typad-accent-hover);
}
</style>

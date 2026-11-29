<script setup lang="ts">
import AppIcon from './AppIcon.vue'
import { icons } from './icons'

defineProps<{
	messages: string
}>()

defineEmits<{
	close: []
	clear: []
}>()
</script>

<template>
	<div class="console">
		<div class="console__bar">
			<span class="console__title">Compiler console</span>
			<div class="console__actions">
				<button class="console__action" v-tooltip="'Clear'" @click="$emit('clear')">
					<AppIcon :icon="icons.broom" :size="13" />
				</button>
				<button class="console__action" v-tooltip="'Close'" @click="$emit('close')">
					<AppIcon :icon="icons.close" :size="13" />
				</button>
			</div>
		</div>
		<pre class="console__body" tabindex="0"><code>{{ messages }}</code></pre>
	</div>
</template>

<style scoped>
.console {
	display: flex;
	flex-direction: column;
	height: 160px;
	flex: 0 0 auto;
	background: var(--color-main-background);
	border-top: none;
}

.console__bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	height: 28px;
	padding: 0 8px;
}

.console__title {
	font-size: 12px;
	font-weight: 600;
	color: var(--color-text-maxcontrast);
}

.console__actions {
	display: flex;
	gap: 2px;
}

.console__action {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 22px;
	height: 22px;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: var(--color-main-text);
	cursor: pointer;
}

.console__action:hover {
	background: var(--typad-accent-hover);
}

.console__body {
	margin: 0;
	padding: 8px 12px;
	overflow: auto;
	font-family: ui-monospace, 'SF Mono', Menlo, Consolas, monospace;
	font-size: 12px;
	line-height: 1.5;
	color: var(--typad-error);
	white-space: pre-wrap;
	user-select: text;
}
</style>

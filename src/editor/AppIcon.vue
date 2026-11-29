<script setup lang="ts">
import { FontAwesomeIcon } from '@fortawesome/vue-fontawesome'

defineProps<{
	icon: string
	size?: number
}>()
</script>

<template>
	<FontAwesomeIcon
		:icon="['fas', icon]"
		:style="{ width: `${size ?? 16}px`, height: `${size ?? 16}px` }"
		fixed-width
		aria-hidden="true" />
</template>

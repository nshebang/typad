/// <reference types="vite/client" />

declare module 'virtual:typst-font-manifest' {
	const fontNames: string[]
	export default fontNames
}

declare const __TYPAD_WORKER_VERSION__: string | undefined

import { registerFileAction } from '@nextcloud/files'
import type { IFileAction, INode } from '@nextcloud/files'
import { generateUrl } from '@nextcloud/router'
import { normalizeExtension } from './fileTypes'

const OPEN_ICON_SVG = [
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16"',
	' fill="currentColor">',
	'<path d="M19 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h6l2 2h6a2 2 0 0 1 2 2v10a2',
	' 2 0 0 1-2 2z"/>',
	'</svg>',
].join('')

function isTypstFile(node: INode): boolean {
	return node.type === 'file' && normalizeExtension(node.extension) === 'typ'
}

/**
 * Build the Files-app action that opens a .typ file directly in Typad.
 */
function getAction(): IFileAction {
	return {
		id: 'typad-open',
		displayName: () => 'Open in Typad',
		iconSvgInline: () => OPEN_ICON_SVG,
		enabled: (context) => context.nodes.length === 1 && isTypstFile(context.nodes[0]),
		exec: async (context) => {
			const node = context.nodes[0]
			const url = `${generateUrl('/apps/typad/')}?file=${encodeURIComponent(node.path)}`
			window.location.assign(url)
			return null
		},
		order: 10,
	}
}

/**
 * Register a Files-app action so .typ files can be opened directly in Typad.
 * Best effort: a failure here must never break the app itself.
 */
export function registerTypadFileAction(): void {
	try {
		registerFileAction(getAction())
	} catch (error) {
		console.warn('[typad] Could not register the Files action', error)
	}
}

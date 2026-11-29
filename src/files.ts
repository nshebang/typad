/**
 * Loaded in the Nextcloud Files app (via LoadAdditionalScriptsEvent) to make
 * Typad the default handler for .typ and .bib files — double-clicking one
 * opens it in Typad, like a Word document opens in an office suite.
 */
import { DefaultType, registerFileAction } from '@nextcloud/files'
import type { IFileAction, INode } from '@nextcloud/files'
import { generateUrl } from '@nextcloud/router'

const OPEN_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6H6zm7 1.5L18.5 9H13V3.5z"/></svg>`

function isSupported(node: INode): boolean {
	return String(node.type) === 'file' && (node.extension === 'typ' || node.extension === 'bib')
}

function getAction(): IFileAction {
	return {
		id: 'typad-open',
		displayName: () => 'Open in Typad',
		iconSvgInline: () => OPEN_ICON_SVG,
		enabled: (context) => context.nodes.length === 1 && isSupported(context.nodes[0]),
		exec: async (context) => {
			const node = context.nodes[0]
			const url = `${generateUrl('/apps/typad/')}?file=${encodeURIComponent(node.path)}`
			window.location.assign(url)
			return true
		},
		order: 0,
		default: DefaultType.DEFAULT,
	}
}

try {
	registerFileAction(getAction())
} catch (error) {
	console.warn('[typad] could not register the Files action', error)
}

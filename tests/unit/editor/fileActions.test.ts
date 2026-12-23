import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
	registerFileAction: vi.fn(),
	generateUrl: vi.fn((url: string) => url),
}))

vi.mock('@nextcloud/files', () => ({
	registerFileAction: mocks.registerFileAction,
}))

vi.mock('@nextcloud/router', () => ({
	generateUrl: mocks.generateUrl,
}))

import { registerTypadFileAction } from '../../../src/editor/fileActions'

interface TestNode {
	type: string
	extension: string | null
}

function node(extension: string | null, type = 'file'): TestNode {
	return { type, extension }
}

function registeredAction() {
	expect(mocks.registerFileAction).toHaveBeenCalledTimes(1)
	return mocks.registerFileAction.mock.calls[0][0] as {
		id: string
		enabled: (context: { nodes: TestNode[] }) => boolean
	}
}

beforeEach(() => {
	mocks.registerFileAction.mockReset()
})

describe('registerTypadFileAction', () => {
	it('registers the typad-open action', () => {
		registerTypadFileAction()
		expect(registeredAction().id).toBe('typad-open')
	})

	it('enables the action for .typ files (extension with leading dot)', () => {
		registerTypadFileAction()
		const action = registeredAction()
		// INode.extension includes the leading dot ('.typ') — this is the
		// regression test for the file action never rendering.
		expect(action.enabled({ nodes: [node('.typ')] })).toBe(true)
	})

	it('also accepts extensions without a dot and any casing', () => {
		registerTypadFileAction()
		const action = registeredAction()
		expect(action.enabled({ nodes: [node('typ')] })).toBe(true)
		expect(action.enabled({ nodes: [node('.TYP')] })).toBe(true)
	})

	it('does not enable the action for other files or folders', () => {
		registerTypadFileAction()
		const action = registeredAction()
		expect(action.enabled({ nodes: [node('.bib')] })).toBe(false)
		expect(action.enabled({ nodes: [node('.txt')] })).toBe(false)
		expect(action.enabled({ nodes: [node(null)] })).toBe(false)
		expect(action.enabled({ nodes: [node(null, 'folder')] })).toBe(false)
	})

	it('requires exactly one selected node', () => {
		registerTypadFileAction()
		const action = registeredAction()
		expect(action.enabled({ nodes: [] })).toBe(false)
		expect(action.enabled({ nodes: [node('.typ'), node('.typ')] })).toBe(false)
	})
})

import { describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
	registerFileAction: vi.fn(),
	generateUrl: vi.fn((url: string) => url),
}))

vi.mock('@nextcloud/files', () => ({
	registerFileAction: mocks.registerFileAction,
	DefaultType: Object.freeze({ DEFAULT: 'default', HIDDEN: 'hidden' }),
}))

vi.mock('@nextcloud/router', () => ({
	generateUrl: mocks.generateUrl,
}))

// Importing the entry registers the action as a side effect. Capture the
// action at module load: vitest clears mock call history before each test
// (clearMocks defaults to true in vitest 5), so mock.calls cannot be
// asserted on inside the tests.
await import('../../src/files')

interface TestNode {
	type: string
	extension: string | null
}

interface CapturedAction {
	id: string
	default: string
	enabled: (context: { nodes: TestNode[] }) => boolean
}

const action = mocks.registerFileAction.mock.calls[0]?.[0] as CapturedAction | undefined

function node(extension: string | null, type = 'file'): TestNode {
	return { type, extension }
}

describe('files entry file action', () => {
	it('registers typad-open as the default action', () => {
		expect(action).toBeDefined()
		expect(action?.id).toBe('typad-open')
		expect(action?.default).toBe('default')
	})

	it('enables the action for .typ and .bib files (extension with leading dot)', () => {
		// INode.extension includes the leading dot — regression test for the
		// action never rendering in the Files app.
		expect(action?.enabled({ nodes: [node('.typ')] })).toBe(true)
		expect(action?.enabled({ nodes: [node('.bib')] })).toBe(true)
		expect(action?.enabled({ nodes: [node('.TYP')] })).toBe(true)
	})

	it('does not enable the action for other files, folders or multi-selection', () => {
		expect(action?.enabled({ nodes: [node('.txt')] })).toBe(false)
		expect(action?.enabled({ nodes: [node(null)] })).toBe(false)
		expect(action?.enabled({ nodes: [node(null, 'folder')] })).toBe(false)
		expect(action?.enabled({ nodes: [node('.typ'), node('.bib')] })).toBe(false)
	})
})

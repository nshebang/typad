import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
	getDirectoryContents: vi.fn(),
	getFileContents: vi.fn(),
	getRootPath: vi.fn(() => '/remote.php/dav/files/alice/'),
}))

vi.mock('@nextcloud/files/dav', () => ({
	getClient: () => ({
		getDirectoryContents: mocks.getDirectoryContents,
		getFileContents: mocks.getFileContents,
	}),
	getRootPath: mocks.getRootPath,
}))

import { readProjectFiles } from '../../../src/editor/projectFiles'

const DAV_ROOT = '/remote.php/dav/files/alice'

function bytes(text: string): ArrayBuffer {
	return new TextEncoder().encode(text).buffer as ArrayBuffer
}

/**
 * Install path-aware DAV mocks. `listings` maps directory paths (without the
 * DAV root prefix, e.g. '/docs' or '/docs/chapters') to their entries;
 * `contents` maps file paths (same convention) to their text content.
 * Binary reads return the UTF-8 bytes of the text content.
 */
function mockDav(
	listings: Record<string, Array<{ basename: string; type: 'file' | 'directory' }>>,
	contents: Record<string, string> = {},
): void {
	mocks.getDirectoryContents.mockImplementation(async (path: string) => {
		const dir = path.slice(DAV_ROOT.length)
		if (!(dir in listings)) {
			throw new Error(`not found: ${dir}`)
		}
		return listings[dir]
	})
	mocks.getFileContents.mockImplementation(async (path: string, options: { format: string }) => {
		const file = path.slice(DAV_ROOT.length)
		if (!(file in contents)) {
			throw new Error(`unexpected read: ${file}`)
		}
		return options.format === 'binary' ? bytes(contents[file]) : contents[file]
	})
}

beforeEach(() => {
	mocks.getDirectoryContents.mockReset()
	mocks.getFileContents.mockReset()
	mocks.getRootPath.mockReturnValue(`${DAV_ROOT}/`)
})

describe('readProjectFiles', () => {
	it('reads text and binary sibling files, skipping the main file', async () => {
		mockDav(
			{
				'/docs': [
					{ basename: 'refs.bib', type: 'file' },
					{ basename: 'main.typ', type: 'file' },
					{ basename: 'figure.png', type: 'file' },
				],
			},
			{ '/docs/refs.bib': '@book{a}', '/docs/figure.png': 'PNG' },
		)

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(mocks.getDirectoryContents).toHaveBeenCalledWith(
			`${DAV_ROOT}/docs`,
			{ details: false },
		)
		expect(files).toEqual([
			{ name: 'refs.bib', content: '@book{a}', binary: false },
			{ name: 'figure.png', content: 'UE5H', binary: true },
		])
	})

	it('walks subdirectories recursively and returns relative paths', async () => {
		mockDav(
			{
				'/docs': [
					{ basename: 'main.typ', type: 'file' },
					{ basename: 'chapters', type: 'directory' },
					{ basename: 'img', type: 'directory' },
				],
				'/docs/chapters': [
					{ basename: 'one.typ', type: 'file' },
					{ basename: 'deep', type: 'directory' },
				],
				'/docs/chapters/deep': [{ basename: 'two.typ', type: 'file' }],
				'/docs/img': [{ basename: 'pic.png', type: 'file' }],
			},
			{
				'/docs/chapters/one.typ': '= One',
				'/docs/chapters/deep/two.typ': '= Two',
				'/docs/img/pic.png': 'PNG',
			},
		)

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files).toEqual([
			{ name: 'chapters/one.typ', content: '= One', binary: false },
			{ name: 'chapters/deep/two.typ', content: '= Two', binary: false },
			{ name: 'img/pic.png', content: 'UE5H', binary: true },
		])
	})

	it('keeps a main.typ that lives in a subdirectory', async () => {
		mockDav(
			{
				'/docs': [{ basename: 'chapters', type: 'directory' }],
				'/docs/chapters': [{ basename: 'main.typ', type: 'file' }],
			},
			{ '/docs/chapters/main.typ': '= Other main' },
		)

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files).toEqual([
			{ name: 'chapters/main.typ', content: '= Other main', binary: false },
		])
	})

	it('skips hidden files and directories', async () => {
		mockDav(
			{
				'/docs': [
					{ basename: '.git', type: 'directory' },
					{ basename: '.hidden.typ', type: 'file' },
					{ basename: 'visible.typ', type: 'file' },
				],
			},
			{ '/docs/visible.typ': '= Visible' },
		)

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files).toEqual([{ name: 'visible.typ', content: '= Visible', binary: false }])
		expect(mocks.getDirectoryContents).toHaveBeenCalledTimes(1)
	})

	it('classifies extensions case-insensitively', async () => {
		mockDav(
			{ '/docs': [{ basename: 'STYLE.CSL', type: 'file' }] },
			{ '/docs/STYLE.CSL': '<style/>' },
		)

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files).toEqual([{ name: 'STYLE.CSL', content: '<style/>', binary: false }])
	})

	it('skips files that cannot be read', async () => {
		mockDav(
			{
				'/docs': [
					{ basename: 'broken.bib', type: 'file' },
					{ basename: 'ok.bib', type: 'file' },
				],
			},
			{ '/docs/ok.bib': '@misc{a}' },
		)

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files).toEqual([{ name: 'ok.bib', content: '@misc{a}', binary: false }])
	})

	it('skips subdirectories that cannot be listed', async () => {
		mockDav(
			{
				'/docs': [
					{ basename: 'locked', type: 'directory' },
					{ basename: 'ok.typ', type: 'file' },
				],
			},
			{ '/docs/ok.typ': '= OK' },
		)

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files).toEqual([{ name: 'ok.typ', content: '= OK', binary: false }])
	})

	it('stops walking at the maximum depth', async () => {
		// Every directory contains one file and one subdirectory, endlessly.
		mocks.getDirectoryContents.mockImplementation(async (path: string) => {
			const dir = path.slice(DAV_ROOT.length)
			const depth = dir === '/docs' ? 0 : dir.split('/').length - 2
			return [
				{ basename: `f${depth}.typ`, type: 'file' },
				{ basename: 'next', type: 'directory' },
			]
		})
		mocks.getFileContents.mockImplementation(async (path: string) => {
			return `content of ${path.slice(DAV_ROOT.length)}`
		})

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files.length).toBeGreaterThan(0)
		for (const file of files) {
			// Deepest allowed prefix: 10 directory segments.
			expect(file.name.split('/').length).toBeLessThanOrEqual(11)
		}
		expect(files.some((file) => file.name.startsWith('next/'.repeat(11)))).toBe(false)
	})

	it('caps the number of files read', async () => {
		const many = Array.from({ length: 600 }, (_, i) => ({
			basename: `f${i}.typ`,
			type: 'file' as const,
		}))
		mockDav({ '/docs': many })
		mocks.getFileContents.mockImplementation(async () => 'x')

		const files = await readProjectFiles('/docs', 'main.typ')

		expect(files).toHaveLength(500)
	})

	it('returns an empty list when the directory cannot be listed', async () => {
		mocks.getDirectoryContents.mockRejectedValue(new Error('not found'))

		expect(await readProjectFiles('/missing', 'main.typ')).toEqual([])
	})

	it('returns an empty list for an empty directory', async () => {
		mockDav({ '/docs': [] })

		expect(await readProjectFiles('/docs', 'main.typ')).toEqual([])
	})
})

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
 * Install path-aware DAV mocks. `contents` maps file paths (without the DAV
 * root prefix, e.g. '/docs/refs.bib') to their text content. Any read of a
 * path that is not in `contents` throws, so tests catch unexpected requests.
 * Binary reads return the UTF-8 bytes of the text content.
 */
function mockDav(contents: Record<string, string>): void {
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
	it('fetches nothing when the document has no references', async () => {
		mockDav({
			'/docs/refs.bib': '@book{a}',
			'/docs/figure.png': 'PNG',
		})

		const files = await readProjectFiles('= Just text', '/docs', 'main.typ')

		expect(files).toEqual([])
		expect(mocks.getFileContents).not.toHaveBeenCalled()
		expect(mocks.getDirectoryContents).not.toHaveBeenCalled()
	})

	it('reads only the referenced text and binary siblings', async () => {
		mockDav({
			'/docs/refs.bib': '@book{a}',
			'/docs/figure.png': 'PNG',
			'/docs/unrelated.pdf': 'PDF',
		})
		const source = [
			'#bibliography("refs.bib")',
			'#image("figure.png")',
		].join('\n')

		const files = await readProjectFiles(source, '/docs', 'main.typ')

		expect(files).toEqual([
			{ name: 'refs.bib', content: '@book{a}', binary: false },
			{ name: 'figure.png', content: 'UE5H', binary: true },
		])
		expect(mocks.getFileContents).toHaveBeenCalledTimes(2)
		expect(mocks.getDirectoryContents).not.toHaveBeenCalled()
	})

	it('walks imported and included .typ files recursively with relative paths', async () => {
		mockDav({
			'/docs/chapters/one.typ': '#include "deep/two.typ"\n#image("../img/pic.png")',
			'/docs/chapters/deep/two.typ': '= Two\n#read("data.json")',
			'/docs/chapters/deep/data.json': '{}',
			'/docs/img/pic.png': 'PNG',
		})

		const files = await readProjectFiles('#import "chapters/one.typ": *', '/docs', 'main.typ')

		expect(files).toEqual([
			{ name: 'chapters/one.typ', content: '#include "deep/two.typ"\n#image("../img/pic.png")', binary: false },
			{ name: 'chapters/deep/two.typ', content: '= Two\n#read("data.json")', binary: false },
			{ name: 'img/pic.png', content: 'UE5H', binary: true },
			{ name: 'chapters/deep/data.json', content: '{}', binary: false },
		])
	})

	it('resolves root-absolute paths and reads cyclic references once', async () => {
		mockDav({
			'/docs/chapters/a.typ': '#include "b.typ"',
			'/docs/chapters/b.typ': '#include "a.typ"',
		})
		const source = [
			'#include "/chapters/a.typ"',
			'#include "chapters/a.typ"',
			'#include "main.typ"',
		].join('\n')

		const files = await readProjectFiles(source, '/docs', 'main.typ')

		expect(files.map((file) => file.name)).toEqual([
			'chapters/a.typ',
			'chapters/b.typ',
		])
		expect(mocks.getFileContents).toHaveBeenCalledTimes(2)
	})

	it('supports bibliography tuples and style files', async () => {
		mockDav({
			'/docs/a.bib': '@misc{a}',
			'/docs/b.bib': '@misc{b}',
			'/docs/ieee.csl': '<style/>',
		})

		const files = await readProjectFiles(
			'#bibliography(("a.bib", "b.bib"), style: "ieee.csl")',
			'/docs',
			'main.typ',
		)

		expect(files.map((file) => file.name)).toEqual(['a.bib', 'b.bib', 'ieee.csl'])
	})

	it('ignores packages, URLs, parent escapes and unknown extensions', async () => {
		mockDav({ '/docs/ok.png': 'PNG' })
		const source = [
			'#import "@preview/example:0.1.0": *',
			'#image("https://example.com/remote.png")',
			'#image("../outside.png")',
			'#image("font.woff")',
			'#image("ok.png")',
		].join('\n')

		const files = await readProjectFiles(source, '/docs', 'main.typ')

		expect(files).toEqual([{ name: 'ok.png', content: 'UE5H', binary: true }])
		expect(mocks.getFileContents).toHaveBeenCalledTimes(1)
		expect(mocks.getFileContents).toHaveBeenCalledWith(
			`${DAV_ROOT}/docs/ok.png`,
			{ format: 'binary' },
		)
	})

	it('handles data-reading functions and case-insensitive extensions', async () => {
		mockDav({
			'/docs/Data.JSON': '{"a": 1}',
			'/docs/notes.TXT': 'hello',
		})

		const files = await readProjectFiles(
			'#let d = json("Data.JSON")\n#read("notes.TXT")',
			'/docs',
			'main.typ',
		)

		expect(files).toEqual([
			{ name: 'Data.JSON', content: '{"a": 1}', binary: false },
			{ name: 'notes.TXT', content: 'hello', binary: false },
		])
	})

	it('skips missing or unreadable referenced files', async () => {
		mockDav({ '/docs/ok.bib': '@misc{a}' })

		const files = await readProjectFiles(
			'#bibliography("missing.bib")\n#bibliography("ok.bib")',
			'/docs',
			'main.typ',
		)

		expect(files).toEqual([{ name: 'ok.bib', content: '@misc{a}', binary: false }])
	})

	it('caps the number of files read', async () => {
		mocks.getFileContents.mockImplementation(async () => 'x')
		const source = Array.from(
			{ length: 600 },
			(_, i) => `#include "f${i}.typ"`,
		).join('\n')

		const files = await readProjectFiles(source, '/docs', 'main.typ')

		expect(files).toHaveLength(500)
		expect(mocks.getFileContents).toHaveBeenCalledTimes(500)
	})
})

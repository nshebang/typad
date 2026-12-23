import { describe, expect, it } from 'vitest'
import { detectKind, normalizeExtension } from '../../../src/editor/fileTypes'

describe('detectKind', () => {
	it('detects Typst and BibTeX files', () => {
		expect(detectKind('main.typ')).toBe('typ')
		expect(detectKind('references.bib')).toBe('bib')
	})

	it('is case-insensitive for the extension', () => {
		expect(detectKind('MAIN.TYP')).toBe('typ')
		expect(detectKind('Refs.BiB')).toBe('bib')
	})

	it('detects markdown files', () => {
		expect(detectKind('README.md')).toBe('markdown')
		expect(detectKind('notes.markdown')).toBe('markdown')
	})

	it('detects XML-family files', () => {
		expect(detectKind('style.xml')).toBe('xml')
		expect(detectKind('index.html')).toBe('xml')
		expect(detectKind('page.htm')).toBe('xml')
		expect(detectKind('apa.csl')).toBe('xml')
	})

	it('detects CSS files', () => {
		expect(detectKind('theme.css')).toBe('css')
	})

	it('falls back to other for unknown or missing extensions', () => {
		expect(detectKind('notes.txt')).toBe('other')
		expect(detectKind('Makefile')).toBe('other')
		expect(detectKind('')).toBe('other')
	})

	it('uses the last extension of dotted paths', () => {
		expect(detectKind('/docs/paper.v2.typ')).toBe('typ')
		expect(detectKind('archive.typ.bak')).toBe('other')
	})
})

describe('normalizeExtension', () => {
	it('strips the leading dot from INode extensions', () => {
		// INode.extension (via @nextcloud/paths extname) includes the dot
		expect(normalizeExtension('.typ')).toBe('typ')
		expect(normalizeExtension('.bib')).toBe('bib')
	})

	it('accepts extensions without a dot', () => {
		expect(normalizeExtension('typ')).toBe('typ')
	})

	it('lowercases the extension', () => {
		expect(normalizeExtension('.TYP')).toBe('typ')
		expect(normalizeExtension('.BiB')).toBe('bib')
	})

	it('handles null, undefined and empty values', () => {
		expect(normalizeExtension(null)).toBe('')
		expect(normalizeExtension(undefined)).toBe('')
		expect(normalizeExtension('')).toBe('')
	})

	it('handles files without an extension', () => {
		expect(normalizeExtension('.')).toBe('')
	})
})

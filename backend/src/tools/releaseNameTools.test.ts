import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expandApostrophes, fileKind, filterByFileKind, filterByTitle, isVideoFileName, titleMatcher, wantedFilesFor } from './releaseNameTools';

const base = 'La Cosa (1982) (The Thing) (BDRip - 1080p x264 - ITA DTS 5.1 ENG AAC 5.1)';
const names = (results: { name: string }[]) => results.map((r) => r.name);

test('classifies files by extension', () => {
	assert.equal(fileKind(`${base}.mkv`), 'video');
	assert.equal(fileKind('Album - 01 Track.FLAC'), 'audio');
	assert.equal(fileKind('Album.part.r01'), 'archive');
	for (const ext of ['nfo', 'jpg', 'srt', 'mks', 'ac3', 'dts', 'sfv', 'exe']) assert.equal(fileKind(`${base}.${ext}`), 'junk', ext);
	assert.equal(fileKind(`${base}-fanart.jpg`), 'junk');
});

test('a name with no known extension has no kind', () => {
	for (const name of ['Movie.1995.1080p', 'Movie (1995) x264', 'Movie.HDTV']) assert.equal(fileKind(name), undefined, name);
	assert.equal(isVideoFileName('Movie.1995.1080p'), false);
	assert.equal(isVideoFileName('Movie.1995.1080p.MKV'), true);
});

test('a video search keeps videos, archives and names with no extension', () => {
	const results = ['a.mkv', 'a.nfo', 'a-poster.jpg', 'a.srt', 'a.mp3', 'a.rar', 'a.1080p'].map((name) => ({ name }));
	assert.deepEqual(names(filterByFileKind(results, 'video')), ['a.mkv', 'a.rar', 'a.1080p']);
});

test('an audio search keeps audio, archives and names with no extension', () => {
	const results = ['a.flac', 'a.mp3', 'a.cue', 'a.jpg', 'a.mkv', 'a.zip', 'Artist - Album'].map((name) => ({ name }));
	assert.deepEqual(names(filterByFileKind(results, 'audio')), ['a.flac', 'a.mp3', 'a.zip', 'Artist - Album']);
});

test('a search for anything drops junk only', () => {
	const results = ['a.mkv', 'a.flac', 'a.rar', 'a.pdf', 'a.nfo', 'a.jpg', 'a.exe'].map((name) => ({ name }));
	assert.deepEqual(names(filterByFileKind(results, 'any')), ['a.mkv', 'a.flac', 'a.rar', 'a.pdf']);
});

test('the Torznab action and categories tell what files a search wants', () => {
	assert.equal(wantedFilesFor('movie', undefined), 'video');
	assert.equal(wantedFilesFor('tvsearch', '5000,5040'), 'video');
	assert.equal(wantedFilesFor('music', '3000'), 'audio');
	// The action wins over the categories for everything but a plain search
	assert.equal(wantedFilesFor('tvsearch', '3000'), 'video');
	assert.equal(wantedFilesFor('music', '5000'), 'audio');
	assert.equal(wantedFilesFor('search', undefined), 'any');
	assert.equal(wantedFilesFor('search', '5000,5070'), 'video');
	assert.equal(wantedFilesFor('search', '2000'), 'video');
	assert.equal(wantedFilesFor('search', '3000,3040'), 'audio');
	assert.equal(wantedFilesFor('search', '2000,3000'), 'any');
	assert.equal(wantedFilesFor('search', '7000'), 'any');
	assert.equal(wantedFilesFor('search', ''), 'any');
	assert.equal(wantedFilesFor('search', ['5000', '5070']), 'video');
	assert.equal(wantedFilesFor('search', '5000,'), 'video');
});

test('a name must carry every word of the title, however it is spelled', () => {
	const cases: [query: string, name: string, expected: boolean][] = [
		['Backcountry 2015', 'Backcountry.2014.ITA.avi', true],
		['Backcountry 2015', 'Back Country (2015).mkv', true],
		['Backcountry 2015', 'Backcountry2015.avi', true],
		['Backcountry 2015', 'Del.reves.[Inside.Out.2015].(Spanish.English).HDrip.XviD-AC3.by.Klingon.avi', false],
		['Backcountry 2015', 'Some Other Video - July 18, 2015.mp4', false],
		['Doc 2025', 'Doc - 1x02 - ITA.avi', true],
		['Doc 2025', 'Doctor.Who.2025.S01E01.mkv', false],
		['Doc 2025', 'Mad.Docs.2025.mkv', false],
		['Frailty Nessuno e al sicuro 2002', 'Frailty (Nessuno è Al Sicuro) 2002 Italiano.avi', true],
		['Spider-Man No Way Home 2021', 'Spiderman.No.Way.Home.mkv', true],
		['Fast and Furious 2009', 'Fast & Furious (2009).avi', true],
		['Se7en 1995', 'Se7en.1995.mkv', true],
		['1917 2019', '1917.ITA.mkv', true],
		['1917 2019', 'Another.Movie.2019.mkv', false],
		['2012', 'Another.Movie.2009.mkv', false],
		['My Show S01E07', 'My.Show.1x07.avi', true],
		['Глушь 2015', 'Глушь.2015.avi', true],
		['Глушь 2015', 'Another.Movie.2015.avi', false],
		['絕境求生 2015', '[HD]絕境求生國語2015.mkv', true],
		['絕境求生 2015', 'Another.Movie.2015.avi', false],
	];
	for (const [query, name, expected] of cases) assert.equal(titleMatcher(query)(name), expected, `"${query}" on "${name}"`);
});

test('both spellings of an apostrophe carry the title', () => {
	const matches = titleMatcher(expandApostrophes("Ana's Show 2020"));
	for (const name of ["Ana's.Show.mkv", 'Anas Show.mkv', 'Ana s Show.mkv', 'Ana’s Show.mkv']) assert.equal(matches(name), true, name);
	assert.equal(matches('Another Show 2020.mkv'), false);
});

test('a query that is not a plain title matches everything', () => {
	for (const query of ['', '   ', '"My Movie" 2015', 'My Movie NOT trailer']) assert.equal(titleMatcher(query)('whatever.avi'), true, query);
});

test('eD2k files stay under the names that carry the title; other providers are left alone', () => {
	const hash = 'a'.repeat(32);
	const file = (name: string, altNames: string[], provider = 'amule') => ({
		name,
		altNames: altNames.map((alt) => ({ name: alt, sourceCount: 1 })),
		size: 10,
		hash,
		link: `ed2k://|file|${name}|10|${hash}|/`,
		provider,
	});
	const results = [
		file('Other.2015.avi', []),
		file('Other.2015.avi', ['Backcountry.2015.avi', 'Backcountry.ITA.avi']),
		file('Sobrevivir.avi', [], 'hispashare'),
	];
	const all = filterByTitle(results, 'Backcountry 2015', true);
	assert.deepEqual(names(all.kept), ['Backcountry.2015.avi', 'Backcountry.ITA.avi', 'Sobrevivir.avi']);
	assert.deepEqual(all.dropped, [results[0]]);
	assert.deepEqual(names(filterByTitle(results, 'Backcountry 2015', false).kept), ['Backcountry.2015.avi', 'Sobrevivir.avi']);
});

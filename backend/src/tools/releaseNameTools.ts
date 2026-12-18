import { createHash } from 'crypto';
import type { IndexerFeedMediaType } from '../types/IndexerFeedTypes';
import type { MediaSearchResult } from '../types/MediaTypes';
import { buildEd2kLink, parseEd2kLink } from './eD2kTools';
import { torznabCategories } from './torznabTools';

/**
 * Helpers to match eD2k release names against what Sonarr/Radarr/Lidarr ask for. Shared by the Torznab
 * controller (file kind of every search, episode searches), the *arr wanted sync (see services/arrsync) and the
 * provider feeds (see services/indexerfeed).
 */

// 0* absorbs zero-padding (S01E07 == S1E7); \s? allows a split SxxEyy.
const EPISODE_PATTERNS = [/\bs0*(\d+)\s?e0*(\d+)\b/i, /\b0*(\d+)x0*(\d+)\b/i];

/** Normalizes dot/underscore separators so word boundaries hold in release names. */
function normalizeSeparators(name: string): string {
	return name.replace(/[._]/g, ' ');
}

/** True when the release name carries the given season/episode (S01E07, S1E7, 1x07...). */
export function releaseMatchesEpisode(name: string, season: number, ep: number): boolean {
	const normalized = normalizeSeparators(name);
	for (const pattern of EPISODE_PATTERNS) {
		const m = normalized.match(pattern);
		if (m && parseInt(m[1], 10) === season && parseInt(m[2], 10) === ep) {
			return true;
		}
	}
	return false;
}

export function filterByEpisode<T extends { name: string }>(results: T[], season: number, ep: number): T[] {
	return results.filter((r) => releaseMatchesEpisode(r.name, season, ep));
}

/**
 * Feed category of a release nobody classified: an episode marker (S01E07, 1x07) makes it TV, anything else
 * is offered as a movie. The *arr parse the name themselves, so a wrong guess only means the release is
 * served to the app that will ignore it.
 */
export function guessMediaType(name: string): IndexerFeedMediaType {
	const normalized = normalizeSeparators(name);
	return EPISODE_PATTERNS.some((pattern) => pattern.test(normalized)) ? 'tv' : 'movie';
}

const VIDEO_EXTENSIONS = new Set(['mkv', 'mp4', 'avi', 'm4v', 'mov', 'wmv', 'ts', 'm2ts', 'mpg', 'mpeg', 'webm', 'flv', 'ogm', 'divx', 'iso']);
const AUDIO_EXTENSIONS = new Set(['mp3', 'flac', 'm4a', 'm4b', 'aac', 'ogg', 'oga', 'opus', 'wma', 'wav', 'ape', 'wv', 'aiff', 'aif', 'mka', 'dsf', 'dff']);
const ARCHIVE_EXTENSIONS = new Set(['rar', 'zip', '7z', 'tar', 'gz', 'bz2', 'xz']);
/**
 * Files that are never what anyone searches for: the sidecars shared next to a video (artwork, .nfo, subtitles,
 * separate audio tracks, checksums), playlists, and executables (the classic fake "movie.exe" on eD2k). Their names carry the release
 * title, so they match a search as well as the video itself.
 */
const JUNK_EXTENSIONS = new Set([
	...['nfo', 'txt', 'log', 'url', 'lnk', 'ini', 'db'],
	...['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'tbn', 'ico'],
	...['srt', 'sub', 'idx', 'ass', 'ssa', 'vtt', 'smi', 'sup', 'mks'],
	...['ac3', 'eac3', 'dts', 'dtshd'],
	...['sfv', 'md5', 'sha1', 'sha256', 'par2', 'torrent'],
	...['m3u', 'm3u8', 'pls', 'cue'],
	...['exe', 'com', 'bat', 'cmd', 'scr', 'pif', 'vbs', 'msi'],
]);

export type FileKind = 'video' | 'audio' | 'archive' | 'junk';

/**
 * What the file name's extension says the file is, or undefined when it has no extension this module knows:
 * release names such as "Movie.1995.1080p" end in a dot-separated token that is not an extension at all.
 */
export function fileKind(name: string): FileKind | undefined {
	if (!name.includes('.')) return undefined;
	const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
	if (VIDEO_EXTENSIONS.has(ext)) return 'video';
	if (AUDIO_EXTENSIONS.has(ext)) return 'audio';
	if (ARCHIVE_EXTENSIONS.has(ext) || /^r\d{2}$/.test(ext)) return 'archive';
	if (JUNK_EXTENSIONS.has(ext)) return 'junk';
	return undefined;
}

/**
 * True when the file name has a video container extension: what Sonarr/Radarr import as is. Stricter than
 * filterByFileKind(…, 'video'), which also keeps archives and names with no known extension.
 */
export function isVideoFileName(name: string): boolean {
	return fileKind(name) === 'video';
}

/** What a search asks for: video for Sonarr/Radarr, audio for Lidarr, anything but junk when unknown (see wantedFilesFor). */
export type WantedFiles = 'video' | 'audio' | 'any';

/**
 * What a Torznab request wants (see WantedFiles): video for a movie or TV search, audio for a music search. A plain
 * search names no app, but Sonarr sends some of its own as one (anime absolute numbers, specials), so it is told by
 * its categories (`cat`, e.g. "5000,5070"): all of them movie (2xxx) or TV (5xxx) is video, all audio (3xxx) is audio,
 * anything else (none, a mix, books...) is any. The Torznab controller passes the action already read from the
 * categories (see torznabAction), so the plain searches that reach this from there have none or mixed ones.
 */
export function wantedFilesFor(t: unknown, cat: unknown): WantedFiles {
	if (t === 'music') return 'audio';
	if (t !== 'search') return 'video';
	const cats = torznabCategories(cat).map((c) => Math.floor(Number(c) / 1000));
	if (cats.length === 0) return 'any';
	if (cats.every((c) => c === 2 || c === 5)) return 'video';
	if (cats.every((c) => c === 3)) return 'audio';
	return 'any';
}

/**
 * Keeps the results whose file can be what the search wants (see WantedFiles). A name with no known extension is
 * kept: nothing says it is the wrong kind. Archives are kept by every search: albums on eD2k are often shared only
 * as one archive, and an unpacker next to the *arr (e.g. Unpackerr) makes them importable.
 */
export function filterByFileKind<T extends { name: string }>(results: T[], wanted: WantedFiles): T[] {
	return results.filter((r) => {
		const kind = fileKind(r.name);
		if (kind === undefined || kind === 'archive') return true;
		return wanted === 'any' ? kind !== 'junk' : kind === wanted;
	});
}

/** True when the release name carries the given year as a standalone token (e.g. "Movie (1995)", "Movie.1995.1080p"). */
export function releaseMatchesYear(name: string, year: number): boolean {
	return new RegExp(`(^|[^0-9])${year}([^0-9]|$)`).test(normalizeSeparators(name));
}

/**
 * Releases often drop apostrophes (e.g. "Ana's Show" -> "Anas Show"), so the query is widened to
 * match both spellings.
 */
export function expandApostrophes(query: string): string {
	const stripped = query.replace(/['’]/g, '');
	return stripped === query || stripped.trim() === '' ? query : `${query} OR ${stripped}`;
}

/** A result as one release per name it is shared under (see MediaSearchResult.altNames); the first is the result itself. */
export function releasesByName<T extends MediaSearchResult>(result: T): (T & { guid?: string })[] {
	const link = result.link ? parseEd2kLink(result.link) : null;
	if (!link || !result.altNames) return [result];
	const others = result.altNames.map(({ name }) => ({
		...result,
		name,
		// The link carries the name: a grab of this release downloads the file under it
		link: buildEd2kLink(name, link.size, link.hash),
		// The same on every search; the first name keeps the hash as its guid
		guid: `${result.hash}-${createHash('sha1').update(name).digest('hex').slice(0, 8)}`,
	}));
	return [result, ...others];
}

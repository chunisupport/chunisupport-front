import type { EntityTable } from 'dexie'
import { type CacheDB, CLIENT_CACHE_SCHEMA_VERSION } from '../lib/db/cacheSchema'
import { getCacheDB } from '../lib/db/getCacheDB'
import type { SongDTO, WorldsendSongDTO } from '../types/api'

type SongCacheKind = 'songs' | 'worldsendSongs'

type SongDataByKind = {
  songs: SongDTO
  worldsendSongs: WorldsendSongDTO
}

/** 楽曲キャッシュを最後に一括無効化した世代 */
let songCacheGeneration = 0

/**
 * 非同期取得開始時点の楽曲キャッシュ世代を返す。
 *
 * @returns 現在の楽曲キャッシュ世代。
 */
export const getSongCacheGeneration = (): number => songCacheGeneration

/** 古い応答が後から IndexedDB に保存されることを防ぐ。 */
export const invalidateSongCacheWrites = (): void => {
  songCacheGeneration += 1
}

/** 種別ごとに IndexedDB へ保存する楽曲1件 */
type CachedSongOf<TKind extends SongCacheKind> = {
  id: string
  sortOrder: number
  data: SongDataByKind[TKind]
}

/** 種別ごとに、キャッシュを使うために真偽値で保存されている必要がある楽曲フラグ */
const REQUIRED_SONG_FLAGS = {
  songs: ['unlock_required'],
  worldsendSongs: ['is_new', 'unlock_required'],
} as const satisfies { [TKind in SongCacheKind]: readonly (keyof SongDataByKind[TKind])[] }

/**
 * 種別に対応する楽曲キャッシュのテーブルを返す。
 *
 * @param db - フロントエンドキャッシュ用 IndexedDB。
 * @param kind - キャッシュ種別。
 * @returns 種別に対応するテーブル。
 */
const getSongTable = <TKind extends SongCacheKind>(
  db: CacheDB,
  kind: TKind
): EntityTable<CachedSongOf<TKind>, 'id'> =>
  // CacheDB の各テーブルは CachedSongOf<'songs' | 'worldsendSongs'> と同じ形だが、総称型では対応を推論できない。
  db[kind] as unknown as EntityTable<CachedSongOf<TKind>, 'id'>

/**
 * 保存済み楽曲キャッシュが現行の楽曲DTOとして使えるか判定する。
 * 配列順の復元に使う順序情報、必須フラグ、名前フォルダコードがすべて揃っている必要がある。
 *
 * @param kind - 判定対象のキャッシュ種別。
 * @param cachedSongs - IndexedDB から読み込んだ楽曲キャッシュ。
 * @returns 1件以上あり、すべての楽曲が現行形式の場合は true。
 */
const isUsableSongCache = <TKind extends SongCacheKind>(
  kind: TKind,
  cachedSongs: readonly CachedSongOf<TKind>[]
): boolean =>
  cachedSongs.length > 0 &&
  cachedSongs.every(
    (song) =>
      Number.isInteger(song.sortOrder) &&
      typeof song.data.name_folder_code === 'string' &&
      (REQUIRED_SONG_FLAGS[kind] as readonly (keyof SongDataByKind[TKind])[]).every(
        (flag) => typeof song.data[flag] === 'boolean'
      )
  )

/**
 * 楽曲キャッシュのメタデータが現行スキーマと楽曲データの変更世代に一致するか判定する。
 *
 * @param kind - 判定対象のキャッシュ種別。
 * @param songsRevision - API の楽曲データの変更世代。
 * @returns キャッシュが利用可能な場合は true。
 */
const hasValidSongMetadata = async (
  kind: SongCacheKind,
  songsRevision: number
): Promise<boolean> => {
  const db = await getCacheDB()
  const metadata = await db.cacheMetadata.get(kind)
  return (
    metadata?.schemaVersion === CLIENT_CACHE_SCHEMA_VERSION &&
    metadata.songsRevision === songsRevision
  )
}

/**
 * 通常楽曲キャッシュが指定した変更世代でまだ保存されているか、メタデータだけで確認する。
 *
 * @param songsRevision - 先に読み込んだ一覧の変更世代。
 * @returns 削除や異なる世代への入れ替えがない場合は true。
 */
export const hasCachedSongsRevision = (songsRevision: number): Promise<boolean> =>
  hasValidSongMetadata('songs', songsRevision)

/**
 * 先行表示と鮮度判定のため、楽曲一覧とその変更世代を同じ時点のデータとして読み込む。
 *
 * @param kind - 読み込むキャッシュ種別。
 * @returns スキーマが有効な楽曲一覧と変更世代。利用できない場合は null。
 */
const readSongCacheSnapshot = async <TKind extends SongCacheKind>(
  kind: TKind
): Promise<{ songs: SongDataByKind[TKind][]; revision: number | undefined } | null> => {
  const db = await getCacheDB()
  const table = getSongTable(db, kind)
  return db.transaction('r', db.cacheMetadata, table, async () => {
    const metadata = await db.cacheMetadata.get(kind)
    if (metadata?.schemaVersion !== CLIENT_CACHE_SCHEMA_VERSION) return null

    const cachedSongs = await table.toArray()
    if (!isUsableSongCache(kind, cachedSongs)) return null

    return {
      songs: cachedSongs
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .map((song) => song.data),
      revision: metadata.songsRevision,
    }
  })
}

/**
 * 先行表示と鮮度判定のため、通常楽曲一覧とその変更世代を同じ時点のデータとして読み込む。
 *
 * @returns スキーマが有効な通常楽曲一覧と変更世代。利用できない場合は null。
 */
export const readCachedSongsSnapshot = (): Promise<{
  songs: SongDTO[]
  revision: number | undefined
} | null> => readSongCacheSnapshot('songs')

/**
 * 鮮度確認と並行して読めるよう、WORLD'S END 楽曲一覧とその変更世代を同じ時点のデータとして読み込む。
 *
 * @returns スキーマが有効な WORLD'S END 楽曲一覧と変更世代。利用できない場合は null。
 */
export const readCachedWorldsendSongsSnapshot = (): Promise<{
  songs: WorldsendSongDTO[]
  revision: number | undefined
} | null> => readSongCacheSnapshot('worldsendSongs')

/**
 * 楽曲一覧キャッシュを store 単位で入れ替える。
 *
 * @param kind - 保存対象の楽曲キャッシュ種別。
 * @param songs - 保存する楽曲一覧。
 * @param songsRevision - 一覧取得前の楽曲データの変更世代。未確認なら undefined。
 * @param expectedGeneration - 一覧取得開始時点の楽曲キャッシュ世代。
 * @returns 保存完了後に解決される Promise。
 */
const replaceSongCache = async <TKind extends SongCacheKind>(
  kind: TKind,
  songs: SongDataByKind[TKind][],
  songsRevision: number | undefined,
  expectedGeneration: number
): Promise<void> => {
  if (expectedGeneration !== songCacheGeneration) {
    return
  }

  const db = await getCacheDB()
  const table = getSongTable(db, kind)
  const now = new Date().toISOString()

  await db.transaction('rw', table, db.cacheMetadata, async () => {
    if (expectedGeneration !== songCacheGeneration) {
      return
    }

    await table.clear()
    await table.bulkPut(
      songs.map(
        (song, index): CachedSongOf<TKind> => ({ id: song.id, sortOrder: index, data: song })
      )
    )
    await db.cacheMetadata.put({
      key: kind,
      schemaVersion: CLIENT_CACHE_SCHEMA_VERSION,
      songsRevision,
      fetchedAt: now,
    })
  })
}

/**
 * 通常楽曲一覧キャッシュを保存する。
 *
 * @param songs - 保存する通常楽曲一覧。
 * @param songsRevision - 一覧取得前の楽曲データの変更世代。未確認なら undefined。
 * @param expectedGeneration - 一覧取得開始時点の楽曲キャッシュ世代。
 * @returns 保存完了後に解決される Promise。
 */
export const replaceCachedSongs = (
  songs: SongDTO[],
  songsRevision: number | undefined,
  expectedGeneration: number = songCacheGeneration
): Promise<void> => replaceSongCache('songs', songs, songsRevision, expectedGeneration)

/**
 * WORLD'S END 楽曲一覧キャッシュを保存する。
 *
 * @param songs - 保存する WORLD'S END 楽曲一覧。
 * @param songsRevision - API から取得した楽曲データの変更世代。
 * @param expectedGeneration - 一覧取得開始時点の楽曲キャッシュ世代。
 * @returns 保存完了後に解決される Promise。
 */
export const replaceCachedWorldsendSongs = (
  songs: WorldsendSongDTO[],
  songsRevision: number,
  expectedGeneration: number = songCacheGeneration
): Promise<void> => replaceSongCache('worldsendSongs', songs, songsRevision, expectedGeneration)

/**
 * 共通の楽曲データの変更世代に紐づく通常楽曲・WORLD'S END楽曲キャッシュをすべて削除する。
 *
 * @returns キャッシュ削除完了後に解決される Promise。
 */
export const clearCachedSongData = async (): Promise<void> => {
  invalidateSongCacheWrites()

  const db = await getCacheDB()
  await db.transaction('rw', db.songs, db.worldsendSongs, db.cacheMetadata, async () => {
    await Promise.all([
      db.songs.clear(),
      db.worldsendSongs.clear(),
      db.cacheMetadata.delete('songs'),
      db.cacheMetadata.delete('worldsendSongs'),
    ])
  })
}

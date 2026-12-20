import { fetchAllSongs } from '../../api/songs'
import { fetchSongsUpdatedAt } from '../../queries/masterData'
import {
  getSongCacheGeneration,
  hasCachedSongsRevision,
  readCachedSongsSnapshot,
  replaceCachedSongs,
} from '../../repositories/songCacheRepository'
import type { SongDTO } from '../../types/api'

type AllSongsResponse = { songs: SongDTO[] }

/** 通常楽曲一覧と、その一覧が反映済みであることを確認できたリビジョン。 */
type AllSongsWithRevision = AllSongsResponse & {
  /** 一覧の取得前に確認したリビジョン。一覧との対応を確認できない場合は undefined。 */
  revision: number | undefined
}

/** 通常楽曲取得時の IndexedDB キャッシュ利用方法 */
type FetchAllSongsWithCacheOptions = {
  /** 最新状態の確認前のキャッシュを先行表示する通知。強制取得時は呼び出さない。 */
  onCached?: (response: AllSongsResponse) => void
  /** IndexedDB の既存キャッシュを参照せず API から再取得するか */
  forceRefresh?: boolean
}

/**
 * 通常楽曲一覧を取得し、任意の通知先にはキャッシュを最新状態の確認より先に渡す。
 * 保存済み一覧は一度だけ読み、API と現在のメタデータのリビジョンが一致すれば再利用する。キャッシュがない場合はリビジョンと一覧を並列取得する。
 *
 * @param options - キャッシュ利用方法。
 * @returns キャッシュ、または API から取得した通常楽曲一覧と、一覧が反映済みのリビジョン。
 */
export const fetchAllSongsWithCache = async (
  options: FetchAllSongsWithCacheOptions = {}
): Promise<AllSongsWithRevision> => {
  const cacheGeneration = getSongCacheGeneration()
  // 拒否を直ちに処理し、IndexedDB 読み込み中の未処理 rejection を防ぐ。
  let confirmedRevision: number | undefined
  const songsCacheStateRequest = fetchSongsUpdatedAt()
    .then((response) => {
      confirmedRevision = response.revision
      return response
    })
    .catch(() => undefined)
  const cachedSongs = options.forceRefresh
    ? null
    : await readCachedSongsSnapshot().catch(() => null)
  if (cachedSongs && cacheGeneration === getSongCacheGeneration()) {
    options.onCached?.({ songs: cachedSongs.songs })
  }

  // キャッシュがなければ最新状態の確認を待たずに本体を取得する。
  const revisionBeforeFetch = confirmedRevision
  const songsRequest = cachedSongs ? undefined : fetchAllSongs()
  const [songsCacheState, initialResponse] = await Promise.all([
    songsCacheStateRequest,
    songsRequest,
  ])
  if (
    cachedSongs &&
    songsCacheState &&
    cachedSongs.revision === songsCacheState.revision &&
    (await hasCachedSongsRevision(songsCacheState.revision).catch(() => false)) &&
    cacheGeneration === getSongCacheGeneration()
  ) {
    return { songs: cachedSongs.songs, revision: songsCacheState.revision }
  }

  const response = initialResponse ?? (await fetchAllSongs())
  // 並列取得では一覧より後のリビジョンを結び付けない。未確認として扱い、次回再検証する。
  const revision = songsRequest ? revisionBeforeFetch : songsCacheState?.revision
  if (songsCacheState) {
    try {
      await replaceCachedSongs(response.songs, revision, cacheGeneration)
    } catch {
      // IndexedDB への保存失敗は画面表示を止めない。
    }
  }
  return { songs: response.songs, revision }
}

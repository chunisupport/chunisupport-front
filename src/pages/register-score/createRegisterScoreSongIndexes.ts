import { type Accessor, createMemo } from 'solid-js'
import type { SongsQueryResource } from '../../stores/songsData'
import type { SongDTO, WorldsendSongDTO } from '../../types/api'
import { indexSongsByOfficialIdx } from './registerScoreResolvers'

/** 索引の作成に使う楽曲マスタの取得状態 */
type SongMasterResource<T> = Pick<SongsQueryResource<{ songs: T[] }>, 'error' | 'latest'>

/** 索引の作成元となる通常楽曲とWORLD'S END楽曲のマスタ */
type RegisterScoreSongMasters = {
  songsResponse: SongMasterResource<SongDTO>
  worldsendSongsResponse: SongMasterResource<WorldsendSongDTO>
}

/** 更新差分の楽曲を公式IDで引くための索引 */
export type RegisterScoreSongIndexes = {
  /** 通常楽曲の索引。未取得または取得失敗時は空 */
  standardSongsByIdx: Accessor<ReadonlyMap<string, SongDTO>>
  /** WORLD'S END楽曲の索引。未取得または取得失敗時は空 */
  worldsendSongsByIdx: Accessor<ReadonlyMap<string, WorldsendSongDTO>>
}

/**
 * 1種別分の楽曲マスタの索引を作る。
 * マスタの取得状態は通信の開始・終了でも通知されるため、楽曲配列が変わったときだけ索引を作り直す。
 *
 * @param resource - 楽曲マスタの取得状態。
 * @returns 公式IDで楽曲を引ける索引。
 */
const createSongIndex = <T extends { official_idx?: string }>(
  resource: SongMasterResource<T>
): Accessor<ReadonlyMap<string, T>> => {
  const songs = createMemo(() => (resource.error ? undefined : resource.latest?.songs))
  return createMemo(() => indexSongsByOfficialIdx(songs() ?? []))
}

/**
 * 更新差分の表示で共有する、通常楽曲とWORLD'S END楽曲の索引を作る。
 * 表示する更新を切り替えても作り直さないよう、更新ごとの表示より外側で1回だけ呼び出す。
 *
 * @param masters - 共有楽曲データの取得状態。
 * @returns 種別ごとの索引。
 */
export const createRegisterScoreSongIndexes = (
  masters: RegisterScoreSongMasters
): RegisterScoreSongIndexes => ({
  standardSongsByIdx: createSongIndex(masters.songsResponse),
  worldsendSongsByIdx: createSongIndex(masters.worldsendSongsResponse),
})

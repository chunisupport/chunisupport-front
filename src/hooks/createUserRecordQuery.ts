import { createQuery } from '@tanstack/solid-query'
import type { Accessor } from 'solid-js'
import { songsUpdatedAtQueryOptions } from '../queries/masterData'
import { userRecordQueryOptions } from '../queries/users'

/** 全楽曲レコードqueryに上書きできる再取得設定。 */
export type UserRecordQueryRefreshOptions = {
  /** タブへ戻ったときに再取得するか。 */
  refetchOnWindowFocus?: boolean
  /** 通信が回復したときに再取得するか。 */
  refetchOnReconnect?: boolean
}

/**
 * 楽曲マスタのリビジョンを確認してから、ユーザーの全楽曲レコードを取得する。
 * リビジョンをキーに含めるため、楽曲マスタの更新前に取得したレコードを更新後のマスタと組み合わせない。
 * リビジョンの確認中もレコードの読み込み中として扱い、確認に失敗してもレコードは取得する。
 * リビジョンが変わった場合は、取り直すまでレコードを未取得として扱う。
 *
 * @param username - 対象ユーザー名。取得不要ならnull。
 * @param refreshOptions - 画面ごとに上書きする再取得設定。
 * @returns 全楽曲レコードのデータと取得状態。
 */
export const createUserRecordQuery = (
  username: Accessor<string | null>,
  refreshOptions?: UserRecordQueryRefreshOptions
) => {
  // リビジョンが変わるとレコードも取り直すため、画面の再取得設定をリビジョンの確認にも揃える。
  const songsUpdatedAt = createQuery(() => ({
    ...songsUpdatedAtQueryOptions(),
    ...refreshOptions,
    enabled: Boolean(username()),
  }))
  /**
   * レコードのキーに含める楽曲マスタのリビジョンを返す。
   * 再確認に失敗した場合は、保持している前回のリビジョンを使わず null にする。
   * @returns リビジョン。確認中は undefined、確認に失敗した場合は null。
   */
  const songsRevision = (): number | null | undefined => {
    if (songsUpdatedAt.isPending) return undefined
    if (songsUpdatedAt.isError) return null
    return songsUpdatedAt.data?.revision ?? null
  }
  const records = createQuery(() => ({
    ...userRecordQueryOptions(username(), songsRevision()),
    ...refreshOptions,
  }))
  /**
   * 取得対象のユーザーがいて、楽曲マスタのリビジョンを確認中か判定する。
   * @returns リビジョンの確認待ちでレコードを取得できない間は true。
   */
  const isResolvingSongsRevision = (): boolean =>
    Boolean(username()) && songsRevision() === undefined

  return {
    /** @returns 現在のリビジョンで取得済みの全楽曲レコード。 */
    get data() {
      return records.data
    },
    /** @returns レコード取得のエラー。 */
    get error() {
      return records.error
    },
    /** @returns レコードを取得済みなら true。 */
    get isSuccess() {
      return records.isSuccess
    },
    /** @returns レコード取得に失敗したら true。 */
    get isError() {
      return records.isError
    },
    /** @returns レコードをまだ取得していなければ true。 */
    get isPending() {
      return records.isPending
    },
    /** @returns リビジョンの確認中、またはレコードの初回取得中なら true。 */
    get isLoading() {
      return records.isLoading || isResolvingSongsRevision()
    },
  }
}

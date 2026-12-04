import { createQuery, type QueryKey, skipToken, useQueryClient } from '@tanstack/solid-query'
import { type Accessor, createMemo, createSignal, onCleanup } from 'solid-js'
import { waitForQueryNotifications } from '../../../lib/queryClient'
import { isPlayerNotLinkedApiError } from '../../../utils/apiError'
import { toUserFriendlyErrorMessage } from '../../../utils/errorMessage'

/** 設定を取得・保存する対象のユーザーと楽曲。 */
export type SongSettingSource = {
  username: string
  songId: string
}

type SettingResult<T> = {
  source: SongSettingSource
  value: T | undefined
  error: string | undefined
  /** プレイヤーデータ未連携で設定を取得できなかった場合は true */
  playerNotLinked?: boolean
}

type Options<T> = {
  username: Accessor<string | undefined>
  songId: Accessor<string>
  /** 対象のユーザーと楽曲ごとに設定を分けるqueryキー。 */
  queryKey: (source: SongSettingSource) => QueryKey
  load: (source: SongSettingSource) => Promise<T>
  save: (current: T, next: T, source: SongSettingSource) => Promise<void>
  loadError: string
  saveError: string
}

/** 未ログインで取得しない間のqueryキー。 */
const SIGNED_OUT_SETTING_QUERY_KEY = ['song-detail-setting', 'signed-out'] as const

/**
 * 2つの対象が同じユーザーと楽曲を指すか判定する。
 * queryのデータはstoreのプロキシになるため、参照ではなく値で比べる。
 *
 * @param left - 比較する対象。
 * @param right - 比較する対象。
 * @returns 同じユーザーと楽曲を指す場合は true。
 */
const isSameSource = (
  left: SongSettingSource | null | undefined,
  right: SongSettingSource | null | undefined
): boolean =>
  Boolean(left && right && left.username === right.username && left.songId === right.songId)

/**
 * 楽曲とユーザーに対応する設定を取得し、保存成功後に更新する。
 * プレイヤーデータ未連携はエラー表示せず、操作不可の状態として返す。
 *
 * @param options - 対象ユーザーと楽曲、queryキー、取得・保存処理、エラー文言。
 * @returns 設定値、操作可否、処理状態、未連携状態、エラー、および保存関数。
 */
export const createSongDetailSetting = <T>(options: Options<T>) => {
  const source = createMemo(() => {
    const username = options.username()
    return username ? { username, songId: options.songId() } : null
  })
  const [saving, setSaving] = createSignal(false)
  const [saveError, setSaveError] = createSignal<{ source: SongSettingSource; message: string }>()
  let active = true
  onCleanup(() => {
    active = false
  })
  /**
   * 設定を取得し、未連携と取得失敗を結果の種類に変換する。
   * @param currentSource - 取得対象のユーザーと楽曲。
   * @returns 取得した設定値、または未連携・取得失敗を表す結果。
   */
  const loadSetting = async (currentSource: SongSettingSource): Promise<SettingResult<T>> => {
    try {
      return { source: currentSource, value: await options.load(currentSource), error: undefined }
    } catch (error) {
      if (isPlayerNotLinkedApiError(error)) {
        return {
          source: currentSource,
          value: undefined,
          error: undefined,
          playerNotLinked: true,
        }
      }
      return {
        source: currentSource,
        value: undefined,
        error: toUserFriendlyErrorMessage(error, options.loadError),
      }
    }
  }
  const queryClient = useQueryClient()
  const setting = createQuery(() => {
    const currentSource = source()
    return {
      queryKey: currentSource ? options.queryKey(currentSource) : SIGNED_OUT_SETTING_QUERY_KEY,
      queryFn: currentSource ? () => loadSetting(currentSource) : skipToken,
      gcTime: 0,
      refetchOnWindowFocus: false,
    }
  })
  const currentSetting = () => {
    const current = setting.data
    return isSameSource(current?.source, source()) ? current : undefined
  }
  const busy = () => setting.isFetching || saving()
  const playerNotLinked = () => currentSetting()?.playerNotLinked ?? false
  const disabled = () =>
    !currentSetting() || Boolean(currentSetting()?.error) || playerNotLinked() || busy()
  const errorMessage = () =>
    (isSameSource(saveError()?.source, source()) ? saveError()?.message : undefined) ??
    currentSetting()?.error

  /**
   * 設定を保存し、同じ楽曲とユーザーを表示中の場合にだけ結果を反映する。
   *
   * @param next - 保存する設定値。
   * @returns 保存処理完了時に解決するPromise。
   */
  const save = async (next: T): Promise<void> => {
    const current = currentSetting()
    if (!current || current.value === undefined || disabled()) return

    setSaving(true)
    setSaveError(undefined)
    try {
      await options.save(current.value, next, current.source)
      if (active && isSameSource(current.source, source())) {
        // 保存前に始まった取得の応答で、保存結果が上書きされないようにする。
        await queryClient.cancelQueries({ queryKey: options.queryKey(current.source), exact: true })
        queryClient.setQueryData<SettingResult<T>>(
          options.queryKey(current.source),
          (previous) => previous && { ...previous, value: next }
        )
        // 反映前に保存中を解除すると、古い値の表示と操作ができる瞬間ができる。
        await waitForQueryNotifications()
      }
    } catch (error) {
      if (active && isSameSource(current.source, source())) {
        setSaveError({
          source: current.source,
          message: toUserFriendlyErrorMessage(error, options.saveError),
        })
      }
    } finally {
      if (active) setSaving(false)
    }
  }

  return {
    value: () => currentSetting()?.value,
    busy,
    disabled,
    playerNotLinked,
    errorMessage,
    save,
  }
}

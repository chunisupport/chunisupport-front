import { fetchGoalGroups } from '../../api/goalGroups'
import { fetchMe, fetchUserLockedSongs, fetchUserProfileSummary } from '../../api/users'
import { fetchOwnGoalsQuery } from '../../queries/goals'
import { fetchMasterData, fetchVersions } from '../../queries/masterData'
import { fetchUserRecordQuery } from '../../queries/users'
import { getAuthenticatedUser } from '../../stores/authSession'
import type {
  GoalDTO,
  GoalGroupDTO,
  MasterDataDTO,
  PlayerRecordDTO,
  SongDTO,
  VersionDTO,
} from '../../types/api'
import { fetchAllSongsWithCache } from '../cache/fetchAllSongsWithCache'
import type { OverPowerLockedSong } from '../overpower/types'

/** 目標一覧画面で参照するデータ一式。 */
export interface GoalsListData {
  username: string
  noPlayerData: boolean
  goals: GoalDTO[]
  groups: GoalGroupDTO[]
  songs: SongDTO[]
  masterData: MasterDataDTO
  versions: VersionDTO[]
  records: PlayerRecordDTO[]
  /** OVER POWER目標の集計から除外する未解禁楽曲設定 */
  lockedSongs: OverPowerLockedSong[]
}

/**
 * 取得開始時のアカウントでログインし続けているか確かめる。
 *
 * @param username - 取得開始時のユーザー名。
 * @returns なし。アカウントが変わっていた場合は AbortError を送出する。
 */
const assertSameAuthenticatedUser = (username: string): void => {
  if (getAuthenticatedUser()?.username !== username) {
    throw new DOMException('認証アカウントが変更されました', 'AbortError')
  }
}

/**
 * 目標一覧画面で必要なログインユーザー・目標・マスタ・レコード・未解禁曲設定をまとめて取得する。
 * プレイヤー未登録の場合はレコードと未解禁曲設定を取得せず、登録案内用の状態を返す。
 * 取得中に認証アカウントが変わった場合は、旧ユーザーの目標一覧の取得を中断する。
 *
 * @param onUnauthorized - 認証切れを検出したときの遷移処理。
 * @returns 目標一覧画面で参照するデータ一式。
 */
export const fetchGoalsListData = async (onUnauthorized: () => void): Promise<GoalsListData> => {
  const me = await fetchMe().catch((error: Error & { status?: number }) => {
    if (error?.status === 401) {
      onUnauthorized()
    }
    throw error
  })

  const profile = await fetchUserProfileSummary(me.username)
  assertSameAuthenticatedUser(me.username)

  const [
    goalsResponse,
    groupsResponse,
    songsResponse,
    masterData,
    versionData,
    records,
    lockedSongsResponse,
  ] = await Promise.all([
    fetchOwnGoalsQuery(me.username),
    fetchGoalGroups(),
    fetchAllSongsWithCache(),
    fetchMasterData(),
    fetchVersions(),
    profile.player ? fetchUserRecordQuery(me.username).then((record) => record.standard) : [],
    profile.player ? fetchUserLockedSongs(me.username) : { items: [] },
  ])
  // 並列取得中にアカウントが変わった場合も、旧アカウントの目標一覧を返さない。
  assertSameAuthenticatedUser(me.username)

  return {
    username: me.username,
    noPlayerData: !profile.player,
    goals: goalsResponse.goals,
    groups: groupsResponse.groups,
    songs: songsResponse.songs,
    masterData,
    versions: versionData.versions ?? [],
    records,
    lockedSongs: lockedSongsResponse.items,
  }
}

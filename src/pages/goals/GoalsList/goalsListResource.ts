import {
  createGoalGroup,
  deleteGoalGroup,
  reorderGoalGroups,
  updateGoalGroup,
} from '../../../api/goalGroups'
import { createGoal, deleteGoal, reorderGoals, updateGoal } from '../../../api/goals'
import { invalidateOwnGoalsQuery } from '../../../queries/goals'
import { getAuthenticatedUser } from '../../../stores/authSession'
import type {
  GoalCreateRequest,
  GoalDTO,
  GoalGroupDTO,
  GoalUpdateRequest,
} from '../../../types/api'
import { buildGoalCopyRequest } from './goalCopy'

/**
 * 更新の対象ユーザーを保存前に記録し、成功後に共有目標一覧を無効化する。
 * @param save - 目標一覧を変更するAPI処理。
 * @returns APIの処理結果。
 */
const saveWithGoalsInvalidation = async <T>(save: () => Promise<T>): Promise<T> => {
  const username = getAuthenticatedUser()?.username
  const result = await save()
  if (username) await invalidateOwnGoalsQuery(username)
  return result
}

/**
 * 目標の作成または更新を実行する。
 *
 * @param editingGoal - 編集中の目標。未指定なら新規作成する。
 * @param payload - APIへ送信する目標内容。
 * @returns 保存APIの完了後に解決される Promise。
 */
export const saveGoalRequest = async (
  editingGoal: GoalDTO | undefined,
  payload: GoalCreateRequest | GoalUpdateRequest
): Promise<void> => {
  await saveWithGoalsInvalidation(() =>
    editingGoal ? updateGoal(editingGoal.id, payload) : createGoal(payload)
  )
}

/**
 * 指定した目標を同じグループへ複製する。
 *
 * @param goal - 複製元の目標。
 * @returns 作成された目標。
 */
export const copyGoalRequest = async (goal: GoalDTO): Promise<GoalDTO> =>
  saveWithGoalsInvalidation(() => createGoal(buildGoalCopyRequest(goal)))

/**
 * 指定した目標を削除する。
 *
 * @param goal - 削除対象の目標。
 * @returns 削除APIの完了後に解決される Promise。
 */
export const deleteGoalRequest = async (goal: GoalDTO): Promise<void> => {
  await saveWithGoalsInvalidation(() => deleteGoal(goal.id))
}

/**
 * 指定したグループに属する全目標の表示順を保存する。
 *
 * @param groupId - 保存対象のグループID。未分類の場合はnull。
 * @param goals - 保存する表示順で並んだ目標。
 * @returns 並び順の保存完了後に解決される Promise。
 */
export const reorderGoalsRequest = async (
  groupId: number | null,
  goals: readonly GoalDTO[]
): Promise<void> => {
  await saveWithGoalsInvalidation(() =>
    reorderGoals(
      groupId,
      goals.map(({ id }) => id)
    )
  )
}

/**
 * 目標グループを作成する。
 *
 * @param name - 作成するグループ名。
 * @returns 作成されたグループ。
 */
export const createGoalGroupRequest = async (name: string): Promise<GoalGroupDTO> =>
  createGoalGroup({ name })

/**
 * 目標グループ名を更新する。
 *
 * @param group - 更新対象のグループ。
 * @param name - 更新後の名前。
 * @returns 更新されたグループ。
 */
export const updateGoalGroupRequest = async (
  group: GoalGroupDTO,
  name: string
): Promise<GoalGroupDTO> => updateGoalGroup(group.id, { name })

/**
 * 目標グループを削除する。
 *
 * @param group - 削除するグループ。
 * @returns 削除完了後に解決されるPromise。
 */
export const deleteGoalGroupRequest = async (group: GoalGroupDTO): Promise<void> =>
  saveWithGoalsInvalidation(() => deleteGoalGroup(group.id))

/**
 * 目標グループの表示順を保存する。
 *
 * @param groups - 保存する表示順の全グループ。
 * @returns 並び替え完了後に解決されるPromise。
 */
export const reorderGoalGroupsRequest = async (groups: readonly GoalGroupDTO[]): Promise<void> =>
  reorderGoalGroups(groups.map(({ id }) => id))

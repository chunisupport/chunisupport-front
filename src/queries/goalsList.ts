import { queryOptions } from '@tanstack/solid-query'
import { fetchGoalsListData } from '../usecases/goals/fetchGoalsListData'

/** 目標一覧画面queryのkey factory。 */
export const goalsListQueryKeys = {
  /** @returns ログイン本人の目標一覧画面のデータ一式のqueryキー。 */
  own: () => ['goals-list', 'own'] as const,
}

/**
 * 目標一覧画面で参照するデータ一式のquery optionsを生成する。
 * 本人のデータのため画面を離れたら保持しない。並べ替え中の表示を作り直さないよう、
 * フォーカス復帰時は再取得せず、アカウント切替による中断も自動再試行しない。
 *
 * @param onUnauthorized - 認証切れを検出したときの遷移処理。
 * @returns 目標・マスタ・レコード・未解禁曲設定をまとめたquery options。
 */
export const goalsListQueryOptions = (onUnauthorized: () => void) =>
  queryOptions({
    queryKey: goalsListQueryKeys.own(),
    queryFn: () => fetchGoalsListData(onUnauthorized),
    gcTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  })

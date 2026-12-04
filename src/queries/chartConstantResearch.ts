import { queryOptions } from '@tanstack/solid-query'
import { fetchChartConstantResearchSetting } from '../api/chartConstantResearch'

/** 譜面定数調査の送信設定queryのkey factory。 */
export const chartConstantResearchQueryKeys = {
  setting: ['chart-constant-research', 'setting'] as const,
}

/**
 * 譜面定数調査サイトへの送信設定のquery optionsを生成する。
 *
 * @returns 送信設定用query options。
 */
export const chartConstantResearchSettingQueryOptions = () =>
  queryOptions({
    queryKey: chartConstantResearchQueryKeys.setting,
    queryFn: ({ signal }) => fetchChartConstantResearchSetting(signal),
  })

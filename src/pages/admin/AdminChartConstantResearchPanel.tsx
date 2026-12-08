import { useMutation, useQuery, useQueryClient } from '@tanstack/solid-query'
import type { JSX } from 'solid-js'
import { Show } from 'solid-js'
import { updateChartConstantResearchSetting } from '../../api/chartConstantResearch'
import {
  chartConstantResearchQueryKeys,
  chartConstantResearchSettingQueryOptions,
} from '../../queries/chartConstantResearch'
import { AdminSettingSwitchPanel } from './AdminSettingSwitchPanel'
import { ADMIN_CHART_CONSTANT_RESEARCH_COPY } from './adminChartConstantResearch.constants'

/**
 * ADMINが譜面定数調査サイトへの送信を切り替えるパネルを表示する。
 * 外部へプレイデータを送る操作のため、有効化を危険操作として確認する。
 *
 * @returns 送信設定のスイッチと確認ダイアログ。
 */
const AdminChartConstantResearchPanel = (): JSX.Element => {
  const queryClient = useQueryClient()
  const settingQuery = useQuery(() => chartConstantResearchSettingQueryOptions())
  const updateMutation = useMutation(() => ({
    mutationFn: updateChartConstantResearchSetting,
    onSuccess: (setting) =>
      queryClient.setQueryData(chartConstantResearchQueryKeys.setting, setting),
  }))

  return (
    <AdminSettingSwitchPanel
      headingId="chart-constant-research-heading"
      copy={ADMIN_CHART_CONSTANT_RESEARCH_COPY}
      setting={
        settingQuery.data && {
          checked: settingQuery.data.enabled,
          updatedAt: settingQuery.data.updated_at,
        }
      }
      isLoadError={settingQuery.isError}
      onRetry={() => void settingQuery.refetch()}
      updating={updateMutation.isPending}
      // 送信先のない環境でも、すでにオンなら停止はできるようにする
      disabled={settingQuery.data?.available === false && !settingQuery.data.enabled}
      notice={
        <Show when={settingQuery.data?.available === false}>
          <p class="mt-2 text-sm text-warning">{ADMIN_CHART_CONSTANT_RESEARCH_COPY.unavailable}</p>
        </Show>
      }
      onUpdate={(enabled) => updateMutation.mutateAsync({ enabled })}
    />
  )
}

export default AdminChartConstantResearchPanel

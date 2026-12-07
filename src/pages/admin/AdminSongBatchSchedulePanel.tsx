import { useMutation, useQuery, useQueryClient } from '@tanstack/solid-query'
import type { JSX } from 'solid-js'
import { updateSongBatchScheduleSetting } from '../../api/songBatch'
import { songBatchQueryKeys, songBatchScheduleSettingQueryOptions } from '../../queries/songBatch'
import { AdminSettingSwitchPanel } from './AdminSettingSwitchPanel'
import { SONG_BATCH_SCHEDULE_COPY } from './adminBatch.constants'

/**
 * ADMINが楽曲バッチの定期実行を停止・再開するパネルを表示する。
 * 停止すると cron からの楽曲データ更新が止まるため、停止を危険操作として確認する。
 *
 * @returns 定期実行設定のスイッチと確認ダイアログ。
 */
const AdminSongBatchSchedulePanel = (): JSX.Element => {
  const queryClient = useQueryClient()
  const settingQuery = useQuery(() => songBatchScheduleSettingQueryOptions())
  const updateMutation = useMutation(() => ({
    mutationFn: updateSongBatchScheduleSetting,
    onSuccess: (setting) => queryClient.setQueryData(songBatchQueryKeys.schedule, setting),
  }))

  return (
    <AdminSettingSwitchPanel
      headingId="song-batch-schedule-heading"
      copy={SONG_BATCH_SCHEDULE_COPY}
      setting={
        settingQuery.data && {
          checked: settingQuery.data.paused,
          updatedAt: settingQuery.data.updated_at,
        }
      }
      isLoadError={settingQuery.isError}
      onRetry={() => void settingQuery.refetch()}
      updating={updateMutation.isPending}
      onUpdate={(paused) => updateMutation.mutateAsync({ paused })}
    />
  )
}

export default AdminSongBatchSchedulePanel

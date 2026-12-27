import MessageSquarePlus from 'lucide-solid/icons/message-square-plus'
import { type JSX, Show } from 'solid-js'
import { AppIconButton } from '../../../components/common/AppButton'
import { WORLDSEND_SCORE_LABEL } from '../../../constants/chart'
import { SONG_REPORT_FIELD_LABELS } from '../../../constants/songReport'
import {
  canReportUnregisteredValue,
  type SongReportChartField,
  type SongReportChartTarget,
  type SongReportTarget,
} from '../utils/songReport'

type Props = {
  /** セルが示す譜面。譜面がない場合は undefined */
  chart: SongReportChartTarget | undefined
  /** セルが示す項目 */
  field: SongReportChartField
  /** 報告ボタンを出してよい場合は true */
  enabled: boolean
  /** 報告する項目と譜面を選んだ状態で報告ダイアログを開く処理 */
  onReport: (target: SongReportTarget) => void
  /** 登録値の表示。登録済みか報告できないセルではそのまま表示する */
  children: JSX.Element
}

/**
 * 譜面表のセルの値を表示する。未登録で報告できる項目では、値の代わりに報告ボタンを置く。
 *
 * @param props - 対象の譜面と項目、ボタンの表示可否、登録値の表示。
 * @returns 登録値または報告ボタン。
 */
const SongReportCellValue = (props: Props) => (
  <Show
    when={props.enabled && canReportUnregisteredValue(props.field, props.chart) && props.chart}
    fallback={props.children}
  >
    {(chart) => {
      const label = () =>
        `${chart().difficulty === 'WORLDSEND' ? WORLDSEND_SCORE_LABEL : chart().difficulty}の${SONG_REPORT_FIELD_LABELS[props.field]}を報告`
      return (
        // 行の高さを変えないよう、ボタンがはみ出す分を負の余白で打ち消す。
        <AppIconButton
          size="xs"
          class="-my-1"
          aria-label={label()}
          title={label()}
          onClick={() => props.onReport({ field: props.field, difficulty: chart().difficulty })}
        >
          <MessageSquarePlus class="h-3.5 w-3.5" aria-hidden="true" />
        </AppIconButton>
      )
    }}
  </Show>
)

export default SongReportCellValue

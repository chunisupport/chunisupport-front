import Calculator from 'lucide-solid/icons/calculator'
import ChartColumnStacked from 'lucide-solid/icons/chart-column-stacked'
import ChartNoAxesCombined from 'lucide-solid/icons/chart-no-axes-combined'
import Dices from 'lucide-solid/icons/dices'
import Flag from 'lucide-solid/icons/flag'
import Gauge from 'lucide-solid/icons/gauge'
import Globe from 'lucide-solid/icons/globe'
import Grid3X3 from 'lucide-solid/icons/grid-3x3'
import ListOrdered from 'lucide-solid/icons/list-ordered'
import Percent from 'lucide-solid/icons/percent'
import ScanSearch from 'lucide-solid/icons/scan-search'
import Swords from 'lucide-solid/icons/swords'
import Target from 'lucide-solid/icons/target'
import Trophy from 'lucide-solid/icons/trophy'
import type { ToolLinkIcon } from '../../constants/tools'

/**
 * ツールリンクの種類に対応するアイコンを表示する。
 * @param props.icon - 表示するツールアイコンの種類。
 * @param props.disabled - 無効状態の見た目で表示するかどうか。
 * @returns ツールカード用アイコン
 */
export const ToolCardIcon = (props: { icon: ToolLinkIcon; disabled?: boolean }) => {
  const iconClass = `h-5 w-5 ${props.disabled === true ? 'text-text-muted' : 'text-action-primary'}`

  switch (props.icon) {
    case 'calculator':
      return <Calculator class={iconClass} aria-hidden="true" />
    case 'target':
      return <Target class={iconClass} aria-hidden="true" />
    case 'chart':
      return <ChartNoAxesCombined class={iconClass} aria-hidden="true" />
    case 'globe':
      return <Globe class={iconClass} aria-hidden="true" />
    case 'distribution':
      return <ChartColumnStacked class={iconClass} aria-hidden="true" />

    case 'random':
      return <Dices class={iconClass} aria-hidden="true" />
    case 'ranking':
      return <Trophy class={iconClass} aria-hidden="true" />
    case 'percent':
      return <Percent class={iconClass} aria-hidden="true" />
    case 'gauge':
      return <Gauge class={iconClass} aria-hidden="true" />
    case 'list':
      return <ListOrdered class={iconClass} aria-hidden="true" />
    case 'discover':
      return <ScanSearch class={iconClass} aria-hidden="true" />
    case 'friendVs':
      return <Swords class={iconClass} aria-hidden="true" />
    case 'matrix':
      return <Grid3X3 class={iconClass} aria-hidden="true" />
    case 'flag':
      return <Flag class={iconClass} aria-hidden="true" />
  }
}

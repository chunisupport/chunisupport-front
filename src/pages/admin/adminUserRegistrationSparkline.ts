import type { AdminUserDailyRegistrationDTO } from '../../types/api'

/** スパークラインのSVG座標系（0..100のパーセント座標と一致させる） */
export const SPARKLINE_VIEWBOX = {
  width: 100,
  height: 100,
  paddingTop: 38,
  paddingBottom: 6,
} as const

/** スパークライン上の1データ点の座標と表示値 */
export interface SparklinePoint {
  /** 左端からのX位置（0..100） */
  x: number
  /** 上端からのY位置（0..100） */
  y: number
  /** 集計日（YYYY-MM-DD） */
  date: string
  /** その日の新規登録者数 */
  count: number
}

/** スパークライン描画用のパスと各点座標 */
export interface SparklineGeometry {
  /** 各データ点の座標配列 */
  points: SparklinePoint[]
  /** 折れ線用 SVG path の d 属性値 */
  linePath: string
  /** エリア塗りつぶし用 SVG path の d 属性値 */
  areaPath: string
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

const roundCoord = (value: number): number => Math.round(value * 100) / 100

/**
 * 日別新規登録者数からスパークラインのSVGパスと各点座標を計算する。
 *
 * @param entries - 古い日付順に並んだ日別登録者数。
 * @returns 描画用ジオメトリ。データが空の場合は null。
 */
export const buildRegistrationSparklineGeometry = (
  entries: readonly AdminUserDailyRegistrationDTO[]
): SparklineGeometry | null => {
  if (entries.length === 0) return null

  const { width, height, paddingTop, paddingBottom } = SPARKLINE_VIEWBOX
  const usableHeight = height - paddingTop - paddingBottom
  const baselineY = height - paddingBottom

  const maxCount = entries.reduce((max, entry) => Math.max(max, Math.max(0, entry.count)), 0)

  const points: SparklinePoint[] = entries.map((entry, index) => {
    const safeCount = Math.max(0, entry.count)
    const x = entries.length === 1 ? width / 2 : (index / (entries.length - 1)) * width
    const y = maxCount === 0 ? baselineY : baselineY - (safeCount / maxCount) * usableHeight

    return {
      x: roundCoord(x),
      y: roundCoord(y),
      date: entry.date,
      count: safeCount,
    }
  })

  if (points.length === 1) {
    const { y } = points[0]
    return {
      points,
      linePath: `M 0,${y} L ${width},${y}`,
      areaPath: `M 0,${height} L 0,${y} L ${width},${y} L ${width},${height} Z`,
    }
  }

  const lineSegments = points.map((point, index) =>
    index === 0 ? `M ${point.x},${point.y}` : `L ${point.x},${point.y}`
  )
  const areaSegments = points.map((point) => `L ${point.x},${point.y}`)
  const linePath = lineSegments.join(' ')
  const areaPath = `M 0,${height} ${areaSegments.join(' ')} L ${width},${height} Z`

  return {
    points,
    linePath,
    areaPath,
  }
}

/**
 * ポインタのX座標から最も近いスパークライン上のインデックスを返す。
 *
 * @param relativeX - コンテナ左端からのX座標（px）。
 * @param containerWidth - コンテナの幅（px）。
 * @param pointCount - データ点数。
 * @returns 最も近いデータ点のインデックス。データが空の場合は null。
 */
export const resolveNearestSparklineIndex = (
  relativeX: number,
  containerWidth: number,
  pointCount: number
): number | null => {
  if (pointCount <= 0) return null
  if (pointCount === 1 || containerWidth <= 0) return 0

  const clampedRatio = Math.min(1, Math.max(0, relativeX / containerWidth))
  return Math.round(clampedRatio * (pointCount - 1))
}

/**
 * YYYY-MM-DD 形式の日付をホバー表示用の MM/DD 形式へ整形する。
 *
 * @param date - APIが返す日付文字列。
 * @returns 整形後の日付文字列。想定外の形式はそのまま返す。
 */
export const formatSparklineDateLabel = (date: string): string => {
  const match = ISO_DATE_PATTERN.exec(date)
  if (!match) return date
  return `${match[2]}/${match[3]}`
}

import type { SortCondition } from '../utils/sortConditions'
import type {
  ChainLamp,
  ComboLamp,
  ComboLampFilter,
  DateRangeFilter,
  Difficulty,
  HardLamp,
  NumericRangeFilter,
} from './record'

export type {
  ChainLamp,
  ComboLamp,
  ComboLampFilter,
  DateRangeFilter,
  Difficulty,
  HardLamp,
  NumericRangeFilter,
}
/** 通常レコード一覧で選択できるソートキー */
export type RecordSortKey =
  | 'title'
  | 'difficulty'
  | 'level'
  | 'const'
  | 'rating'
  | 'score'
  | 'topPercent'
  | 'justiceCount'
  | 'overpower'
  | 'overpowerPercent'
  | 'updatedAt'
  | 'lamp'
  | 'hardLamp'
  | 'fullChain'
/** 通常レコード一覧で表示を切り替えられる列ID */
export type RecordColumnId =
  | 'title'
  | 'difficulty'
  | 'level'
  | 'const'
  | 'score'
  | 'topPercent'
  | 'rating'
  | 'lamp'
  | 'hardLamp'
  | 'fullChain'
  | 'justiceCount'
  | 'overpower'
  | 'overpowerPercent'
  | 'updatedAt'

/** レコード一覧のソート条件 */
export type RecordSortCondition = SortCondition<RecordSortKey>

/** OP対象譜面フィルターで選択できる対象種別 */
export type OpTargetType = 'current' | 'theoretical' | 'aggregated'

/** フィルターの型定義 */
export interface FilterState {
  title: string
  difficulties: Difficulty[]
  /** OVER POWER対象譜面だけを表示するか */
  opTargetOnly: boolean
  /** OVER POWER対象譜面を現在の集計対象と理論値対象のどちらで判定するか */
  opTargetType: OpTargetType
  /** お気に入り登録済みの楽曲だけを表示するか */
  favoriteSongsOnly: boolean
  /** 未解禁設定に登録された楽曲・譜面を除外するか */
  excludeLockedSongs: boolean
  genres: string[]
  /**
   * 対象バージョンの短縮名。
   * null は全選択（未指定）で、バージョン不明の楽曲も含む。
   * 空配列もバージョン条件なし。一部選択時はそのバージョンだけが対象で、バージョン不明は含まない。
   */
  versions: string[] | null
  /** 対象とする楽曲名順フォルダのコード。null は全フォルダ対象、空配列は全件不一致を表す */
  nameFolders: string[] | null
  const: NumericRangeFilter
  constFilterMode: 'level' | 'number'
  score: NumericRangeFilter
  scoreFilterMode: 'number' | 'rank'
  /** 単曲レートの任意範囲。nullは端点未指定を表す */
  rating: NumericRangeFilter<number | null>
  /** 上位%の範囲。null の端は指定なし。 */
  topPercent: NumericRangeFilter<number | null>
  justiceCount: NumericRangeFilter<number | null>
  overPower: NumericRangeFilter<number | null>
  combo_lamp: ComboLampFilter[]
  chain_lamp: ChainLamp[]
  hard_lamp: HardLamp[]
  excludeNoPlay: boolean
  /**
   * 未プレイ譜面だけを表示するか。
   * URLクエリには載せず、保存値に無い場合は false として扱う。
   */
  unplayedOnly: boolean
  /** 最終更新日の範囲フィルター。空文字列は未指定を意味する */
  updatedAt: DateRangeFilter
}

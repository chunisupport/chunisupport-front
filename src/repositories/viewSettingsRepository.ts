import { CLIENT_CACHE_SCHEMA_VERSION, type ViewSetting } from '../lib/db/cacheSchema'
import { getCacheDB } from '../lib/db/getCacheDB'
import type { FilterState, RecordColumnId } from '../types/recordFilter'
import type { WorldsendFilterState, WorldsendRecordColumnId } from '../types/worldsendRecord'
import { patchPreRainbowLocalChainLampFilter } from '../utils/chainLampFilter'

type ViewSettingKey = ViewSetting['key']

/** 保存時に付与する項目を除いた画面設定。キーごとに項目を絞り込めるよう分配して定義する */
type ViewSettingInput = {
  [K in ViewSettingKey]: Omit<Extract<ViewSetting, { key: K }>, 'schemaVersion' | 'savedAt'>
}[ViewSettingKey]

/**
 * 端末内に保存する適用中フィルターの形式バージョン。
 * 1: CHUNITHM Mate PLUS で FULL CHAIN RAINBOW が追加された後の形式。
 */
const RECORD_FILTER_FORMAT_VERSION = 1

/**
 * 画面設定キャッシュから現行スキーマの保存レコードを読み込む。
 *
 * @param key - 読み込む画面設定キー。
 * @returns 保存済みの画面設定。存在しない、またはスキーマが古い場合は null。
 */
const readViewSetting = async <K extends ViewSettingKey>(
  key: K
): Promise<Extract<ViewSetting, { key: K }> | null> => {
  const db = await getCacheDB()
  const setting = await db.viewSettings.get(key)
  if (setting?.schemaVersion !== CLIENT_CACHE_SCHEMA_VERSION) {
    return null
  }

  return setting as Extract<ViewSetting, { key: K }>
}

/**
 * 画面設定キャッシュへ現在適用中の値を保存する。
 *
 * @param setting - 保存する画面設定。
 * @returns 保存完了後に解決される Promise。
 */
const saveViewSetting = async (setting: ViewSettingInput): Promise<void> => {
  const db = await getCacheDB()
  await db.viewSettings.put({
    ...setting,
    schemaVersion: CLIENT_CACHE_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
  } as ViewSetting)
}

/**
 * 通常レコードの現在適用中フィルターを読み込む。
 *
 * @returns 保存済みフィルター。存在しない場合は null。
 */
export const readStandardRecordFilterSetting = async (): Promise<unknown | null> => {
  const setting = await readViewSetting('standardRecordFilter')
  // RAINBOW 追加前の旧形式に限った一度きりのパッチ
  return setting && patchPreRainbowLocalChainLampFilter(setting.data, setting.filterFormatVersion)
}

/**
 * 通常レコードの現在適用中フィルターを保存する。
 *
 * @param data - 保存するフィルター状態。
 * @returns 保存完了後に解決される Promise。
 */
export const saveStandardRecordFilterSetting = (data: FilterState): Promise<void> =>
  saveViewSetting({
    key: 'standardRecordFilter',
    filterFormatVersion: RECORD_FILTER_FORMAT_VERSION,
    data,
  })

/**
 * 通常レコードの現在適用中列表示設定を読み込む。
 *
 * @returns 保存済み列 ID 配列。存在しない場合は null。
 */
export const readStandardRecordColumnsSetting = async (): Promise<unknown | null> =>
  (await readViewSetting('standardRecordColumns'))?.data ?? null

/**
 * 通常レコードの現在適用中列表示設定を保存する。
 *
 * @param data - 保存する列 ID 配列。
 * @returns 保存完了後に解決される Promise。
 */
export const saveStandardRecordColumnsSetting = (data: RecordColumnId[]): Promise<void> =>
  saveViewSetting({ key: 'standardRecordColumns', data })

/**
 * WORLD'S END レコードの現在適用中フィルターを読み込む。
 *
 * @returns 保存済みフィルター。存在しない場合は null。
 */
export const readWorldsendRecordFilterSetting = async (): Promise<unknown | null> => {
  const setting = await readViewSetting('worldsendRecordFilter')
  // RAINBOW 追加前の旧形式に限った一度きりのパッチ
  return setting && patchPreRainbowLocalChainLampFilter(setting.data, setting.filterFormatVersion)
}

/**
 * WORLD'S END レコードの現在適用中フィルターを保存する。
 *
 * @param data - 保存するフィルター状態。
 * @returns 保存完了後に解決される Promise。
 */
export const saveWorldsendRecordFilterSetting = (data: WorldsendFilterState): Promise<void> =>
  saveViewSetting({
    key: 'worldsendRecordFilter',
    filterFormatVersion: RECORD_FILTER_FORMAT_VERSION,
    data,
  })

/**
 * WORLD'S END レコードの現在適用中列表示設定を読み込む。
 *
 * @returns 保存済み列 ID 配列。存在しない場合は null。
 */
export const readWorldsendRecordColumnsSetting = async (): Promise<unknown | null> =>
  (await readViewSetting('worldsendRecordColumns'))?.data ?? null

/**
 * WORLD'S END レコードの現在適用中列表示設定を保存する。
 *
 * @param data - 保存する列 ID 配列。
 * @returns 保存完了後に解決される Promise。
 */
export const saveWorldsendRecordColumnsSetting = (data: WorldsendRecordColumnId[]): Promise<void> =>
  saveViewSetting({ key: 'worldsendRecordColumns', data })

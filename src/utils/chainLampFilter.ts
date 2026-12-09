import type { ChainLamp } from '../types/record'

/**
 * 【一度きりの移行用パッチ】CHUNITHM Mate PLUS で FULL CHAIN RAINBOW が追加される前に
 * 保存された FULL CHAIN 条件へ、PLATINUM 選択時だけ RAINBOW を補う。
 *
 * 恒常的な仕様ではなく、RAINBOW 追加前と同じ対象範囲を保つための補正。
 * 呼び出し元は旧形式と判定できた保存値だけに適用すること（現行形式で利用者が
 * PLATINUM のみを選んだ条件へ適用すると、意図せず RAINBOW が付け足される）。
 * 旧形式の保存値が残っていないと判断できた時点で、呼び出し元ごと削除してよい。
 *
 * @param chainLamps - RAINBOW 追加前の形式の FULL CHAIN 条件。
 * @returns FULL CHAIN PLATINUM 選択時に FULL CHAIN RAINBOW も含めた FULL CHAIN 条件。
 */
export const migrateLegacyChainLampFilters = (chainLamps: readonly ChainLamp[]): ChainLamp[] =>
  chainLamps.includes('FULL CHAIN PLATINUM') && !chainLamps.includes('FULL CHAIN RAINBOW')
    ? [...chainLamps, 'FULL CHAIN RAINBOW']
    : [...chainLamps]

/**
 * 【一度きりの移行用パッチ】CHUNITHM Mate PLUS で FULL CHAIN RAINBOW が追加される前に
 * 端末内（IndexedDB）へ保存された「適用中フィルター」に限り、PLATINUM 選択へ RAINBOW を補う。
 *
 * 端末内の保存値には以前フィルター形式のバージョンが無く、旧形式なのか利用者が
 * RAINBOW を意図して外したのかを区別できなかった。そのためバージョン未記録の値だけを
 * 旧形式とみなして補正し、バージョン記録済みの値（PLATINUM のみの選択を含む）は変更しない。
 * 旧形式の保存値が残っていないと判断できた時点で削除してよい。
 *
 * @param filter - 端末内から読み込んだ適用中フィルター。
 * @param filterFormatVersion - 保存時に記録されたフィルター形式のバージョン。未記録なら undefined。
 * @returns バージョン未記録なら RAINBOW を補ったフィルター、記録済みなら受け取ったフィルター。
 * @throws chain_lamp が配列でない壊れた保存値の場合。呼び出し元で既定値へフォールバックすること。
 */
export const patchPreRainbowLocalChainLampFilter = <T extends { chain_lamp: ChainLamp[] }>(
  filter: T,
  filterFormatVersion: number | undefined
): T =>
  filterFormatVersion === undefined
    ? { ...filter, chain_lamp: migrateLegacyChainLampFilters(filter.chain_lamp) }
    : filter

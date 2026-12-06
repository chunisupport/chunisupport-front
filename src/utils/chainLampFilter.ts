import type { ChainLamp } from '../types/record'

/**
 * RAINBOW の選択肢がなかった保存済み FULL CHAIN 条件を移行する。
 *
 * @param chainLamps - 旧形式の FULL CHAIN 条件。
 * @returns FULL CHAIN PLATINUM 選択時に FULL CHAIN RAINBOW も含めた FULL CHAIN 条件。
 */
export const migrateLegacyChainLampFilters = (chainLamps: readonly ChainLamp[]): ChainLamp[] =>
  chainLamps.includes('FULL CHAIN PLATINUM') && !chainLamps.includes('FULL CHAIN RAINBOW')
    ? [...chainLamps, 'FULL CHAIN RAINBOW']
    : [...chainLamps]

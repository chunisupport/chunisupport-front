import assert from 'node:assert/strict'
import test from 'node:test'
import { migrateLegacyChainLampFilters } from './chainLampFilter'

test('旧形式のFULL CHAIN PLATINUM選択をRAINBOWを含む条件へ移行できる', () => {
  // Given: RAINBOWの選択肢がなかった旧形式の全選択条件。
  const chainLamps = ['FULL CHAIN PLATINUM', 'FULL CHAIN GOLD', null] as const

  // When: 保存済み条件を移行する。
  const result = migrateLegacyChainLampFilters(chainLamps)

  // Then: FULL CHAIN RAINBOW も選択済みになる。
  assert.deepEqual(result, ['FULL CHAIN PLATINUM', 'FULL CHAIN GOLD', null, 'FULL CHAIN RAINBOW'])
})

test('PLATINUMを含まない条件やRAINBOW選択済みの条件は変更しないこと', () => {
  // Given: GOLDだけの条件と、RAINBOWを含む条件。
  const goldOnly = ['FULL CHAIN GOLD'] as const
  const migrated = ['FULL CHAIN PLATINUM', 'FULL CHAIN RAINBOW'] as const

  // When: 保存済み条件を移行する。
  const goldResult = migrateLegacyChainLampFilters(goldOnly)
  const migratedResult = migrateLegacyChainLampFilters(migrated)

  // Then: どちらもそのまま複製される。
  assert.deepEqual(goldResult, ['FULL CHAIN GOLD'])
  assert.deepEqual(migratedResult, ['FULL CHAIN PLATINUM', 'FULL CHAIN RAINBOW'])
})

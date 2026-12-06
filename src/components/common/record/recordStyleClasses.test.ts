import assert from 'node:assert/strict'
import test from 'node:test'

import { MAX_SCORE } from '../../../utils/scoreRank'
import {
  ALL_JUSTICE_CRITICAL_BADGE_CLASS,
  FULL_CHAIN_BADGE_COLOR_CLASS,
  getComboLampBadgeClass,
} from './recordStyleClasses'

test('AJCのコンボランプバッジは虹色クラスを返すこと', () => {
  // Given: ALL JUSTICEかつ理論値のレコード
  const lamp = 'ALL JUSTICE'
  const score = MAX_SCORE

  // When: コンボランプバッジの色クラスを取得する
  const result = getComboLampBadgeClass(lamp, score)

  // Then: AJC専用の虹色クラスが返る
  assert.equal(result, ALL_JUSTICE_CRITICAL_BADGE_CLASS)
})

test('通常AJのコンボランプバッジはAJ用トークン色を返すこと', () => {
  // Given: ALL JUSTICEだが理論値ではないレコード
  const lamp = 'ALL JUSTICE'
  const score = MAX_SCORE - 1

  // When: コンボランプバッジの色クラスを取得する
  const result = getComboLampBadgeClass(lamp, score)

  // Then: 通常AJ用の背景色と文字色が返る
  assert.equal(result, 'bg-lamp-all-justice-bg text-lamp-all-justice-text')
})

test('FULL CHAINバッジはGOLDがFC、PLATINUMがAJ、RAINBOWがAJCの配色になること', () => {
  // Given / When: 各FULL CHAINの色クラスを取得する
  const gold = FULL_CHAIN_BADGE_COLOR_CLASS['FULL CHAIN GOLD']
  const platinum = FULL_CHAIN_BADGE_COLOR_CLASS['FULL CHAIN PLATINUM']
  const rainbow = FULL_CHAIN_BADGE_COLOR_CLASS['FULL CHAIN RAINBOW']

  // Then: 対応するコンボランプと同じ配色になる
  assert.equal(gold, 'bg-lamp-full-combo-bg text-lamp-full-combo-text')
  assert.equal(platinum, 'bg-lamp-all-justice-bg text-lamp-all-justice-text')
  assert.equal(rainbow, ALL_JUSTICE_CRITICAL_BADGE_CLASS)
})

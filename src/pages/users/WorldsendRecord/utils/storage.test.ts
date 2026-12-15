import assert from 'node:assert/strict'
import test from 'node:test'

import type { RecordFilterDTO } from '../../../../types/api'
import { DEFAULT_WORLDSEND_FILTER } from '../types/filterDefaults'

/**
 * API 設定に必要な環境変数を補って WORLD'S END 保存フィルターユーティリティを読み込む。
 *
 * @returns WORLD'S END 保存フィルターユーティリティモジュール。
 */
const loadStorageModule = async () => {
  process.env.PUBLIC_BACKEND_URL = 'http://localhost:8787'
  process.env.PUBLIC_FRONTEND_URL = 'http://localhost:3000'
  process.env.PUBLIC_DOCUMENTATION_URL = 'https://docs.chunisupport.net'
  process.env.PUBLIC_BOOKMARKLET_URL = 'https://dist.chunisupport.net'
  process.env.PUBLIC_BOOKMARKLET_ENTRYPOINT = 'main.js'
  process.env.PUBLIC_CF_TURNSTILE_SITE_KEY = 'test-turnstile-site-key'
  process.env.PUBLIC_FB_API_KEY = 'test-api-key'
  process.env.PUBLIC_FB_AUTH_DOMAIN = 'test.firebaseapp.com'
  process.env.PUBLIC_FB_PROJECT_ID = 'test-project'
  process.env.PUBLIC_FB_STORAGE_BUCKET = 'test.appspot.com'
  process.env.PUBLIC_FB_MESSAGING_SENDER_ID = '123456789'
  process.env.PUBLIC_FB_APP_ID = 'test-app-id'
  return import('./storage.ts')
}

test('現行スキーマ6のWORLD END保存フィルターは選択条件を変更せず復元する', async () => {
  // Given: AJCを選択しない現行スキーマの保存値。
  const { toSavedWorldsendFilter } = await loadStorageModule()
  const filter = {
    ...DEFAULT_WORLDSEND_FILTER,
    title: '現行WE',
    combo_lamp: ['ALL JUSTICE' as const],
    chain_lamp: ['FULL CHAIN PLATINUM' as const],
    nameFolders: ['SA'],
  }
  const dto: RecordFilterDTO = {
    id: 'current-worldsend',
    name: '現行WE',
    filter_type: 'worldsend',
    schema_version: 6,
    filter,
    created_at: '2026-11-12T00:00:00Z',
    updated_at: '2026-11-12T00:00:00Z',
  }

  // When: 保存値を画面用に変換する。
  const result = toSavedWorldsendFilter(dto)

  // Then: 現行条件を補完・破棄せず利用できる。
  assert.equal(result.isValid, true)
  assert.equal(result.invalidReason, undefined)
  assert.deepEqual(result.filter, filter)
})

test("buildSavedWorldsendFilterRequest は WORLD'S END 用の保存リクエストを生成する", async () => {
  // Given
  const { buildSavedWorldsendFilterRequest } = await loadStorageModule()
  const filter = { ...DEFAULT_WORLDSEND_FILTER, title: 'WE' }

  // When
  const result = buildSavedWorldsendFilterRequest('WE高難度', filter)

  // Then
  assert.equal(result.name, 'WE高難度')
  assert.equal(result.filter_type, 'worldsend')
  assert.equal(result.schema_version, 6)
  assert.deepEqual(result.filter, filter)
})

test('toSavedWorldsendFilter は旧スキーマのALL JUSTICE選択にAJCを補完する', async () => {
  // Given: AJC の選択肢がなかった旧形式の保存フィルター。
  const { toSavedWorldsendFilter } = await loadStorageModule()
  const { combo_lamp: _comboLamp, ...filter } = DEFAULT_WORLDSEND_FILTER
  const dto: RecordFilterDTO = {
    id: '11111111-1111-1111-1111-111111111111',
    name: '旧WE',
    filter_type: 'worldsend',
    schema_version: 3,
    filter: { ...filter, combo_lamp: ['ALL JUSTICE', 'FULL COMBO', null] },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When: 保存フィルターを読み込む。
  const result = toSavedWorldsendFilter(dto)

  // Then: 旧形式の ALL JUSTICE には AJC が補完される。
  assert.deepEqual(result.filter?.combo_lamp, [
    'ALL JUSTICE',
    'FULL COMBO',
    null,
    'ALL JUSTICE CRITICAL',
  ])
})

test('toSavedWorldsendFilter は楽曲名順を持たないスキーマ4の保存値を全フォルダ対象で補完する', async () => {
  // Given: 楽曲名順追加前のスキーマ4で保存されたフィルター。
  const { toSavedWorldsendFilter } = await loadStorageModule()
  const { nameFolders: _nameFolders, ...filter } = DEFAULT_WORLDSEND_FILTER
  const dto: RecordFilterDTO = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'スキーマ4',
    filter_type: 'worldsend',
    schema_version: 4,
    filter,
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When: 保存フィルターを読み込む。
  const result = toSavedWorldsendFilter(dto)

  // Then: 有効なフィルターとして扱い、楽曲名順は全フォルダ対象になり、コンボランプは移行されない。
  assert.equal(result.isValid, true)
  assert.equal(result.filter?.nameFolders, null)
  assert.deepEqual(result.filter?.combo_lamp, DEFAULT_WORLDSEND_FILTER.combo_lamp)
})

test('スキーマ4のALL JUSTICE単独選択にはAJCを追加しない', async () => {
  // Given: AJCを選択せず保存したスキーマ4のフィルター。
  const { toSavedWorldsendFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'AJのみ',
    filter_type: 'worldsend',
    schema_version: 4,
    filter: { ...DEFAULT_WORLDSEND_FILTER, combo_lamp: ['ALL JUSTICE'] },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When: 保存フィルターを読み込む。
  const result = toSavedWorldsendFilter(dto)

  // Then: 旧スキーマの移行処理を適用せず単独選択を維持する。
  assert.equal(result.isValid, true)
  assert.deepEqual(result.filter?.combo_lamp, ['ALL JUSTICE'])
})

test('toSavedWorldsendFilter はスキーマ5のFULL CHAIN PLATINUM選択にRAINBOWを補完する', async () => {
  // Given: RAINBOWの選択肢がなかったスキーマ5の全選択条件。
  const { toSavedWorldsendFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: 'schema-5-worldsend',
    name: 'スキーマ5',
    filter_type: 'worldsend',
    schema_version: 5,
    filter: {
      ...DEFAULT_WORLDSEND_FILTER,
      chain_lamp: ['FULL CHAIN PLATINUM', 'FULL CHAIN GOLD', null],
    },
    created_at: '2026-11-12T00:00:00Z',
    updated_at: '2026-11-12T00:00:00Z',
  }

  // When: 保存値を画面用に変換する。
  const result = toSavedWorldsendFilter(dto)

  // Then: RAINBOWも選択済みになる。
  assert.equal(result.isValid, true)
  assert.deepEqual(result.filter?.chain_lamp, [
    'FULL CHAIN PLATINUM',
    'FULL CHAIN GOLD',
    null,
    'FULL CHAIN RAINBOW',
  ])
})

test('スキーマ6以降のFULL CHAIN PLATINUM単独選択にはRAINBOWを補完しない', async () => {
  // Given: RAINBOW選択肢の追加後に、意図してPLATINUMだけを選んだスキーマ6の保存値。
  // 保存形式が今後上がっても、スキーマ6は補完対象（5以前）に含めない。
  const { toSavedWorldsendFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: 'schema-6-worldsend',
    name: 'スキーマ6',
    filter_type: 'worldsend',
    schema_version: 6,
    filter: { ...DEFAULT_WORLDSEND_FILTER, chain_lamp: ['FULL CHAIN PLATINUM'] },
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z',
  }

  // When: 保存値を画面用に変換する。
  const result = toSavedWorldsendFilter(dto)

  // Then: PLATINUMだけの選択がそのまま残る。
  assert.equal(result.isValid, true)
  assert.deepEqual(result.filter?.chain_lamp, ['FULL CHAIN PLATINUM'])
})

test('toSavedWorldsendFilter は旧スキーマのDTOを古くて無効な保存フィルターとして残す', async () => {
  // Given
  const { toSavedWorldsendFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '11111111-1111-1111-1111-111111111111',
    name: '旧WE',
    filter_type: 'worldsend',
    schema_version: 1,
    filter: { title: '旧条件' },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When
  const result = toSavedWorldsendFilter(dto)

  // Then
  assert.equal(result.name, '旧WE')
  assert.equal(result.schemaVersion, 1)
  assert.equal(result.isValid, false)
  assert.equal(result.filter, null)
  assert.equal(result.invalidReason, '古い形式のため無効です。')
})

test('toSavedWorldsendFilter は無効なスキーマでは有効なフィルターでも無効にすること', async () => {
  // Given: 有効なフィルターを持つ無効なスキーマのDTO。
  const { toSavedWorldsendFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '11111111-1111-1111-1111-111111111111',
    name: '無効スキーマ',
    filter_type: 'worldsend',
    schema_version: 1,
    filter: { ...DEFAULT_WORLDSEND_FILTER },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When: 保存フィルターを読み込む。
  const result = toSavedWorldsendFilter(dto)

  // Then: 古い形式のため無効として残す。
  assert.equal(result.isValid, false)
  assert.equal(result.filter, null)
  assert.equal(result.invalidReason, '古い形式のため無効です。')

  const fractional = toSavedWorldsendFilter({ ...dto, schema_version: 4.5 })
  assert.equal(fractional.isValid, false)
  assert.equal(fractional.filter, null)
})

test('toSavedWorldsendFilter は有効なスキーマでも壊れた保存値は無効にすること', async () => {
  // Given: タイトルが壊れた有効なスキーマのDTO。
  const { toSavedWorldsendFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '11111111-1111-1111-1111-111111111111',
    name: '壊れた値',
    filter_type: 'worldsend',
    schema_version: 5,
    filter: { ...DEFAULT_WORLDSEND_FILTER, title: 123 },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When: 保存フィルターを読み込む。
  const result = toSavedWorldsendFilter(dto)

  // Then: 保存値が壊れているため無効として残す。
  assert.equal(result.isValid, false)
  assert.equal(result.filter, null)
  assert.equal(result.invalidReason, '保存値が壊れているため無効です。')
})

test('toSavedWorldsendFilter は対応する最古のスキーマ2を有効にし、現行より新しいスキーマを無効にすること', async () => {
  // Given: 対応範囲の下端と、現行より新しいスキーマの保存値。
  const { SAVED_WORLDSEND_FILTER_SCHEMA_VERSION, toSavedWorldsendFilter } =
    await loadStorageModule()
  const createDto = (schemaVersion: number): RecordFilterDTO => ({
    id: '22222222-2222-2222-2222-222222222222',
    name: '範囲確認',
    filter_type: 'worldsend',
    schema_version: schemaVersion,
    filter: { ...DEFAULT_WORLDSEND_FILTER },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  })

  // When: 各スキーマの保存値を読み込む。
  const oldest = toSavedWorldsendFilter(createDto(2))
  const newer = toSavedWorldsendFilter(createDto(SAVED_WORLDSEND_FILTER_SCHEMA_VERSION + 1))

  // Then: 下端は有効になり、現行より新しいものは無効になる。
  assert.equal(oldest.isValid, true)
  assert.equal(newer.isValid, false)
  assert.equal(newer.filter, null)
})

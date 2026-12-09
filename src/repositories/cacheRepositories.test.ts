import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import Dexie from 'dexie'
import { db } from '../lib/db/cacheDB.ts'
import {
  type CachedCourse,
  type CachedSong,
  type CacheMetadataKey,
  CLIENT_CACHE_SCHEMA_VERSION,
  COURSE_CACHE_SCHEMA_VERSION,
  type UserApiResponse,
  type ViewSetting,
} from '../lib/db/cacheSchema.ts'
import type {
  CourseDTO,
  SongDTO,
  UserCourseRecordsDTO,
  UserRatingDTO,
  UserRecordDTO,
  WorldsendSongDTO,
} from '../types/api.ts'
import type { FilterState } from '../types/recordFilter.ts'
import {
  readCachedCourses,
  readCachedUserCourseRecords,
  replaceCachedCourses,
  replaceCachedUserCourseRecords,
} from './courseCacheRepository.ts'
import {
  clearCachedSongData,
  readCachedSongsSnapshot,
  readCachedWorldsendSongsSnapshot,
  replaceCachedSongs,
  replaceCachedWorldsendSongs,
} from './songCacheRepository.ts'
import {
  clearCachedUserApiResponses,
  readCachedStandardSongRecord,
  readCachedUserRating,
  readCachedUserRecord,
  readCachedWorldsendSongRecord,
  saveCachedStandardSongRecord,
  saveCachedUserRating,
  saveCachedUserRecord,
  saveCachedWorldsendSongRecord,
} from './userApiCacheRepository.ts'
import {
  readStandardRecordColumnsSetting,
  readStandardRecordFilterSetting,
  readWorldsendRecordFilterSetting,
  saveStandardRecordColumnsSetting,
  saveStandardRecordFilterSetting,
} from './viewSettingsRepository.ts'

const song: SongDTO = {
  id: 'song-1',
  title: 'テスト楽曲',
  reading: null,
  name_folder_code: 'NUMBER',
  artist: 'テスト',
  genre: 'POPS & ANIME',
  bpm: null,
  release: null,
  jacket: null,
  maxop: 0,
  is_maxop_unknown: false,
  op_target_difficulty: null,
  is_new: false,
  unlock_required: false,
  charts: {},
}

const previousIdSong: SongDTO = {
  ...song,
  id: 'song-0',
  title: '前方ID楽曲',
}

const worldsendSong: WorldsendSongDTO = {
  id: 'worldsend-song-1',
  title: "テストWORLD'S END楽曲",
  reading: null,
  name_folder_code: 'NUMBER',
  artist: 'テスト',
  genre: 'POPS & ANIME',
  bpm: null,
  release: null,
  official_idx: '90001',
  jacket: null,
  is_new: false,
  unlock_required: false,
  charts: {},
}

const course: CourseDTO = {
  id: 'course-1',
  idx: '50001',
  name: 'CLASS I COURSE',
  class: '1',
}

const courseRecordResponse: UserCourseRecordsDTO = {
  courses: [
    {
      ...course,
      is_played: true,
      score: 3_020_000,
      is_clear: true,
      combo_lamp: 'FULL COMBO',
      updated_at: '2026-07-15T10:00:00Z',
    },
  ],
  meta: { updated_at: '2026-07-15T10:00:00Z' },
}

const rating = {
  rating: 17.1234,
  best_average: 17.2345,
  new_average: 16.9567,
  best: [],
  best_candidate: [],
  new: [],
  new_candidate: [],
  meta: { updated_at: '2026-06-16T12:00:00Z' },
} satisfies UserRatingDTO

const record = {
  standard: [],
  worldsend: [],
  meta: { updated_at: '2026-06-16T12:00:00Z' },
} satisfies UserRecordDTO

/**
 * テストごとに IndexedDB キャッシュ store を空に戻す。
 *
 * @returns 初期化完了後に解決される Promise。
 */
const clearStores = async (): Promise<void> => {
  await Promise.all([
    db.cacheMetadata.clear(),
    db.songs.clear(),
    db.worldsendSongs.clear(),
    db.courses.clear(),
    db.userSongRecords.clear(),
    db.userCourseRecords.clear(),
    db.userApiResponses.clear(),
    db.viewSettings.clear(),
    db.friendRequestNotificationStates.clear(),
  ])
}

/**
 * 変更世代が一致する通常楽曲キャッシュを読み込む。
 * @param songsRevision - 期待する変更世代。
 * @returns 一致する場合は楽曲一覧、それ以外は null。
 */
const readCachedSongs = async (songsRevision: number) => {
  const cached = await readCachedSongsSnapshot()
  return cached?.revision === songsRevision ? cached.songs : null
}

/**
 * 変更世代が一致する WORLD'S END 楽曲キャッシュを読み込む。
 * @param songsRevision - 期待する変更世代。
 * @returns 一致する場合は楽曲一覧、それ以外は null。
 */
const readCachedWorldsendSongs = async (songsRevision: number) => {
  const cached = await readCachedWorldsendSongsSnapshot()
  return cached?.revision === songsRevision ? cached.songs : null
}

afterEach(async () => {
  await clearStores()
})

test('WORLD END楽曲キャッシュは変更世代が一致すると保存順で復元し不一致なら使わない', async () => {
  // Given: IDのソート順とは異なる順で保存された有効な楽曲キャッシュ。
  const songs = [worldsendSong, { ...worldsendSong, id: 'worldsend-song-0', title: '後続曲' }]
  await replaceCachedWorldsendSongs(songs, 1)

  // When: 一致する変更世代と異なる変更世代で読み込む。
  const matched = await readCachedWorldsendSongs(1)
  const mismatched = await readCachedWorldsendSongs(2)

  // Then: 一致時のみ保存順と内容を保って返す。
  assert.deepEqual(matched, songs)
  assert.equal(mismatched, null)
})

test('楽曲キャッシュは schemaVersion と revision が一致する場合だけ読み込まれること', async () => {
  // Given
  await replaceCachedSongs([song, previousIdSong], 1)

  // When
  const matched = await readCachedSongs(1)
  const mismatched = await readCachedSongs(2)

  // Then
  assert.deepEqual(matched, [song, previousIdSong])
  assert.equal(mismatched, null)
})

test("WORLD'S END の旧キャッシュに新曲フラグがなければ再取得すること", async () => {
  // Given
  const songsRevision = 1
  await replaceCachedWorldsendSongs([worldsendSong], songsRevision)
  const oldSong = { ...worldsendSong }
  delete (oldSong as Partial<WorldsendSongDTO>).is_new
  await db.worldsendSongs.put({ id: oldSong.id, sortOrder: 0, data: oldSong })

  // When
  const cached = await readCachedWorldsendSongs(songsRevision)

  // Then
  assert.equal(cached, null)
})

test('通常楽曲の旧キャッシュに要解禁フラグがなければ再取得すること', async () => {
  // Given: 要解禁フラグ追加前の形式で保存された通常楽曲キャッシュ。
  const songsRevision = 1
  await replaceCachedSongs([song], songsRevision)
  const oldSong = { ...song }
  delete (oldSong as Partial<SongDTO>).unlock_required
  await db.songs.put({ id: oldSong.id, sortOrder: 0, data: oldSong })

  // When
  const cached = await readCachedSongs(songsRevision)

  // Then
  assert.equal(cached, null)
})

test("WORLD'S END の旧キャッシュに要解禁フラグがなければ再取得すること", async () => {
  // Given: 要解禁フラグ追加前の形式で保存された WORLD'S END 楽曲キャッシュ。
  const songsRevision = 1
  await replaceCachedWorldsendSongs([worldsendSong], songsRevision)
  const oldSong = { ...worldsendSong }
  delete (oldSong as Partial<WorldsendSongDTO>).unlock_required
  await db.worldsendSongs.put({ id: oldSong.id, sortOrder: 0, data: oldSong })

  // When
  const cached = await readCachedWorldsendSongs(songsRevision)

  // Then
  assert.equal(cached, null)
})

test("楽曲キャッシュ無効化は通常楽曲とWORLD'S END楽曲をまとめて削除すること", async () => {
  // Given: 共通の変更世代で両方の楽曲キャッシュを保存する。
  const songsRevision = 1
  await replaceCachedSongs([song], songsRevision)
  await replaceCachedWorldsendSongs([worldsendSong], songsRevision)

  // When: 楽曲 CRUD 後のキャッシュ無効化を実行する。
  await clearCachedSongData()

  // Then: データと対応するメタデータが両方削除される。
  assert.equal(await db.songs.count(), 0)
  assert.equal(await db.worldsendSongs.count(), 0)
  assert.equal(await db.cacheMetadata.get('songs'), undefined)
  assert.equal(await db.cacheMetadata.get('worldsendSongs'), undefined)
})

test('楽曲キャッシュは順序情報がない旧形式の場合は読み込まれないこと', async () => {
  // Given
  await db.cacheMetadata.put({
    key: 'songs',
    schemaVersion: CLIENT_CACHE_SCHEMA_VERSION,
    songsRevision: 1,
    fetchedAt: '2026-06-16T12:00:00Z',
  })
  await db.songs.put({
    id: song.id,
    data: song,
  } as CachedSong)

  // When
  const cachedSongs = await readCachedSongs(1)

  // Then
  assert.equal(cachedSongs, null)
})

test('コースマスタキャッシュは専用updated-atが一致する場合だけ読み込まれること', async () => {
  // Given: コースマスタを専用更新日時とともに保存する。
  await replaceCachedCourses([course], '2026-07-15T09:00:00Z')

  // When: 一致する変更世代と異なる変更世代で読み込む。
  const matched = await readCachedCourses('2026-07-15T09:00:00Z')
  const mismatched = await readCachedCourses('2026-07-15T09:01:00Z')

  // Then: 一致する場合だけ保存順で復元される。
  assert.deepEqual(matched, [course])
  assert.equal(mismatched, null)
})

test('コースマスタキャッシュは専用schemaVersionがない旧形式の場合は読み込まれないこと', async () => {
  // Given: 現行メタデータと旧形式のコースマスタを保存する。
  await db.cacheMetadata.put({
    key: 'courses',
    schemaVersion: CLIENT_CACHE_SCHEMA_VERSION,
    courseSchemaVersion: COURSE_CACHE_SCHEMA_VERSION,
    coursesUpdatedAt: '2026-07-15T09:00:00Z',
    fetchedAt: '2026-07-15T09:00:00Z',
  })
  await db.courses.put({ id: course.id, sortOrder: 0, data: course } as CachedCourse)

  // When: キャッシュを読み込む。
  const cachedCourses = await readCachedCourses('2026-07-15T09:00:00Z')

  // Then: 旧形式のコースキャッシュは利用しない。
  assert.equal(cachedCourses, null)
})

test('コースマスタキャッシュは順序情報だけがない場合は読み込まれないこと', async () => {
  // Given: 現行スキーマの行から順序情報だけを欠落させる。
  await replaceCachedCourses([course], '2026-07-15T09:00:00Z')
  await db.courses.put({
    id: course.id,
    schemaVersion: COURSE_CACHE_SCHEMA_VERSION,
    data: course,
  } as CachedCourse)

  // When
  const cachedCourses = await readCachedCourses('2026-07-15T09:00:00Z')

  // Then
  assert.equal(cachedCourses, null)
})

test('コースマスタキャッシュはschemaVersionも順序情報もない旧形式を読み込まないこと', async () => {
  // Given: 両方の情報がない旧形式の行。
  await replaceCachedCourses([course], '2026-07-15T09:00:00Z')
  await db.courses.put({ id: course.id, data: course } as CachedCourse)

  // When
  const cachedCourses = await readCachedCourses('2026-07-15T09:00:00Z')

  // Then
  assert.equal(cachedCourses, null)
})

test('コースキャッシュの専用schemaVersion不一致は他のキャッシュを無効化しないこと', async () => {
  // Given: コース、楽曲、画面設定を現行バージョンで保存する。
  await replaceCachedCourses([course], '2026-07-15T09:00:00Z')
  await replaceCachedSongs([song], 1)
  await saveStandardRecordColumnsSetting(['title'])
  await db.cacheMetadata.update('courses', {
    courseSchemaVersion: COURSE_CACHE_SCHEMA_VERSION - 1,
  })

  // When: コースだけ専用schemaVersionが古い状態で読み込む。
  const cachedCourses = await readCachedCourses('2026-07-15T09:00:00Z')
  const cachedSongs = await readCachedSongs(1)
  const columns = await readStandardRecordColumnsSetting()

  // Then: コースだけ無効化し、楽曲と画面設定は利用できる。
  assert.equal(cachedCourses, null)
  assert.deepEqual(cachedSongs, [song])
  assert.deepEqual(columns, ['title'])
})

test('コースレコードキャッシュはマスタ情報を除いてユーザー単位で保存されること', async () => {
  // Given: マスタ情報を含むAPIレスポンスを保存する。
  await replaceCachedUserCourseRecords('alice', 'user-1', 1, courseRecordResponse)

  // When: 同じユーザー更新日時・統計世代でキャッシュを読み込む。
  const cached = await readCachedUserCourseRecords({
    username: 'alice',
    userUpdatedAt: 'user-1',
    statsRevision: 1,
  })
  const mismatchedStats = await readCachedUserCourseRecords({
    username: 'alice',
    userUpdatedAt: 'user-1',
    statsRevision: 2,
  })
  const stored = await db.userCourseRecords.get(JSON.stringify(['alice', course.id]))

  // Then: プレイ状態だけを復元し、名称などのマスタ情報は保存しない。統計世代不一致は読み込まない。
  assert.deepEqual(cached, {
    courses: [
      {
        id: course.id,
        score: 3_020_000,
        top_percent: null,
        is_clear: true,
        combo_lamp: 'FULL COMBO',
        updated_at: '2026-07-15T10:00:00Z',
      },
    ],
    meta: courseRecordResponse.meta,
  })
  assert.equal(mismatchedStats, null)
  assert.ok(stored)
  assert.deepEqual(stored.data, {
    id: 'course-1',
    score: 3_020_000,
    top_percent: null,
    is_clear: true,
    combo_lamp: 'FULL COMBO',
    updated_at: '2026-07-15T10:00:00Z',
  })
})

test('ユーザー API キャッシュは username と更新日時・変更世代・統計世代が一致する場合だけ読み込まれること', async () => {
  // Given
  await saveCachedUserRating('alice', 'user-1', 1, 10, rating)
  await saveCachedUserRecord('alice', 'user-1', 1, 10, record)

  // When
  const matchedRating = await readCachedUserRating({
    username: 'alice',
    userUpdatedAt: 'user-1',
    songsRevision: 1,
    statsRevision: 10,
  })
  const mismatchedRating = await readCachedUserRating({
    username: 'bob',
    userUpdatedAt: 'user-1',
    songsRevision: 1,
    statsRevision: 10,
  })
  const mismatchedStatsRating = await readCachedUserRating({
    username: 'alice',
    userUpdatedAt: 'user-1',
    songsRevision: 1,
    statsRevision: 11,
  })
  const matchedRecord = await readCachedUserRecord({
    username: 'alice',
    userUpdatedAt: 'user-1',
    songsRevision: 1,
    statsRevision: 10,
  })
  const mismatchedRecord = await readCachedUserRecord({
    username: 'bob',
    userUpdatedAt: 'user-1',
    songsRevision: 1,
    statsRevision: 10,
  })
  const mismatchedStatsRecord = await readCachedUserRecord({
    username: 'alice',
    userUpdatedAt: 'user-1',
    songsRevision: 1,
    statsRevision: 11,
  })

  // Then
  assert.deepEqual(matchedRating, rating)
  assert.equal(mismatchedRating, null)
  assert.equal(mismatchedStatsRating, null)
  assert.deepEqual(matchedRecord, record)
  assert.equal(mismatchedRecord, null)
  assert.equal(mismatchedStatsRecord, null)
})

const standardSongRecord = {
  is_played: true,
  is_op_target: true,
  updated_at: '2026-06-16T12:00:00Z',
  difficulty: 'MASTER',
  id: 'song-1',
  title: 'テスト楽曲',
  artist: 'テスト',
  const: 14.5,
  is_const_unknown: false,
  score: 1_009_500,
  rating: 17.14,
  overpower: 5.67,
  justice_count: null,
  overpower_percent: 98.2857,
  img: '',
  clear_lamp: 'CLEAR',
  combo_lamp: 'FULL COMBO',
  full_chain: null,
  slot: 'best',
} as const

const standardSongRecordKey = {
  username: 'alice',
  userUpdatedAt: 'user-1',
  songsRevision: 1,
  statsRevision: 10,
}

test('全件レコードキャッシュは1曲1譜面を曲単位で保存し、全件レスポンスとしては保存しないこと', async () => {
  // Given
  await saveCachedUserRecord('alice', 'user-1', 1, 10, {
    standard: [standardSongRecord],
    worldsend: [],
    meta: { updated_at: '2026-06-16T12:00:00Z' },
  })

  // When
  const cached = await readCachedStandardSongRecord(standardSongRecordKey, 'song-1')

  // Then
  assert.deepEqual(cached, [standardSongRecord])
  assert.equal(await db.userApiResponses.count(), 0)
})

test('全件レコードキャッシュは同じ曲の複数譜面をまとめ、別曲の譜面を混ぜずに曲単位で保存すること', async () => {
  // Given: 同じ曲の EXPERT・MASTER の間に別曲のレコードを挟む。
  const expertRecord = { ...standardSongRecord, difficulty: 'EXPERT', score: 1_000_000 } as const
  const otherSongRecord = { ...standardSongRecord, id: 'song-2', title: '別の楽曲' } as const
  await saveCachedUserRecord('alice', 'user-1', 1, 10, {
    standard: [expertRecord, otherSongRecord, standardSongRecord],
    worldsend: [],
    meta: { updated_at: '2026-06-16T12:00:00Z' },
  })

  // When
  const cached = await readCachedStandardSongRecord(standardSongRecordKey, 'song-1')
  const otherCached = await readCachedStandardSongRecord(standardSongRecordKey, 'song-2')

  // Then
  assert.deepEqual(cached, [expertRecord, standardSongRecord])
  assert.deepEqual(otherCached, [otherSongRecord])
})

test('全件レコードのメタデータを読み取った直後にキャッシュが削除されても空の成績を返さないこと', async (t) => {
  // Given: 1譜面分の全件レコードが保存されている。
  const saved = { ...record, standard: [standardSongRecord] }
  await saveCachedUserRecord('alice', 'user-1', 1, 10, saved)
  let deletion: Promise<void> | undefined
  const getMetadata: (key: CacheMetadataKey) => Promise<unknown> = db.cacheMetadata.get
  const get = t.mock.method(db.cacheMetadata, 'get', async (key: CacheMetadataKey) => {
    const metadata = await getMetadata.call(db.cacheMetadata, key)
    if (key === 'userRecord' && !deletion) {
      deletion = Dexie.ignoreTransaction(clearCachedUserApiResponses)
      // トランザクションの外では、次の読み取りの前に削除が完了できる。
      if (!Dexie.currentTransaction) await deletion
    }
    return metadata
  })

  // When: メタデータの読み取り直後に、別トランザクションがキャッシュの削除を要求する。
  const cached = await readCachedUserRecord(standardSongRecordKey)
  assert.ok(deletion)
  await deletion

  // Then: 削除前の完全な成績が返り、その後の読み取りはキャッシュなしになる。
  assert.deepEqual(cached, saved)
  get.mock.restore()
  assert.equal(await readCachedUserRecord(standardSongRecordKey), null)
})

test("WORLD'S END未プレイはキャッシュなしと区別して保存されること", async () => {
  // Given
  const match = {
    username: 'alice',
    userUpdatedAt: 'user-1',
    songsRevision: 1,
    statsRevision: 10,
  }
  await saveCachedWorldsendSongRecord(match, 'worldsend-1', null)

  // When
  const cachedNoPlay = await readCachedWorldsendSongRecord(match, 'worldsend-1')
  const missing = await readCachedWorldsendSongRecord(match, 'worldsend-2')

  // Then
  assert.equal(cachedNoPlay, null)
  assert.equal(missing, undefined)
})

test('ユーザーAPIキャッシュの全削除はレコード関連データを削除し、画面設定を保持すること', async () => {
  // Given
  await saveStandardRecordColumnsSetting(['title', 'score'])
  await saveCachedUserRating('alice', 'user-1', 1, 10, rating)
  await saveCachedUserRecord('alice', 'user-1', 1, 10, record)
  await saveCachedWorldsendSongRecord(
    {
      username: 'alice',
      userUpdatedAt: 'user-1',
      songsRevision: 1,
      statsRevision: 10,
    },
    'worldsend-1',
    null
  )
  await replaceCachedUserCourseRecords('alice', 'user-1', 10, courseRecordResponse)

  // When
  await clearCachedUserApiResponses()

  // Then
  assert.equal(await db.userApiResponses.count(), 0)
  assert.equal(await db.userSongRecords.count(), 0)
  assert.equal(await db.userCourseRecords.count(), 0)
  assert.equal(await db.cacheMetadata.get('userRecord'), undefined)
  assert.equal(await db.cacheMetadata.get('userCourseRecords'), undefined)
  assert.deepEqual(await readStandardRecordColumnsSetting(), ['title', 'score'])
})

test('集計値がない旧形式のレーティングキャッシュは読み込まれないこと', async () => {
  // Given
  await db.userApiResponses.put({
    key: 'userRating',
    username: 'alice',
    schemaVersion: CLIENT_CACHE_SCHEMA_VERSION,
    userUpdatedAt: 'user-1',
    songsRevision: 1,
    statsRevision: 10,
    fetchedAt: new Date().toISOString(),
    data: {
      best: [],
      best_candidate: [],
      new: [],
      new_candidate: [],
      meta: { updated_at: '2026-06-16T12:00:00Z' },
    },
  } as unknown as UserApiResponse)

  // When
  const cachedRating = await readCachedUserRating({
    username: 'alice',
    userUpdatedAt: 'user-1',
    songsRevision: 1,
    statsRevision: 10,
  })

  // Then
  assert.equal(cachedRating, null)
})

test('画面設定は現行 schemaVersion の保存値だけ読み込まれること', async () => {
  // Given
  await saveStandardRecordColumnsSetting(['title', 'score'])
  await db.viewSettings.put({
    key: 'standardRecordFilter',
    schemaVersion: CLIENT_CACHE_SCHEMA_VERSION - 1,
    savedAt: '2026-06-16T12:00:00Z',
    data: { title: 'old' },
  } as unknown as ViewSetting)

  // When
  const columns = await readStandardRecordColumnsSetting()
  const filter = await readStandardRecordFilterSetting()

  // Then
  assert.deepEqual(columns, ['title', 'score'])
  assert.equal(filter, null)
})

test('形式バージョン未記録の適用中フィルターは読み込み時にPLATINUM選択へRAINBOWを補うこと', async () => {
  // Given: RAINBOW追加前に保存された、形式バージョンのない通常・WORLD'S ENDの適用中フィルター。
  const legacyChainLamp = ['FULL CHAIN PLATINUM', 'FULL CHAIN GOLD', null]
  for (const key of ['standardRecordFilter', 'worldsendRecordFilter'] as const) {
    await db.viewSettings.put({
      key,
      schemaVersion: CLIENT_CACHE_SCHEMA_VERSION,
      savedAt: '2026-12-01T12:00:00Z',
      data: { chain_lamp: legacyChainLamp },
    } as unknown as ViewSetting)
  }

  // When
  const standard = await readStandardRecordFilterSetting()
  const worldsend = await readWorldsendRecordFilterSetting()

  // Then
  const expected = { chain_lamp: [...legacyChainLamp, 'FULL CHAIN RAINBOW'] }
  assert.deepEqual(standard, expected)
  assert.deepEqual(worldsend, expected)
})

test('保存し直した適用中フィルターはPLATINUMのみの選択を維持すること', async () => {
  // Given: 現行形式でRAINBOWを外してPLATINUMだけを選んだフィルターを保存する。
  const filter = { chain_lamp: ['FULL CHAIN PLATINUM'] } as unknown as FilterState
  await saveStandardRecordFilterSetting(filter)

  // When
  const restored = await readStandardRecordFilterSetting()

  // Then: RAINBOWは補われない。
  assert.deepEqual(restored, { chain_lamp: ['FULL CHAIN PLATINUM'] })
})

test("フォルダコードのない旧楽曲キャッシュは通常曲とWORLD'S ENDの両方で無効になる", async () => {
  // Given
  await replaceCachedSongs([song], 1)
  await replaceCachedWorldsendSongs([worldsendSong], 1)
  const legacySong = { ...song } as Partial<SongDTO>
  const legacyWorldsendSong = { ...worldsendSong } as Partial<WorldsendSongDTO>
  delete legacySong.name_folder_code
  delete legacyWorldsendSong.name_folder_code
  await db.songs.update(song.id, { data: legacySong as SongDTO })
  await db.worldsendSongs.update(worldsendSong.id, {
    data: legacyWorldsendSong as WorldsendSongDTO,
  })

  // When
  const normal = await readCachedSongs(1)
  const worldsend = await readCachedWorldsendSongs(1)

  // Then
  assert.equal(normal, null)
  assert.equal(worldsend, null)
})

test('変更世代を保存していない旧形式のユーザー API キャッシュは読み込まれないこと', async () => {
  // Given: レーティング・全件レコード・曲単位レコードを保存し、変更世代を取り除いて旧形式にする。
  await saveCachedUserRating('alice', 'user-1', 1, 10, rating)
  await saveCachedUserRecord('alice', 'user-1', 1, 10, record)
  const match = { username: 'alice', userUpdatedAt: 'user-1', songsRevision: 1, statsRevision: 10 }
  await saveCachedStandardSongRecord(match, 'song-1', [])
  await db.userApiResponses.update('userRating', { songsRevision: undefined } as never)
  await db.cacheMetadata.update('userRecord', { songsRevision: undefined })
  await db.userSongRecords.toCollection().modify((entry) => {
    delete (entry as Partial<typeof entry>).songsRevision
  })

  // When: 現行の変更世代で読み込む。
  const cachedRating = await readCachedUserRating(match)
  const cachedRecord = await readCachedUserRecord(match)
  const cachedSongRecord = await readCachedStandardSongRecord(match, 'song-1')

  // Then: いずれも不一致として扱い、API から再取得させる。
  assert.equal(cachedRating, null)
  assert.equal(cachedRecord, null)
  assert.equal(cachedSongRecord, null)
})

test('統計世代を保存していない旧形式のユーザー API・コースキャッシュは読み込まれないこと', async () => {
  // Given: 統計世代を保存したキャッシュから statsRevision だけを取り除いて旧形式にする。
  await saveCachedUserRating('alice', 'user-1', 1, 0, rating)
  await saveCachedUserRecord('alice', 'user-1', 1, 0, record)
  const match = { username: 'alice', userUpdatedAt: 'user-1', songsRevision: 1, statsRevision: 0 }
  await saveCachedStandardSongRecord(match, 'song-1', [])
  await replaceCachedUserCourseRecords('alice', 'user-1', 0, courseRecordResponse)
  await db.userApiResponses.update('userRating', { statsRevision: undefined } as never)
  await db.cacheMetadata.update('userRecord', { statsRevision: undefined })
  await db.cacheMetadata.update('userCourseRecords', { statsRevision: undefined })
  await db.userSongRecords.toCollection().modify((entry) => {
    delete (entry as Partial<typeof entry>).statsRevision
  })
  await db.userCourseRecords.toCollection().modify((entry) => {
    delete (entry as Partial<typeof entry>).statsRevision
  })

  // When: 統計世代 0 で読み込む。
  const cachedRating = await readCachedUserRating(match)
  const cachedRecord = await readCachedUserRecord(match)
  const cachedSongRecord = await readCachedStandardSongRecord(match, 'song-1')
  const cachedCourseRecords = await readCachedUserCourseRecords({
    username: 'alice',
    userUpdatedAt: 'user-1',
    statsRevision: 0,
  })

  // Then: いずれも不一致として扱い、API から再取得させる。
  assert.equal(cachedRating, null)
  assert.equal(cachedRecord, null)
  assert.equal(cachedSongRecord, null)
  assert.equal(cachedCourseRecords, null)
})

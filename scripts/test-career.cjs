const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

// Exercise the production modules without requiring a database or PartyServer room.
function load(file, mocks = {}) {
  const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const module = { exports: {} }
  const resolve = (id) => {
    if (id in mocks) return mocks[id]
    if (id === '@/lib/game/room-clock') return load('lib/game/room-clock.ts')
    if (id === '@/lib/game/career-pool') return load('lib/game/career-pool.ts')
    if (id === '@/lib/game/room-clock') return load('lib/game/room-clock.ts')
    if (id === '@/types/game') return load('types/game.ts')
    return require(id)
  }
  new Function('require', 'module', 'exports', source)(resolve, module, module.exports)
  return module.exports
}

// Loads a component with real '@/…' and relative modules, so the rendered markup is the shipped one.
function loadUi(file, mocks = {}) {
  const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', source)(id => {
    if (id in mocks) return mocks[id]
    if (id.startsWith('@/') || id.startsWith('.')) {
      const base = id.startsWith('@/') ? id.slice(2) : path.join(path.dirname(file), id)
      return loadUi(`${base}${fs.existsSync(path.join(__dirname, '..', `${base}.ts`)) ? '.ts' : '.tsx'}`, mocks)
    }
    return require(id)
  }, module, module.exports)
  return module.exports
}

const { CAREER_REVEAL_INTERVAL_MS } = load('types/game.ts')

test('full careers survive pagination, era selection, and legacy reveal settings', async () => {
  const rows = Array.from({ length: 1005 }, (_, i) => ({
    id: i + 1, player_id: i + 100, season_id: 19901991, points: 0, era: '1990s',
  }))
  // A long career crossing the selected era, deliberately returned newest first.
  for (let year = 2004; year >= 1980; year--) rows.push({
    id: rows.length + 1, player_id: 1, first_name: 'Test', last_name: 'Skater',
    season_id: year * 10000 + year + 1, points: year === 1990 ? 150 : 10,
    era: `${Math.floor(year / 10) * 10}s`, games_played: 80, goals: 5,
    assists: 5, penalty_minutes: 10, position_code: 'C',
    team_abbrevs: 'TST', team_names: 'Test',
  })
  rows.push({ ...rows.at(-1), id: rows.length + 1 })
  let pagesRead = 0
  const db = load('lib/data/database.ts', {
    'server-only': {},
    '@/lib/supabase/server': { createSupabaseClient: () => ({ from: () => ({
      select: () => {
        let selected = rows
        let start = 0, end = 999
        const query = {
          order: () => query,
          range: (a, b) => { start = a; end = b; return query },
          in: (_, ids) => { selected = selected.filter(row => ids.includes(row.player_id)); return query },
          then: (resolve) => { pagesRead++; return Promise.resolve({ data: selected.slice(start, end + 1), error: null, count: selected.length }).then(resolve) },
        }
        return query
      },
    }) }) },
  })
  const options = { minSeasons: 5, count: 1, eras: ['1990s'], difficultyTiers: ['easy'], maxReveals: 8, revealOrder: 'best-first' }
  const [career] = await db.getCareerQuestions(options)
  assert.equal(career.seasons.length, 25)
  assert.equal(career.fullCareer, true)
  assert.equal(career.seasons[0].season, '1980-81')
  assert.equal(career.seasons.at(-1).season, '2004-05')
  assert.equal(career.totalCareerPoints, 390)
  assert.equal(await db.getCareerPlayerCount(options), 1)
  assert.deepEqual(await db.getCareerQuestions({ ...options, excludePlayerIds: [1] }), [])
  assert.ok(pagesRead >= 7)
  for (const patch of [
    { eras: [] }, { difficultyTiers: [] }, { difficultyTiers: ['medium'] },
    { minSeasons: 26 }, { minSeasons: 25 }, { eras: ['2010s'] },
    { eras: ['1980s', '1990s'], difficultyTiers: ['easy', 'expert'] }, { excludePlayerIds: [1] },
  ]) {
    const filtered = { ...options, ...patch, count: 10000 }
    assert.equal(await db.getCareerPlayerCount(filtered), (await db.getCareerQuestions(filtered)).length,
      `preview and generation disagree: ${JSON.stringify(patch)}`)
  }

})

test('each season gets three seconds, including the last, using the shared start time', () => {
  assert.equal(CAREER_REVEAL_INTERVAL_MS, 3000)
  const originalTimeout = global.setTimeout
  const originalNow = Date.now
  try {
    for (const count of [1, 2, 25]) {
      const effects = [], calls = [], timers = []
      const { useHostStateMachine } = load('hooks/useHostStateMachine.ts', {
        react: { useEffect: effect => effects.push(effect), useState: () => [0, () => {}] },
      })
      Date.now = () => 100_000 + (count - 1) * 3000 + 250
      global.setTimeout = (callback, delay) => { timers.push({ callback, delay }); return 1 }
      const game = {
        gameMode: 'career', command: 'answering', questionStartsAt: new Date(100_000).toISOString(),
        careerSeasons: Array(25).fill({}), revealedSeasonCount: count, careerData: [],
      }
      useHostStateMachine(true, 'host', game, {
        revealNextCareerSeason: () => calls.push('season'),
        revealCareerAnswer: () => calls.push('answer'),
      })
      effects.forEach(effect => effect())
      assert.deepEqual(calls, [], 'the last season must not expire immediately')
      assert.equal(timers.length, 1)
      assert.equal(timers[0].delay, 2750, 'render latency must not extend the round')
      timers[0].callback()
      assert.deepEqual(calls, [count === 25 ? 'answer' : 'season'])
    }
  } finally { global.setTimeout = originalTimeout; Date.now = originalNow }
})

test('career countdown uses the full duration instead of the classic thirty seconds', () => {
  const { useQuestionTimeLeft } = load('hooks/useQuestionTimeLeft.ts', {
    react: { useEffect: () => {}, useState: () => [115_000, () => {}] },
  })
  const start = new Date(100_000).toISOString()
  assert.equal(useQuestionTimeLeft(start, true, 25 * 3000), 60)
  assert.equal(useQuestionTimeLeft(start, true), 15)
  assert.equal(useQuestionTimeLeft(start, true, 15_000, 0, new Date(102_000).toISOString()), 13)
  assert.equal(useQuestionTimeLeft(start, true, 15_000, 10_000), 10)
  assert.equal(useQuestionTimeLeft(new Date(1).toISOString(), true, 3000), 0)
})

test('only revealed rows render, and long careers fold the oldest seasons into one row', () => {
  const { CareerTable } = loadUi('components/ice/career.tsx')
  const seasons = Array.from({ length: 25 }, (_, i) => ({ id: String(i), playerId: 1, seasonId: i, season: `${1980 + i}-${String(81 + i).slice(-2)}`, teamAbbrevs: 'TST', points: 100 + i, gamesPlayed: 80, goals: 40, assists: 60, penaltyMinutes: 20 }))
  for (const count of [1, 12, 25, 1]) {
    const markup = renderToStaticMarkup(React.createElement(CareerTable, { seasons, shown: count, showYears: true, showTeam: false, fold: 12 }))
    if (count < 25) assert.ok(!markup.includes(seasons[count].season.replace('-', '–')), 'unrevealed seasons stay hidden')
    assert.ok(markup.includes(seasons[count - 1].season.replace('-', '–')), 'the newest season is shown')
    const rows = (markup.match(/class="grid items-center/g) || []).length
    assert.equal(rows, Math.min(count, 12), 'at most fold rows, the oldest folded into one summary row')
    if (count > 12) assert.match(markup, new RegExp(`${count - 11} earlier`))
    assert.ok(!markup.includes('/ 25'), 'the total career length must stay hidden')
    assert.ok(!markup.includes('opacity'), 'reveals must never hide the numbers')
  }
})

test('legacy room careers are restored without restarting the round', () => {
  const { useRefreshCareerData } = load('lib/party/mutations.ts', {
    './client': { useAction: type => require('./helpers/game-rules.cjs').actionFor(type, () => game) },
    '@/lib/avatar': {},
  })
  const originalNow = Date.now
  const seasons = Array.from({ length: 19 }, (_, i) => ({ id: String(i), seasonId: 1990 + i, playerId: 1 }))
  const career = { playerId: 1, seasons, fullCareer: true }
  const values = new Map(Object.entries({
    hostId: 'host', gameMode: 'career', command: 'answering', currentQuestionIndex: 0,
    questionStartsAt: new Date(100_000).toISOString(), revealedSeasonCount: 3,
    careerData: [{ playerId: 1, seasons: seasons.filter((_, i) => i % 3 === 0) }],
  }))
  const game = { get: key => values.get(key), set: (key, value) => values.set(key, value) }
  try {
    Date.now = () => 109_000
    const restore = useRefreshCareerData()
    restore({ requesterId: 'other', careers: [career] })
    assert.equal(values.get('careerData')[0].fullCareer, undefined)
    restore({ requesterId: 'host', careers: [career] })
    assert.equal(values.get('careerSeasons').length, 19)
    assert.equal(values.get('revealedSeasonCount'), 4)
    assert.equal(values.get('questionStartsAt'), new Date(100_000).toISOString())
    assert.equal(values.get('command'), 'answering')
  } finally { Date.now = originalNow }
})

test('career result shows GOAL with earned points from the history even when the live answer list is empty', () => {
  const { roundRows } = loadUi('lib/room-view.ts')
  const { RoundResult } = loadUi('components/ice/phone.tsx')
  const question = { firstName: 'Paul', lastName: 'Coffey', season: '1980-81' }
  const players = [{ id: 'me', name: 'Me', score: 100 }, { id: 'you', name: 'You', score: 0 }]
  const history = [{ question, playerAnswers: { me: { answer: 'Paul Coffey', correct: true, points: 100 } } }]
  const mine = roundRows(players, history[0], {}).find(r => r.player.id === 'me')
  assert.equal(mine.correct, true)
  assert.equal(mine.points, 100)
  assert.equal(mine.rank, 1)
  const markup = renderToStaticMarkup(React.createElement(RoundResult, { ...mine, answer: 'Paul Coffey', total: 100, streak: 1 }))
  assert.ok(markup.includes('GOAL'))
  assert.ok(markup.includes('+100'))
  assert.ok(!markup.includes('SAVED'))
  for (const answer of ['Wayne Gretzky', '']) {
    const row = roundRows(players, { question, playerAnswers: { me: { answer, correct: false, points: 0 } } }, {}).find(r => r.player.id === 'me')
    assert.equal(row.answer, answer || 'No answer')
    const resultMarkup = renderToStaticMarkup(React.createElement(RoundResult, { ...row, answer: 'Paul Coffey', total: 0, streak: 0 }))
    assert.ok(resultMarkup.includes('SAVED'))
    assert.ok(!resultMarkup.includes('GOAL'))
  }
})

test('career submission records the winner and preserves earlier wrong guesses in results', () => {
  const { TestList } = require('./helpers/game-rules.cjs')
  const question = { firstName: 'Paul', lastName: 'Coffey' }
  const players = new TestList([{ id: 'me', score: 0 }, { id: 'other', score: 0 }])
  const values = new Map(Object.entries({
    command: 'answering', gameMode: 'career', hostId: 'host', currentQuestion: question,
    buzzedInPlayerId: 'me', buzzedInSeasonCount: 7, careerSeasons: Array(22).fill({}),
    players, answers: { other: 'Wayne Gretzky' }, questionHistory: [], playedQuestions: new TestList([]),
  }))
  const game = { get: key => values.get(key), set: (key, value) => values.set(key, value) }
  const mutations = load('lib/party/mutations.ts', {
    './client': { useAction: type => require('./helpers/game-rules.cjs').actionFor(type, () => game) },
    '@/lib/avatar': {},
  })
  mutations.useSubmitCareerAnswer()({ playerId: 'me', answer: 'Paul Coffey' })
  assert.equal(values.get('answers').me, 'Paul Coffey')
  const results = values.get('questionHistory')[0].playerAnswers
  assert.deepEqual(results.me, { answer: 'Paul Coffey', correct: true, points: 100 })
  assert.deepEqual(results.other, { answer: 'Wayne Gretzky', correct: false, points: 0 })
  assert.equal(players.get(0).score, 100)
  // Timeout must preserve a wrong answer too.
  values.set('command', 'answering')
  mutations.useRevealCareerAnswer()('host')
  assert.equal(values.get('questionHistory').at(-1).playerAnswers.other.answer, 'Wayne Gretzky')
})

test('buzzing blocks season reveals and expiry, then preserves the remaining reveal interval', () => {
  const { TestList } = require('./helpers/game-rules.cjs')
  const values = new Map(Object.entries({
    command: 'answering', gameMode: 'career', hostId: 'host', buzzedInPlayerId: '',
    lockedOutPlayers: [], revealedSeasonCount: 1, careerSeasons: Array(5).fill({}),
    currentQuestion: { firstName: 'Paul', lastName: 'Coffey' },
    players: new TestList([{ id: 'me', score: 0 }]), playedQuestions: new TestList([]),
    questionStartsAt: new Date(100_000).toISOString(),
  }))
  const game = { get: key => values.get(key), set: (key, value) => values.set(key, value) }
  const mutations = load('lib/party/mutations.ts', {
    './client': { useAction: type => require('./helpers/game-rules.cjs').actionFor(type, () => game) },
    '@/lib/avatar': {},
  })
  const originalNow = Date.now
  try {
    Date.now = () => 102_000 // one second remains before the next season
    mutations.useBuzzIn()({ playerId: 'me' })
    Date.now = () => 112_000 // spends ten seconds answering
    mutations.useRevealNextCareerSeason()('host')
    assert.equal(values.get('revealedSeasonCount'), 1)
    mutations.useRevealCareerAnswer()('host')
    assert.equal(values.get('command'), 'answering')
    mutations.useSubmitCareerAnswer()({ playerId: 'me', answer: 'Wrong' })
    assert.equal(values.get('buzzedInPlayerId'), '')
    assert.equal(values.get('careerPausedAt'), '')
    assert.equal(values.get('careerPausedDurationMs'), 10_000)
    const effects = [], timers = []
    const originalTimeout = global.setTimeout
    try {
      global.setTimeout = (callback, delay) => { timers.push({ callback, delay }); return 1 }
      const { useHostStateMachine } = load('hooks/useHostStateMachine.ts', {
        react: { useEffect: effect => effects.push(effect), useState: () => [0, () => {}] },
      })
      useHostStateMachine(true, 'host', Object.fromEntries(values), {
        revealNextCareerSeason: () => {}, revealCareerAnswer: () => {},
      })
      effects.forEach(effect => effect())
      assert.equal(timers.length, 1)
      assert.equal(timers[0].delay, 1000)
    } finally { global.setTimeout = originalTimeout }
  } finally { Date.now = originalNow }
})

test('only the buzzer can cancel, without a penalty, and can buzz again', () => {
  const values = new Map(Object.entries({
    command: 'answering', gameMode: 'career', buzzedInPlayerId: 'me', buzzedInSeasonCount: 2,
    careerPausedAt: new Date(100_000).toISOString(), careerPausedDurationMs: 2000,
    lockedOutPlayers: [], answers: {}, revealedSeasonCount: 2,
  }))
  const game = { get: key => values.get(key), set: (key, value) => values.set(key, value) }
  const mutations = load('lib/party/mutations.ts', {
    './client': { useAction: type => require('./helpers/game-rules.cjs').actionFor(type, () => game) },
    '@/lib/avatar': {},
  })
  const originalNow = Date.now
  try {
    Date.now = () => 105_000
    const cancel = mutations.useCancelCareerBuzz()
    cancel({ playerId: 'other' })
    assert.equal(values.get('buzzedInPlayerId'), 'me')
    cancel({ playerId: 'me' })
    assert.equal(values.get('buzzedInPlayerId'), '')
    assert.equal(values.get('careerPausedAt'), '')
    assert.equal(values.get('careerPausedDurationMs'), 7000)
    assert.deepEqual(values.get('lockedOutPlayers'), [])
    assert.deepEqual(values.get('answers'), {})
    assert.equal(values.get('revealedSeasonCount'), 2)
    mutations.useBuzzIn()({ playerId: 'me' })
    assert.equal(values.get('buzzedInPlayerId'), 'me')
    assert.equal(values.get('buzzedInSeasonCount'), 2)
  } finally { Date.now = originalNow }
})

test('career answer totals include every season exactly once', () => {
  const { careerTotals } = load('lib/game/career-totals.ts')
  const first = { seasonId: 19901991, gamesPlayed: 77, goals: 31, assists: 48, points: 79, penaltyMinutes: 66 }
  const second = { seasonId: 19911992, gamesPlayed: 80, goals: 32, assists: 54, points: 86, penaltyMinutes: 72 }
  assert.deepEqual(careerTotals([first, second, { ...second }]), {
    seasons: 2, gamesPlayed: 157, goals: 63, assists: 102, points: 165, penaltyMinutes: 138,
  })
})

test('setup cannot continue while pool eligibility is unknown', () => {
  const { default: Setup } = loadUi('app/[roomId]/setup/page.tsx', {
    react: { ...React, useState: initial => [initial, () => {}], useEffect: () => {} },
    'next/navigation': { useRouter: () => ({}) },
    '@/lib/party/client': { useStorage: () => ({ hostId: '' }) },
    '@/lib/party/mutations': { useSaveSettings: () => () => {} },
    '@/components/game/AnimatedPoolCount': { AnimatedPoolCount: ({ count }) => React.createElement('span', null, count) },
    '@/hooks/useSetupPool': { useSetupPool: () => ({ count: null, loading: true, error: false }) },
    '@/lib/guest': {},
  })
  const markup = renderToStaticMarkup(React.createElement(Setup, { params: Promise.resolve({ roomId: 'TEST' }) }))
  assert.match(markup, /<button[^>]*disabled=""[^>]*>Open lobby/)
  assert.match(markup, /Checking the pool/)
})

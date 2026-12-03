const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { TestList, TestRecord } = require('./helpers/game-rules.cjs')

function load(file, mocks = {}) {
  const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', source)(id => {
    if (id in mocks) return mocks[id]
    if (id.startsWith('@/') || id.startsWith('.')) {
      const base = id.startsWith('@/') ? id.slice(2) : path.join(path.dirname(file), id)
      return load(`${base}${fs.existsSync(path.join(__dirname, '..', `${base}.ts`)) ? '.ts' : '.tsx'}`, mocks)
    }
    return require(id)
  }, module, module.exports)
  return module.exports
}

const seasons = [
  { playerId: 1, seasonId: 20052006, season: '2005-06', era: '2000s', teamAbbrevs: 'PIT', gamesPlayed: 81, goals: 39, assists: 63, points: 102, penaltyMinutes: 110 },
  { playerId: 1, seasonId: 20062007, season: '2006-07', era: '2000s', teamAbbrevs: 'PIT', gamesPlayed: 79, goals: 36, assists: 84, points: 120, penaltyMinutes: 60 },
  { playerId: 1, seasonId: 20072008, season: '2007-08', era: '2000s', teamAbbrevs: 'PIT', gamesPlayed: 53, goals: 24, assists: 48, points: 72, penaltyMinutes: 39 },
]

test('hidden years render chronological season numbers on phone and TV tables; default/reveal shows dates', () => {
  const { CareerTable } = load('components/ice/career.tsx')
  for (const size of ['phone', 'tv']) {
    const hidden = renderToStaticMarkup(React.createElement(CareerTable, { size, seasons, shown: 2, showYears: false, showTeam: false }))
    assert.match(hidden, /Season 1/)
    assert.match(hidden, /Season 2/)
    assert.ok(!hidden.includes('Season 3'))
    assert.ok(!/2005|2006|2007|2008/.test(hidden), 'hidden years must not leak into visible or accessible markup')
    assert.ok(hidden.indexOf('102') < hidden.indexOf('120'), 'stats remain chronological')
    const visible = renderToStaticMarkup(React.createElement(CareerTable, { size, seasons, shown: 3, showYears: true, showTeam: false }))
    for (const season of seasons) assert.ok(visible.includes(season.season.replace('-', '–')))
    assert.ok(!visible.includes('Season 1'))
  }
})

test('Era visibility, hint buttons and revealed values stay consistent on the phone and the shared screen', () => {
  const { PhoneHints } = load('components/ice/phone.tsx')
  const { TvCareer } = load('components/ice/tv-modes.tsx')
  const all = [
    { type: 'team', label: 'Team', value: 'In the table' },
    { type: 'position', label: 'Position', value: 'Centre' },
    { type: 'era', label: 'Era', value: '2000s' },
  ]
  const phone = renderToStaticMarkup(React.createElement(PhoneHints, { hints: all, used: ['era', 'team'], onUse: () => {} }))
  assert.match(phone, /In the table/)
  assert.match(phone, /2000s/)
  assert.match(phone, /Position hint/, 'unused hints stay as buttons')
  const question = { playerId: 1, firstName: 'Sidney', lastName: 'Crosby', positionCode: 'C', season: '2005-06' }
  const tv = (careerShowYears, hintsEnabled = true) => renderToStaticMarkup(React.createElement(TvCareer, {
    game: { revealedSeasonCount: 2, hintsUsed: ['era', 'team'], careerShowYears, hintsEnabled, answeredAt: {} },
    players: [], seasons, question, revealing: false, penalties: {}, history: [], nextButton: null,
  }))
  const shown = tv(true)
  assert.ok(!shown.includes('2000s') && !/>Era</.test(shown), 'Era hint is omitted while years are shown')
  assert.match(shown, /In the table/)
  assert.match(tv(false), /2000s/)
  assert.ok(!/In the table/.test(tv(true, false)), 'no hint slots with hints off')
})

function room(overrides = {}) {
  const game = new TestRecord({ hostId: 'host', bossId: 'boss', gameMode: 'career', players: new TestList([]), hintsEnabled: true, hintsUsed: [], ...overrides })
  const mutations = load('lib/party/mutations.ts', {
    './client': { useAction: type => require('./helpers/game-rules.cjs').actionFor(type, () => game) },
    '@/lib/avatar': {},
  })
  return { game, mutations }
}

test('room mutations reject redundant Era requests, including older rooms; hidden-year and Classic hints still work', () => {
  for (const careerShowYears of [undefined, true, false]) {
    const { game, mutations } = room({ careerShowYears })
    mutations.useRequestHint()({ hintType: 'era' })
    assert.deepEqual(game.get('hintsUsed'), careerShowYears === false ? ['era'] : [])
    mutations.useRequestHint()({ hintType: 'team' })
    assert.ok(game.get('hintsUsed').includes('team'))
  }
  const classic = room({ gameMode: 'classic' })
  classic.mutations.useRequestHint()({ hintType: 'era' })
  assert.deepEqual(classic.game.get('hintsUsed'), ['era'])
  const disabled = room({ careerShowYears: false, hintsEnabled: false })
  disabled.mutations.useRequestHint()({ hintType: 'era' })
  assert.deepEqual(disabled.game.get('hintsUsed'), [])
})

test('authorized settings save persists year preference and forces typed Career answers; old configs default to years', () => {
  const { DEFAULT_SETUP } = load('types/game.ts')
  assert.equal(DEFAULT_SETUP.careerShowYears, true)
  const { game, mutations } = room()
  const config = { ...DEFAULT_SETUP, gameMode: 'career', careerShowYears: false }
  const save = mutations.useSaveSettings()
  save({ config, requesterId: 'other' })
  assert.equal(game.get('careerShowYears'), undefined)
  save({ config, requesterId: 'host' })
  assert.equal(game.get('careerShowYears'), false)
  assert.equal(game.get('answerMode'), 'freetext')
  mutations.useRematch()('host')
  assert.equal(game.get('careerShowYears'), false, 'rematches retain the setting')
  const { careerShowYears, ...legacyConfig } = config
  save({ config: legacyConfig, requesterId: 'boss' })
  assert.equal(game.get('careerShowYears'), true)
  save({ config: DEFAULT_SETUP, requesterId: 'host' })
  assert.equal(game.get('answerMode'), 'multiplechoice', 'Classic answer choices remain configurable')
})

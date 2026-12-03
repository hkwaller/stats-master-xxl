const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { TestRecord } = require('./helpers/game-rules.cjs')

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

test('Power Plays are disabled in saved settings outside Classic', () => {
  const { DEFAULT_SETUP } = load('types/game.ts')
  const game = new TestRecord({ hostId: 'host' })
  const { useSaveSettings } = load('lib/party/mutations.ts', {
    './client': { useAction: type => require('./helpers/game-rules.cjs').actionFor(type, () => game) },
    '@/lib/avatar': {},
  })
  for (const gameMode of ['classic', 'career', 'h2h', 'higher-lower']) {
    useSaveSettings()({ requesterId: 'host', config: { ...DEFAULT_SETUP, gameMode, powerupsEnabled: true } })
    assert.equal(game.get('powerupsEnabled'), gameMode === 'classic')
  }
  useSaveSettings()({ requesterId: 'host', config: { ...DEFAULT_SETUP, powerupsEnabled: false } })
  assert.equal(game.get('powerupsEnabled'), false)
})

// The old hover help (PowerPlayHelp) is gone: each powerup now explains itself in a
// confirm sheet before it is used, and the tile says why it is unavailable.
function tray(props, confirming = null) {
  const { PowerupTray } = load('components/ice/phone.tsx', {
    react: { ...React, useEffect: () => {}, useState: () => [confirming, () => {}] },
  })
  return renderToStaticMarkup(React.createElement(PowerupTray, {
    charges: { eliminate: 1, doubledown: 1, freeze: 1, extrahint: 1 },
    answerMode: 'multiplechoice', revealMode: 'timed', frozen: false, activeType: null, answered: false,
    onActivate: () => {}, ...props,
  }))
}

test('using a powerup first explains what it does, in a confirm sheet', () => {
  const closed = tray({})
  assert.doesNotMatch(closed, /role="dialog"/)
  const { POWERUP_DETAILS } = load('lib/game/powerups.ts')
  for (const [kind, name] of [['eliminate', 'Cut'], ['doubledown', 'Double down'], ['freeze', 'Freeze'], ['extrahint', 'Rush']]) {
    const markup = tray({}, kind)
    assert.match(markup, /role="dialog"/)
    assert.ok(markup.includes(`aria-label="Use ${name}"`), name)
    assert.ok(markup.includes(POWERUP_DETAILS[kind].description.replace(/'/g, '&#x27;')), `${name} description`)
    assert.match(markup, /One per game/)
    assert.match(markup, />Use it</)
    assert.match(markup, />Cancel</)
  }
  assert.ok(tray({}, 'freeze').includes('answer timer keeps running'))
})

test('in-game powerups have names, remaining uses and the reason they are unavailable', () => {
  const ready = tray({})
  for (const name of ['Cut', 'Double down', 'Freeze', 'Rush']) assert.ok(ready.includes(`aria-label="${name}: 1 left"`), name)
  const formats = tray({ answerMode: 'freetext', revealMode: 'instant', charges: { eliminate: 1, doubledown: 0, freeze: 1, extrahint: 1 } })
  assert.match(formats, /aria-label="Cut: Multiple choice only"/)
  assert.match(formats, /aria-label="Double down: Used"/)
  assert.match(formats, /aria-label="Freeze: Column reveal only"/)
  assert.match(formats, /aria-label="Rush: Column reveal only"/)
  const frozen = tray({ frozen: true })
  assert.match(frozen, /aria-label="Freeze: Already frozen"/)
  assert.match(frozen, /aria-label="Rush: Not while frozen"/)
  assert.match(tray({ activeType: 'doubledown', charges: { eliminate: 1, doubledown: 0, freeze: 1, extrahint: 1 } }), /aria-label="Double down: On: ×2 or −50"/)
  // Unavailable tiles never fire, and say so to assistive tech.
  assert.match(formats, /aria-disabled="true"[^>]*aria-label="Cut: Multiple choice only"/)
})

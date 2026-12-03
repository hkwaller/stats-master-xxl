const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

function load(file, resolve = require) {
  const source = ts.transpileModule(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2017, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText
  const module = { exports: {} }
  new Function('require', 'module', 'exports', source)(resolve, module, module.exports)
  return module.exports
}

const question = {
  id: 1, playerId: 8448624, seasonId: 19811982, season: '1981-82', firstName: 'Guy', lastName: 'Lafleur',
  teamAbbrevs: 'MTL', teamNames: 'Montreal Canadiens', positionCode: 'R', gamesPlayed: 80, goals: 56,
  assists: 80, points: 136, penaltyMinutes: 20, difficulty: 'medium',
}
const choices = ['Guy Lafleur', 'Dennis Maruk', 'Mike Bossy', 'Wayne Gretzky']

// Loads a module with real '@/…' and relative imports (used for components rendered for real).
function loadReal(file, mocks = {}) {
  return load(file, id => {
    if (id in mocks) return mocks[id]
    if (id.startsWith('@/') || id.startsWith('.')) {
      const base = id.startsWith('@/') ? id.slice(2) : path.join(path.dirname(file), id)
      return loadReal(`${base}${fs.existsSync(path.join(__dirname, '..', `${base}.ts`)) ? '.ts' : '.tsx'}`, mocks)
    }
    return require(id)
  })
}

function renderSharedScreen(command, controller = true, hintsUsed = []) {
  let stateIndex = 0
  const props = {}
  const photoRequests = []
  const components = new Proxy({}, { get: (_, name) => p => {
    ;(props[name] ??= []).push(p)
    return React.createElement('div', null, p.children)
  } })
  const game = {
    hostId: 'host', gameMode: 'classic', command, currentQuestion: question,
    players: [], questionHistory: [], choices, revealedColumns: 5,
    answers: {}, questionCount: 10, answerMode: 'multiplechoice', hintsEnabled: true, hintsUsed,
  }
  const Page = load('app/[roomId]/game/page.tsx', dep => {
    if (dep === 'react') return { ...React, useEffect: () => {},
      useState: () => [['ROOM', controller ? 'host' : 'viewer'][stateIndex++], () => {}] }
    if (dep === 'next/navigation') return { useRouter: () => ({}) }
    if (dep === '@/lib/party/client') return { useStorage: selector => selector({ game }) }
    if (dep === '@/lib/party/mutations') return new Proxy({}, { get: () => () => () => {} })
    if (dep === '@/hooks/useHostStateMachine') return { useHostStateMachine: () => {} }
    if (dep === '@/hooks/useCareerPenalties') return { useCareerPenalties: () => ({}) }
    if (dep === '@/hooks/useQuestionTimeLeft') return { useQuestionTimeLeft: () => 0 }
    if (dep === '@/lib/guest') return { getOrCreateGuest: () => ({ id: 'host' }) }
    if (dep === '@/lib/game/room-clock') return { questionPausedAt: () => undefined }
    if (dep === '@/lib/data/player-photos') return { getPlayerPhoto: (id, season) => {
      photoRequests.push([id, season])
      return { src: `/player-photos/${id}.jpg`, creator: 'Test', sourceUrl: '#', license: 'CC', licenseUrl: '#' }
    } }
    if (dep === '@/lib/room-view') return loadReal('lib/room-view.ts')
    if (dep === '@/types/game') return loadReal('types/game.ts')
    if (dep === 'lucide-react' || dep.startsWith('@/components/')) return components
    return require(dep)
  }).default
  const markup = renderToStaticMarkup(React.createElement(Page, { params: Promise.resolve({ roomId: 'ROOM' }) }))
  return { markup, props, photoRequests }
}

test('Classic choices on the phone keep A–D order and lock one answer in', () => {
  const { ChoiceList } = loadReal('components/ice/phone.tsx')
  const render = p => renderToStaticMarkup(React.createElement(ChoiceList, { choices, onPick: () => {}, ...p }))
  const letters = markup => Array.from(markup.matchAll(/sm-answer__key" aria-hidden="true">([A-D])</g), m => m[1])
  assert.deepEqual(letters(render()), ['A', 'B', 'C', 'D'])
  const locked = render({ selected: choices[1] })
  assert.match(locked, /Locked in/)
  assert.equal((locked.match(/Locked in/g) || []).length, 1, 'only your pick says Locked in')
  assert.equal((locked.match(/disabled=""/g) || []).length, 4, 'one answer, no changes')
  assert.match(render({ cut: [choices[3]] }), /line-through|sm-answer--cut[^>]*>[\s\S]*Cut/)
  const reveal = render({ selected: choices[1], correct: choices[0] })
  assert.match(reveal, /sm-answer--right[\s\S]*Guy Lafleur/)
  assert.match(reveal, /sm-answer--wrong[\s\S]*Dennis Maruk/)
})

test('classic shared screen reveals the player in place, with Next round for controllers only', () => {
  const { markup, props } = renderSharedScreen('revealing')
  assert.match(markup, /Guy<br\/>Lafleur/)
  const footer = renderToStaticMarkup(props.TvResults[0].footer)
  assert.match(footer, /<button[^>]*>Next round/)
  assert.equal(props.TvTopBar[0].controls, null, 'no pause, skip or reveal during the reveal')
  const viewer = renderSharedScreen('revealing', false)
  assert.doesNotMatch(renderToStaticMarkup(viewer.props.TvResults[0].footer), /<button/)
  assert.ok(renderSharedScreen('answering').props.TvTopBar[0].controls, 'controller gets pause, skip and reveal while answering')
  assert.equal(renderSharedScreen('answering', false).props.TvTopBar[0].controls, null)
})

test('the shared screen requests an available photo only on reveal', () => {
  assert.deepEqual(renderSharedScreen('answering').photoRequests, [])
  const reveal = renderSharedScreen('revealing')
  assert.deepEqual(reveal.photoRequests, [[question.playerId, question.season]])
  assert.match(reveal.markup, /<img[^>]*src="\/player-photos\/8448624\.jpg"/)

  const { getPlayerPhoto } = load('lib/data/player-photos.ts', name => ({ default: require(`../lib/data/${name}`) }))
  assert.equal(getPlayerPhoto(0), undefined)
  assert.equal(getPlayerPhoto(8478402).src, '/player-photos/8478402.jpg')
  assert.ok(fs.existsSync(path.join(__dirname, '../public/player-photos/8478402.jpg')))
  const [[id, photo]] = Object.entries(require('../lib/data/imported-player-photos.json'))
  assert.match(getPlayerPhoto(Number(id)).src, /wikimedia\.org/)
  assert.ok(photo.creator)
  assert.equal(new URL(photo.sourceUrl).origin, 'https://commons.wikimedia.org')
  assert.equal(new URL(photo.licenseUrl).origin, 'https://creativecommons.org')
})

test('classic season, team and position stay hidden until their shared hint or the reveal', () => {
  const slot = (r, label) => r.props.HintSlot.find(p => p.label === label).value
  const hidden = renderSharedScreen('answering', true, ['team', 'position'])
  assert.equal(slot(hidden, 'Era'), null)
  assert.doesNotMatch(hidden.markup, /1981[–-]82/)
  assert.equal(slot(hidden, 'Team'), 'Montreal Canadiens')
  assert.equal(slot(hidden, 'Position'), 'Right wing')

  const hinted = renderSharedScreen('answering', true, ['era'])
  assert.equal(slot(hinted, 'Era'), '1981–82')
  assert.equal(slot(hinted, 'Team'), null)
  assert.equal(slot(hinted, 'Position'), null)

  assert.match(renderSharedScreen('revealing').markup, /1981–82/)
})

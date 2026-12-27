import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import Ajv from 'ajv'
import addFormats from 'ajv-formats'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')

const schema = JSON.parse(readFileSync(join(root, 'docs/schema/question.schema.json'), 'utf-8'))
const ajv = new Ajv({ allErrors: true })
addFormats(ajv)
const validate = ajv.compile(schema)

const dir = join(root, 'src/data/questions')
const files = readdirSync(dir).filter(f => f.endsWith('.json')).sort()

assert.deepEqual(files, ['d1.json', 'd2.json', 'd3.json', 'd4.json', 'd5.json', 'd6.json', 'd7.json'])
const officialHosts = ['docs.github.com', 'git-scm.com', 'learn.microsoft.com', 'resources.github.com']

function checkSource(ref, id) {
  const url = new URL(ref.url)
  assert.ok(ref.title && url.protocol === 'https:' && officialHosts.includes(url.hostname), id)
}

let hasError = false
const allIds = []

for (const file of files) {
  const path = join(dir, file)
  const data = JSON.parse(readFileSync(path, 'utf-8'))

  // JSON Schema バリデーション
  if (!validate(data)) {
    console.error(`❌ ${file}: スキーマエラー`)
    for (const err of validate.errors) {
      console.error(`   ${err.instancePath} ${err.message}`)
    }
    hasError = true
    continue
  }

  assert.ok(data.length, file)
  for (const q of data) {
    const ids = new Set(q.choices.map(c => c.id))
    assert.equal(ids.size, q.choices.length, q.id)
    assert.equal(new Set(q.choices.map(c => c.text)).size, q.choices.length, q.id)
    assert.equal(new Set(q.correctChoiceIds).size, q.correctChoiceIds.length, q.id)
    assert.ok(q.correctChoiceIds.every(id => ids.has(id)), q.id)
    const quotedAnswer = q.explanation.match(/^正解は「(.+?)」です/u)?.[1]
    if (quotedAnswer && q.questionType === 'single-choice') {
      const correct = q.choices.find(c => c.id === q.correctChoiceIds[0])
      assert.equal(quotedAnswer, correct.text, q.id + ' の解説が正しい選択肢を引用していません')
    }
    checkSource(q.references[0], q.id)
  }

  // ID の重複チェック（ファイル内・ファイル間）
  for (const q of data) {
    if (allIds.includes(q.id)) {
      console.error(`❌ ${file}: ID重複 "${q.id}"`)
      hasError = true
    } else {
      allIds.push(q.id)
    }
  }

  // domainId とファイル名の整合性チェック
  const expectedDomain = file.replace('.json', '').toUpperCase()
  for (const q of data) {
    if (q.domainId !== expectedDomain) {
      console.error(`❌ ${file}: domainId "${q.domainId}" がファイル名 "${file}" と一致しません`)
      hasError = true
    }
  }

  // questionType と correctChoiceIds 件数の整合性チェック
  for (const q of data) {
    if (q.questionType === 'single-choice' && q.correctChoiceIds.length !== 1) {
      console.error(`❌ ${file}: ${q.id} は single-choice ですが correctChoiceIds が ${q.correctChoiceIds.length} 件です`)
      hasError = true
    }
    if (q.questionType === 'multiple-choice' && q.correctChoiceIds.length < 2) {
      console.error(`❌ ${file}: ${q.id} は multiple-choice ですが correctChoiceIds が ${q.correctChoiceIds.length} 件しかありません`)
      hasError = true
    }
  }

  console.log(`✅ ${file}: ${data.length}問 OK`)
}

if (hasError) process.exit(1)

const cases = JSON.parse(readFileSync(join(root, 'src/data/cases.json'), 'utf-8'))
const topics = new Map()
const nonempty = value => typeof value === 'string' && value.trim().length > 0
assert.ok(Array.isArray(cases) && cases.length)
for (const q of cases) {
  const item = q.caseStudy
  assert.ok(q.id.startsWith('case-') && !allIds.includes(q.id), q.id)
  allIds.push(q.id)
  assert.ok([q.prompt, q.explanation, q.domain, item.topicID, item.topicTitle,
    item.situation, item.decidingFactor].every(nonempty), q.id)
  assert.ok(q.choices.length === 4 && q.choices.every(nonempty) && new Set(q.choices).size === 4, q.id)
  const indices = [0, 1, 2, 3]
  assert.ok(indices.includes(q.answer) && !q.answers && indices.includes(item.contrastWith)
    && item.contrastWith !== q.answer, q.id)
  assert.deepEqual(item.comparisons.map(c => c.choice).sort(), indices, q.id)
  assert.ok(item.comparisons.every(c => nonempty(c.condition)), q.id)
  const previous = topics.get(item.topicID)
  assert.equal(item.previousCaseID, previous?.id, q.id)
  assert.ok(previous ? nonempty(item.changeFromPrevious) : item.changeFromPrevious === undefined, q.id)
  topics.set(item.topicID, q)
  if (q.source) checkSource(q.source, q.id)
}

console.log(`✅ cases.json: ${topics.size}テーマ・${cases.length}ケース`)
console.log(`合計: ${allIds.length}問`)

// Optional local comparison. Use the actual application mapping so the two
// repositories can be built independently without publishing the iOS project.
if (process.argv[2]) {
  const resources = join(process.argv[2], 'GH900Study/Resources')
  const ios = [...files.map(file => join('questions', file)), 'cases.json']
    .flatMap(file => JSON.parse(readFileSync(join(resources, file), 'utf-8')))
  const { createServer } = await import('vite')
  const vite = await createServer({
    root,
    configFile: false,
    server: { middlewareMode: true, watch: null, ws: false, hmr: false },
    optimizeDeps: { noDiscovery: true },
  })
  try {
    const { questions } = await vite.ssrLoadModule('/src/study.ts')
    assert.equal(questions.length, ios.length)
    questions.forEach((question, index) => assert.deepEqual(question, ios[index], question.id))
    console.log(`✅ iOS版と${questions.length}問の内容・順序が一致しました`)
  } finally {
    await vite.close()
  }
}

const express = require('express')
const { createHash } = require('node:crypto')
const db = require('../../dal/db')
const router = express.Router({ mergeParams: true })

const examples = [
  ['Софія', 5, 'Була зранку. Встигла зробити всю програму до роботи, без черги на тренажери.'],
  ['Тарас', 4, 'Увечері довелося трохи почекати на лаву. Наступного разу спробую прийти раніше.'],
  ['Олена', 5, 'Уперше прийшла сама. Тренер показав, як відрегулювати сидіння, і далі вже було легко.'],
  ['Максим', 4, 'Сподобалося місце для розминки. Після силових там зручно зробити розтяжку.'],
]

router.use(async (req, res, next) => {
  const key = req.get('X-Chat-Guest') || ''
  const gymId = Number(req.params.gymId)
  if (!Number.isInteger(gymId) || gymId < 1 || gymId > 2147483647) return res.sendStatus(400)
  if (!/^[a-f0-9]{64}$/.test(key)) return res.sendStatus(401)
  if (!await db.gym.findUnique({ where: { id: gymId }, select: { id: true } })) return res.sendStatus(404)
  req.gymId = gymId
  req.authorKey = createHash('sha256').update(key).digest('hex')
  next()
})

async function addExample(gymId) {
  const existing = await db.gymReview.findMany({ where: { gymId, demo: true }, orderBy: { updatedAt: 'desc' }, select: { updatedAt: true } })
  if (existing.length >= examples.length || (existing.length && Date.now() - existing[0].updatedAt.getTime() < 30000)) return
  const index = (gymId + existing.length) % examples.length
  const [name, stars, text] = examples[index]
  await db.gymReview.createMany({ data: [{ gymId, authorKey: 'demo-' + index, name, stars, text, demo: true }], skipDuplicates: true })
}

router.get('/', async (req, res) => {
  await addExample(req.gymId)
  const rows = await db.gymReview.findMany({ where: { gymId: req.gymId }, orderBy: { updatedAt: 'desc' } })
  const votes = rows.filter(row => !row.demo)
  const mine = votes.find(row => row.authorKey === req.authorKey)
  res.set('Cache-Control', 'no-store').json({
    average: votes.length ? votes.reduce((total, row) => total + row.stars, 0) / votes.length : null,
    count: votes.length,
    mine: mine ? { stars: mine.stars, text: mine.text } : null,
    reviews: rows.filter(row => row.text).map(({ name, stars, text, updatedAt, demo, authorKey }) => ({
      name, stars, text, updatedAt, demo, mine: authorKey === req.authorKey
    }))
  })
})

router.put('/', async (req, res) => {
  const { stars, text } = req.body || {}
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) return res.sendStatus(400)
  if (text !== undefined && (typeof text !== 'string' || text.length > 800)) return res.sendStatus(400)
  const { gymId, authorKey } = req
  const data = { stars, text: text?.trim() }
  await db.gymReview.upsert({
    where: { gymId_authorKey: { gymId, authorKey } },
    create: { gymId, authorKey, name: 'Гість ' + authorKey.slice(0, 6).toUpperCase(), ...data },
    update: data
  })
  res.sendStatus(204)
})

module.exports = router

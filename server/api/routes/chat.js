const express = require('express')
const { randomBytes, createHash } = require('node:crypto')
const db = require('../../dal/db')

const router = express.Router()
const sessions = new Map()
const adminId = 'admin'
const demo = [
  ['sofia', 'Софія', 'Хтось уже був на ранковій розтяжці?'],
  ['maksym', 'Максим', 'Я був! Після вчорашнього тренування саме те.', 1],
  ['olena', 'Олена', 'Наступного разу теж приєднаюся ☀️', 2],
  ['taras', 'Тарас', 'Сьогодні вперше спробував веслувальний тренажер.'],
  ['sofia', 'Софія', 'І як враження? Я зазвичай починаю з доріжки.', 1],
  ['taras', 'Тарас', 'Сподобалося! Тренер допоміг розібратися з технікою.', 1],
  ['olena', 'Олена', 'Що слухаєте під час кардіо? Збираю новий плейліст.'],
  ['maksym', 'Максим', 'У мене сьогодні український рок 🎧', 1],
]

router.post('/session', (req, res) => {
  if (req.body?.password !== (process.env.CHAT_ADMIN_PASSWORD || 'admin')) {
    return res.sendStatus(403)
  }
  const token = randomBytes(32).toString('hex')
  const expiry = setTimeout(() => sessions.delete(token), 8 * 3600000)
  expiry.unref()
  sessions.set(token, expiry)
  res.json({ token })
})

router.use((req, res, next) => {
  const auth = req.get('Authorization')
  if (auth) {
    const token = auth.split(' ')[1]
    if (!sessions.has(token)) return res.sendStatus(401)
    req.chatMember = { id: adminId, name: 'Команда клубу' }
  } else {
    const key = req.get('X-Chat-Guest') || ''
    if (!/^[a-f0-9]{64}$/.test(key)) return res.sendStatus(401)
    const id = createHash('sha256').update(key).digest('hex')
    req.chatMember = { id, name: 'Гість ' + id.slice(0, 6).toUpperCase() }
  }
  next()
})

async function addDemoMessage() {
  const now = new Date()
  await db.$transaction(async tx => {
    const claimed = await tx.chatDemoClock.updateMany({
      where: { id: 1, OR: [{ step: 0 }, { nextAt: { lte: now } }] },
      data: { step: { increment: 1 }, nextAt: new Date(+now + 18000) }
    })
    if (!claimed.count) return
    const { step } = await tx.chatDemoClock.findUnique({ where: { id: 1 } })
    const [key, name, text, stepsBack] = demo[(step - 1) % demo.length]
    const id = 'demo-' + key
    const member = await tx.chatMember.upsert({ where: { id }, create: { id, name }, update: {} })
    if (member.banned) return
    const [parent] = stepsBack ? await tx.$queryRaw`SELECT id FROM "ChatMessage" WHERE "demoStep" = ${step - stepsBack} FOR KEY SHARE` : []
    await tx.chatMessage.create({ data: { memberId: id, text, sentAt: now, demoStep: step, replyToId: parent?.id } })
  })
}

router.get('/', async (req, res) => {
  await addDemoMessage()
  const { id } = req.chatMember
  const [messages, member, banned] = await Promise.all([
    db.chatMessage.findMany({ orderBy: { id: 'desc' }, take: 100, include: {
      member: true, replyTo: { select: { id: true, text: true, member: { select: { id: true, name: true } } } }
    } }),
    db.chatMember.findUnique({ where: { id } }),
    id === adminId ? db.chatMember.findMany({ where: { banned: true }, orderBy: { name: 'asc' } }) : []
  ])
  res.set('Cache-Control', 'no-store').json({ messages: messages.reverse(), me: id, blocked: !!member?.banned, banned })
})

router.post('/messages', async (req, res) => {
  const text = typeof req.body?.text === 'string' && req.body.text.trim()
  if (!text || text.length > 500) return res.sendStatus(400)
  const replyToId = req.body.replyToId ?? null
  if (replyToId !== null && (!Number.isInteger(replyToId) || replyToId < 1 || replyToId > 2147483647)) return res.sendStatus(400)
  const { id, name } = req.chatMember
  const status = await db.$transaction(async tx => {
    await tx.chatMember.upsert({ where: { id }, create: { id, name }, update: {} })
    const [member] = await tx.$queryRaw`SELECT "banned" FROM "ChatMember" WHERE "id" = ${id} FOR UPDATE`
    if (member.banned) return 403
    if (replyToId !== null) {
      const parents = await tx.$queryRaw`SELECT id FROM "ChatMessage" WHERE id = ${replyToId} FOR KEY SHARE`
      if (!parents.length) return 404
    }
    await tx.chatMessage.create({ data: { memberId: id, text, replyToId, sentAt: new Date() } })
    return 201
  })
  res.sendStatus(status)
})

router.use((req, res, next) => req.chatMember.id === adminId ? next() : res.sendStatus(403))
router.delete('/session', (req, res) => {
  const token = req.get('Authorization').split(' ')[1]
  clearTimeout(sessions.get(token))
  sessions.delete(token)
  res.sendStatus(204)
})
router.delete('/messages/:id', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) return res.sendStatus(400)
  await db.chatMessage.deleteMany({ where: { id } })
  res.sendStatus(204)
})
router.put('/members/:id/ban', async (req, res) => {
  const { id } = req.params
  if (id === adminId || typeof req.body?.banned !== 'boolean') return res.sendStatus(400)
  const result = await db.chatMember.updateMany({ where: { id }, data: { banned: req.body.banned } })
  res.sendStatus(result.count ? 204 : 404)
})

module.exports = router

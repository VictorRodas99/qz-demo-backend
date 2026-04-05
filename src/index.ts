import { Hono } from 'hono'
import { getPrivateKey, getPublicCertificate } from './certificate.js'
import { createSign } from 'node:crypto'
import { logger } from 'hono/logger'
import { cors } from 'hono/cors'
import { serve } from '@hono/node-server'

const app = new Hono()

app.use(logger())
app.use(
  '/api/*',
  cors({
    origin: '*'
  })
)

const api = app.basePath('/api')

api.get('/certificates/public', (c) =>
  getPublicCertificate().then((certificate) => c.text(certificate))
)

api.post('/certificates/sign', async (ctx) => {
  try {
    const body = await ctx.req.json()

    if (!('toSign' in body)) {
      throw new Error('No existe la propiedad "toSign" en el body del request')
    }

    const { toSign } = body
    const signHasher = createSign('SHA512')

    signHasher.update(toSign)

    const privateKey = await getPrivateKey()
    const signature = signHasher.sign(privateKey, 'base64')

    return ctx.text(signature)
  } catch (error) {
    console.error(error)

    ctx.status(500)
    ctx.text('Error al tratar de firmar el mensaje')
  }
})

serve(
  {
    fetch: app.fetch,
    port: Number.isNaN(Number(process.env.PORT))
      ? 4000
      : Number(process.env.PORT)
  },
  (info) => {
    console.log(`Server is running on http://localhost:${info.port}`)
  }
)

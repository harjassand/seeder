import { createApp } from './app.js'

const port = Number(process.env.CONTROL_PLANE_PORT ?? 4020)
const host = process.env.CONTROL_PLANE_HOST ?? '127.0.0.1'
const app = createApp()

app.listen(port, host, () => {
  console.log(`Seedling control plane listening on http://${host}:${port}`)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from '../src/app.js'
import { ControlPlaneStore } from '../src/store.js'

test('control plane compiles and assigns a seed to a learner', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'seedling-control-plane-'))
  const store = new ControlPlaneStore(join(tempDir, 'control-plane.json'))
  const app = createApp({ store })
  const server = app.listen(0, '127.0.0.1')

  await new Promise<void>((resolve) => server.once('listening', () => resolve()))

  const address = server.address()
  const port =
    typeof address === 'object' && address ? address.port : 0
  const baseUrl = `http://127.0.0.1:${port}`

  const learnersResponse = await fetch(`${baseUrl}/api/learners`)
  const learnersBody = (await learnersResponse.json()) as {
    learners: Array<{ learnerId: string }>
  }
  const learner = learnersBody.learners[0]

  assert.ok(learner)

  const assignmentResponse = await fetch(`${baseUrl}/api/assignments`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      learnerId: learner.learnerId,
      seed: 'G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual',
    }),
  })
  const assignmentBody = (await assignmentResponse.json()) as {
    assignment?: { assignmentId: string }
  }

  assert.equal(assignmentResponse.status, 201)
  assert.ok(assignmentBody.assignment?.assignmentId)

  const syncResponse = await fetch(`${baseUrl}/api/device/device-demo-1/sync`)
  const syncBody = (await syncResponse.json()) as {
    assignments: Array<{ assignmentId: string }>
  }

  assert.equal(syncResponse.status, 200)
  assert.equal(syncBody.assignments.length, 1)

  server.close()
})

test('control plane compiles an uploaded text file', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'seedling-control-plane-upload-'))
  const store = new ControlPlaneStore(join(tempDir, 'control-plane.json'))
  const app = createApp({ store })
  const server = app.listen(0, '127.0.0.1')

  await new Promise<void>((resolve) => server.once('listening', () => resolve()))

  const address = server.address()
  const port =
    typeof address === 'object' && address ? address.port : 0
  const baseUrl = `http://127.0.0.1:${port}`
  const formData = new FormData()

  formData.append(
    'file',
    new Blob(
      [
        'Grade: 5\nSubject: math\nTopic: fractions\nLanguage: english\nContext: pizza\nMode: visual',
      ],
      {
        type: 'text/plain',
      },
    ),
    'fractions.txt',
  )

  const response = await fetch(`${baseUrl}/api/compile-seed-file`, {
    method: 'POST',
    body: formData,
  })
  const body = (await response.json()) as {
    canonicalSeed: string
    fileTypeLabel: string
  }

  assert.equal(response.status, 200)
  assert.equal(body.canonicalSeed, 'G5|Math|Fractions|Lang:English|Ctx:Pizza|Mode:Visual')
  assert.equal(body.fileTypeLabel, 'Text brief')

  server.close()
})

test('control plane compiles a syllabus-like upload into a reviewable seed', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'seedling-control-plane-syllabus-'))
  const store = new ControlPlaneStore(join(tempDir, 'control-plane.json'))
  const app = createApp({ store })
  const server = app.listen(0, '127.0.0.1')

  await new Promise<void>((resolve) => server.once('listening', () => resolve()))

  const address = server.address()
  const port =
    typeof address === 'object' && address ? address.port : 0
  const baseUrl = `http://127.0.0.1:${port}`
  const formData = new FormData()

  formData.append(
    'file',
    new Blob(
      [
        [
          'Physics 2025 v1.3',
          'General senior syllabus',
          'Course overview',
          'Unit 1: Thermal, nuclear and electrical physics',
          'Assessment',
        ].join('\n'),
      ],
      {
        type: 'text/plain',
      },
    ),
    'physics-syllabus.txt',
  )

  const response = await fetch(`${baseUrl}/api/compile-seed-file`, {
    method: 'POST',
    body: formData,
  })
  const body = (await response.json()) as {
    canonicalSeed: string
    pack: { packId: string } | null
    warnings: string[]
  }

  assert.equal(response.status, 200)
  assert.equal(
    body.canonicalSeed,
    'G11|Physics|Thermal Nuclear And Electrical Physics|Lang:English|Ctx:Local Science Examples|Mode:Visual',
  )
  assert.equal(body.pack, null)
  assert.ok(
    body.warnings.some((warning) =>
      warning.includes('No active curriculum pack matches Grade 11 physics in English yet.'),
    ),
  )

  server.close()
})

test('control plane returns a handled error for an unparseable upload', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'seedling-control-plane-invalid-upload-'))
  const store = new ControlPlaneStore(join(tempDir, 'control-plane.json'))
  const app = createApp({ store })
  const server = app.listen(0, '127.0.0.1')

  await new Promise<void>((resolve) => server.once('listening', () => resolve()))

  const address = server.address()
  const port =
    typeof address === 'object' && address ? address.port : 0
  const baseUrl = `http://127.0.0.1:${port}`
  const formData = new FormData()

  formData.append(
    'file',
    new Blob(['Email: office@example.com\nPhone: 12345678'], {
      type: 'text/plain',
    }),
    'metadata.txt',
  )

  const response = await fetch(`${baseUrl}/api/compile-seed-file`, {
    method: 'POST',
    body: formData,
  })
  const body = (await response.json()) as {
    error: string
  }

  assert.equal(response.status, 400)
  assert.match(body.error, /Could not derive a complete seed/)

  const healthResponse = await fetch(`${baseUrl}/api/health`)
  const healthBody = (await healthResponse.json()) as { ok: boolean }

  assert.equal(healthResponse.status, 200)
  assert.equal(healthBody.ok, true)

  server.close()
})

test('control plane preserves state across parallel assignment and sync requests', async () => {
  const tempDir = await mkdtemp(join(tmpdir(), 'seedling-control-plane-concurrency-'))
  const store = new ControlPlaneStore(join(tempDir, 'control-plane.json'))
  const app = createApp({ store })
  const server = app.listen(0, '127.0.0.1')

  await new Promise<void>((resolve) => server.once('listening', () => resolve()))

  const address = server.address()
  const port =
    typeof address === 'object' && address ? address.port : 0
  const baseUrl = `http://127.0.0.1:${port}`

  const createPackResponse = await fetch(`${baseUrl}/api/packs`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      packId: 'g11-physics-en-core',
      version: '1.0.0',
      grade: '11',
      subject: 'physics',
      language: 'English',
      templateId: 'physics_v1',
      description: 'Senior physics demo pack',
      status: 'active',
    }),
  })

  assert.equal(createPackResponse.status, 201)

  const [assignmentResponse, syncResponse] = await Promise.all([
    fetch(`${baseUrl}/api/assignments`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        learnerId: 'learner-demo-1',
        seed: 'G11|Physics|Thermal Nuclear And Electrical Physics|Lang:English|Ctx:Local Science Examples|Mode:Visual',
        packId: 'g11-physics-en-core',
        channel: 'sync',
      }),
    }),
    fetch(`${baseUrl}/api/device/device-demo-1/sync`),
  ])

  assert.equal(assignmentResponse.status, 201)
  assert.equal(syncResponse.status, 200)

  const packsResponse = await fetch(`${baseUrl}/api/packs`)
  const packsBody = (await packsResponse.json()) as {
    packs: Array<{ packId: string }>
  }
  const finalSyncResponse = await fetch(`${baseUrl}/api/device/device-demo-1/sync`)
  const finalSyncBody = (await finalSyncResponse.json()) as {
    assignments: Array<{ assignmentId: string }>
    packs: Array<{ packId: string }>
  }

  assert.equal(packsResponse.status, 200)
  assert.ok(packsBody.packs.some((pack) => pack.packId === 'g11-physics-en-core'))
  assert.equal(finalSyncResponse.status, 200)
  assert.ok(
    finalSyncBody.assignments.some((assignment) => typeof assignment.assignmentId === 'string'),
  )
  assert.ok(finalSyncBody.packs.some((pack) => pack.packId === 'g11-physics-en-core'))

  server.close()
})

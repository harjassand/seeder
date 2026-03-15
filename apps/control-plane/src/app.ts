import express from 'express'
import multer from 'multer'
import { compileSeedInput } from '@seedling/seed-compiler'
import {
  type CurriculumPackManifest,
  type DeliveryChannel,
  type DeviceSyncResponse,
  type LearnerRecord,
  type LearnerSummary,
  type SeedAssignment,
  type SeedGuidance,
  signSeedEnvelope,
} from '@seedling/seed-envelope'
import { extractLessonContentFromFile } from './file-extract.js'
import { ControlPlaneStore } from './store.js'

function parseAllowedOrigins(value: string | undefined) {
  return (value ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

function applyCors(
  request: express.Request,
  response: express.Response,
  allowedOrigins: string[],
) {
  const origin = request.headers.origin

  if (!origin || !allowedOrigins.includes(origin)) {
    return
  }

  response.header('Access-Control-Allow-Origin', origin)
  response.header('Vary', 'Origin')
  response.header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  response.header('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
}

function requireString(
  body: Record<string, unknown> | undefined,
  field: string,
  message: string,
) {
  const value = body?.[field]

  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(message)
  }

  return value.trim()
}

function parseBodyRecord(value: unknown) {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function parseGuidance(value: unknown): SeedGuidance | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const record = value as Record<string, unknown>
  const sourceTitle =
    typeof record.source_title === 'string' ? record.source_title.trim() : ''
  const focusHeading =
    typeof record.focus_heading === 'string' ? record.focus_heading.trim() : ''
  const focusSummary =
    typeof record.focus_summary === 'string' ? record.focus_summary.trim() : ''
  const learningGoals = Array.isArray(record.learning_goals)
    ? record.learning_goals.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
    : []
  const referencePoints = Array.isArray(record.reference_points)
    ? record.reference_points.filter((item): item is string => typeof item === 'string').map((item) => item.trim()).filter(Boolean)
    : []
  const sourceExcerpt =
    typeof record.source_excerpt === 'string' ? record.source_excerpt.trim() : ''

  if (
    !sourceTitle ||
    !focusHeading ||
    !focusSummary ||
    learningGoals.length < 3 ||
    referencePoints.length < 3 ||
    !sourceExcerpt
  ) {
    return null
  }

  return {
    source_title: sourceTitle,
    focus_heading: focusHeading,
    focus_summary: focusSummary,
    learning_goals: learningGoals.slice(0, 3),
    reference_points: referencePoints.slice(0, 3),
    source_excerpt: sourceExcerpt,
  }
}

function choosePack(
  packs: CurriculumPackManifest[],
  {
    grade,
    language,
    packId,
    subject,
  }: {
    grade: string
    language: string
    packId?: string
    subject: string
  },
) {
  const matchingPacks = packs.filter((pack) => (packId ? pack.packId === packId : true))

  return (
    matchingPacks.find(
      (pack) =>
        pack.grade === grade &&
        pack.subject === subject &&
        pack.language.toLowerCase() === language.toLowerCase() &&
        pack.status === 'active',
    ) ?? null
  )
}

function asyncHandler(
  handler: (
    request: express.Request,
    response: express.Response,
    next: express.NextFunction,
  ) => Promise<void>,
): express.RequestHandler {
  return (request, response, next) => {
    void handler(request, response, next).catch(next)
  }
}

function describePackRequirement({
  grade,
  language,
  subject,
}: {
  grade: string
  language: string
  subject: string
}) {
  return `Grade ${grade} ${subject} in ${language}`
}

function resolveCompilePack(
  packs: CurriculumPackManifest[],
  {
    grade,
    language,
    packId,
    subject,
  }: {
    grade: string
    language: string
    packId?: string
    subject: string
  },
) {
  const pack = choosePack(packs, {
    grade,
    language,
    packId,
    subject,
  })
  const requirement = describePackRequirement({
    grade,
    language,
    subject,
  })

  if (pack) {
    return {
      pack,
      warnings: [] as string[],
    }
  }

  if (packId) {
    return {
      pack: null,
      warnings: [
        `Selected pack ${packId} is not compatible with ${requirement}. Review the seed or choose a different pack before assignment.`,
      ],
    }
  }

  return {
    pack: null,
    warnings: [
      `No active curriculum pack matches ${requirement} yet. Create or select a compatible pack before assignment.`,
    ],
  }
}

function requireAssignablePack(
  packs: CurriculumPackManifest[],
  {
    grade,
    language,
    packId,
    subject,
  }: {
    grade: string
    language: string
    packId?: string
    subject: string
  },
) {
  const pack = choosePack(packs, {
    grade,
    language,
    packId,
    subject,
  })

  if (!pack) {
    const requirement = describePackRequirement({
      grade,
      language,
      subject,
    })

    if (packId) {
      throw new Error(
        `Selected pack ${packId} is not compatible with ${requirement}.`,
      )
    }

    throw new Error(`No active curriculum pack matches ${requirement}.`)
  }

  return pack
}

function toPublicKey(key: { createdAt: string; keyId: string; orgId: string; publicKey: string }) {
  return {
    keyId: key.keyId,
    orgId: key.orgId,
    createdAt: key.createdAt,
    publicKey: key.publicKey,
  }
}

function createAssignment(
  store: ControlPlaneStore,
  {
    channel,
    guidance,
    learner,
    pack,
    seed,
    sourceName,
  }: {
    channel: DeliveryChannel
    guidance?: SeedGuidance | null
    learner: LearnerRecord
    pack: CurriculumPackManifest
    seed: ReturnType<typeof compileSeedInput>['seed']
    sourceName?: string
  },
  key = undefined,
): SeedAssignment {
  const issuedAt = new Date().toISOString()
  const signingKey = key ?? undefined

  if (!signingKey) {
    throw new Error('A signing key is required to issue seed envelopes.')
  }

  const signedEnvelope = signSeedEnvelope(
    {
      version: '1.0',
      envelopeId: store.createId('env'),
      seedId: store.createId('seed'),
      issuedAt,
      issuer: {
        orgId: signingKey.orgId,
        keyId: signingKey.keyId,
      },
      learnerId: learner.learnerId,
      deviceId: learner.deviceId,
      pack: {
        packId: pack.packId,
        version: pack.version,
        grade: pack.grade,
        subject: pack.subject,
        language: pack.language,
        templateId: pack.templateId,
      },
      delivery: {
        channel,
        sourceName,
      },
      seed: {
        ...seed,
        raw: seed.raw,
      },
      ...(guidance ? { guidance } : {}),
    },
    signingKey,
  )

  return {
    assignmentId: store.createId('asg'),
    createdAt: issuedAt,
    learnerId: learner.learnerId,
    deviceId: learner.deviceId,
    status: 'pending',
    envelope: signedEnvelope,
  }
}

export function createApp({
  store = new ControlPlaneStore(),
}: {
  store?: ControlPlaneStore
} = {}) {
  const app = express()
  const allowedOrigins = parseAllowedOrigins(process.env.CONTROL_PLANE_ALLOWED_ORIGINS)
  const upload = multer({
    limits: {
      fileSize: 12 * 1024 * 1024,
    },
    storage: multer.memoryStorage(),
  })

  app.disable('x-powered-by')
  app.use((request, response, next) => {
    applyCors(request, response, allowedOrigins)

    if (request.method === 'OPTIONS') {
      response.status(204).end()
      return
    }

    next()
  })
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', (_request, response) => {
    response.json({ ok: true })
  })

  app.get('/api/public-keys', asyncHandler(async (_request, response) => {
    const state = await store.readState()
    response.json({
      publicKeys: state.keys.map((key) => toPublicKey(key)),
    })
  }))

  app.get('/api/packs', asyncHandler(async (_request, response) => {
    const state = await store.readState()
    response.json({ packs: state.packs })
  }))

  app.post('/api/packs', asyncHandler(async (request, response) => {
    const body = parseBodyRecord(request.body)
    const pack: CurriculumPackManifest = {
      packId: requireString(body, 'packId', 'packId is required.'),
      version: requireString(body, 'version', 'version is required.'),
      grade: requireString(body, 'grade', 'grade is required.'),
      subject: requireString(body, 'subject', 'subject is required.').toLowerCase(),
      language: requireString(body, 'language', 'language is required.'),
      templateId: requireString(body, 'templateId', 'templateId is required.'),
      description:
        typeof body.description === 'string' && body.description.trim()
          ? body.description.trim()
          : undefined,
      status:
        body.status === 'draft' || body.status === 'active' ? body.status : 'active',
      updatedAt: new Date().toISOString(),
    }

    await store.mutate((state) => {
      state.packs = [
        pack,
        ...state.packs.filter(
          (existingPack) =>
            !(
              existingPack.packId === pack.packId &&
              existingPack.version === pack.version
            ),
        ),
      ]
    })

    response.status(201).json({ pack })
  }))

  app.get('/api/learners', asyncHandler(async (_request, response) => {
    const state = await store.readState()
    response.json({ learners: state.learners })
  }))

  app.post('/api/learners', asyncHandler(async (request, response) => {
    const body = parseBodyRecord(request.body)
    const now = new Date().toISOString()
    const learner: LearnerRecord = {
      learnerId:
        typeof body.learnerId === 'string' && body.learnerId.trim()
          ? body.learnerId.trim()
          : store.createId('learner'),
      deviceId: requireString(body, 'deviceId', 'deviceId is required.'),
      name: requireString(body, 'name', 'name is required.'),
      grade: requireString(body, 'grade', 'grade is required.'),
      preferredLanguage: requireString(
        body,
        'preferredLanguage',
        'preferredLanguage is required.',
      ),
      createdAt: now,
      updatedAt: now,
    }

    await store.mutate((state) => {
      state.learners = [
        learner,
        ...state.learners.filter(
          (existingLearner) => existingLearner.learnerId !== learner.learnerId,
        ),
      ]
    })

    response.status(201).json({ learner })
  }))

  app.post('/api/compile-seed', asyncHandler(async (request, response) => {
    const body = parseBodyRecord(request.body)
    const state = await store.readState()
    const compiled = compileSeedInput({
      seed: typeof body.seed === 'string' ? body.seed : undefined,
      content: typeof body.content === 'string' ? body.content : undefined,
      filename: typeof body.filename === 'string' ? body.filename : undefined,
      overrides:
        body.overrides && typeof body.overrides === 'object'
          ? (body.overrides as Record<string, string>)
          : undefined,
    })
    const { pack, warnings: packWarnings } = resolveCompilePack(state.packs, {
      grade: compiled.seed.grade,
      language: compiled.seed.language,
      packId: typeof body.packId === 'string' ? body.packId : undefined,
      subject: compiled.seed.subject,
    })

    response.json({
      canonicalSeed: compiled.canonicalSeed,
      extractedTextPreview:
        typeof body.content === 'string' ? body.content.slice(0, 4000) : undefined,
      fileTypeLabel:
        typeof body.filename === 'string' && body.filename.trim()
          ? body.filename.trim()
          : 'Manual input',
      pack,
      seed: compiled.seed,
      guidance: compiled.guidance,
      warnings: [...compiled.warnings, ...packWarnings],
    })
  }))

  app.post(
    '/api/compile-seed-file',
    upload.single('file'),
    asyncHandler(async (request, response) => {
      if (!request.file) {
        throw new Error('Upload a file before compiling the seed.')
      }

      const state = await store.readState()
      const extracted = await extractLessonContentFromFile({
        buffer: request.file.buffer,
        filename: request.file.originalname,
      })
      const compiled = compileSeedInput({
        content: extracted.extractedText,
        filename: request.file.originalname,
      })
      const { pack, warnings: packWarnings } = resolveCompilePack(state.packs, {
        grade: compiled.seed.grade,
        language: compiled.seed.language,
        packId:
          typeof request.body.packId === 'string' ? request.body.packId : undefined,
        subject: compiled.seed.subject,
      })

      response.json({
        canonicalSeed: compiled.canonicalSeed,
        extractedTextPreview: extracted.extractedTextPreview,
        fileTypeLabel: extracted.fileTypeLabel,
        pack,
        seed: compiled.seed,
        guidance: compiled.guidance,
        warnings: [...extracted.warnings, ...compiled.warnings, ...packWarnings],
      })
    }),
  )

  app.get('/api/assignments', asyncHandler(async (_request, response) => {
    const state = await store.readState()
    response.json({ assignments: state.assignments })
  }))

  app.post('/api/assignments', asyncHandler(async (request, response) => {
    const body = parseBodyRecord(request.body)
    const result = await store.mutate((state) => {
      const learnerId = requireString(body, 'learnerId', 'learnerId is required.')
      const learner =
        state.learners.find((entry) => entry.learnerId === learnerId) ?? null

      if (!learner) {
        throw new Error('Learner was not found.')
      }

      const compiled = compileSeedInput({
        seed: typeof body.seed === 'string' ? body.seed : undefined,
        content: typeof body.content === 'string' ? body.content : undefined,
        filename: typeof body.filename === 'string' ? body.filename : undefined,
        overrides:
          body.overrides && typeof body.overrides === 'object'
            ? (body.overrides as Record<string, string>)
            : undefined,
      })
      const guidance = parseGuidance(body.guidance) ?? compiled.guidance
      const pack = requireAssignablePack(state.packs, {
        grade: compiled.seed.grade,
        language: compiled.seed.language,
        packId: typeof body.packId === 'string' ? body.packId : undefined,
        subject: compiled.seed.subject,
      })
      const key = state.keys[0]

      if (!key) {
        throw new Error('No signing key is configured.')
      }

      const assignment = createAssignment(
        store,
        {
          channel:
            body.channel === 'sms' ||
            body.channel === 'qr' ||
            body.channel === 'bluetooth' ||
            body.channel === 'sync'
              ? body.channel
              : 'dashboard',
          learner,
          pack,
          seed: compiled.seed,
          guidance,
          sourceName:
            typeof body.filename === 'string' && body.filename.trim()
              ? body.filename.trim()
              : undefined,
        },
        key,
      )

      state.assignments.unshift(assignment)

      return {
        assignment,
        canonicalSeed: compiled.canonicalSeed,
        guidance,
        warnings: compiled.warnings,
      }
    })

    response.status(201).json(result)
  }))

  app.get('/api/device/:deviceId/sync', asyncHandler(async (request, response) => {
    const state = await store.readState()
    const { deviceId } = request.params
    const learner =
      state.learners.find((entry) => entry.deviceId === deviceId) ?? null
    const payload: DeviceSyncResponse = {
      ok: true,
      deviceId,
      learner,
      publicKeys: state.keys.map((key) => toPublicKey(key)),
      packs: state.packs.filter((pack) => pack.status === 'active'),
      assignments: learner
        ? state.assignments.filter((assignment) => assignment.deviceId === learner.deviceId)
        : [],
    }

    response.json(payload)
  }))

  app.post('/api/device/:deviceId/summaries', asyncHandler(async (request, response) => {
    const body = parseBodyRecord(request.body)
    const summaries = Array.isArray(body.summaries) ? body.summaries : []

    const accepted = await store.mutate((state) => {
      let nextAccepted = 0

      for (const summary of summaries) {
        if (!summary || typeof summary !== 'object') {
          continue
        }

        const record = summary as LearnerSummary

        if (
          typeof record.summaryId !== 'string' ||
          typeof record.deviceId !== 'string' ||
          typeof record.learnerId !== 'string' ||
          typeof record.lessonId !== 'string'
        ) {
          continue
        }

        state.summaries = [
          {
            ...record,
            syncedAt: new Date().toISOString(),
          },
          ...state.summaries.filter(
            (existingSummary) => existingSummary.summaryId !== record.summaryId,
          ),
        ]
        nextAccepted += 1
      }

      return nextAccepted
    })

    response.json({
      accepted,
      ok: true,
    })
  }))

  app.get('/api/summaries', asyncHandler(async (_request, response) => {
    const state = await store.readState()
    response.json({ summaries: state.summaries })
  }))

  app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    response.status(400).json({
      error:
        error instanceof Error ? error.message : 'Control plane request failed.',
      ok: false,
    })
  })

  return app
}

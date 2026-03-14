import nacl from 'tweetnacl'
import type { SeedGuidance, SeedPayload } from '@seedling/contracts'

export type DeliveryChannel = 'dashboard' | 'sms' | 'qr' | 'bluetooth' | 'sync'

export type CurriculumPackManifest = {
  packId: string
  version: string
  grade: string
  subject: string
  language: string
  templateId: string
  description?: string
  status: 'active' | 'draft'
  updatedAt: string
}

export type LearnerRecord = {
  learnerId: string
  deviceId: string
  name: string
  grade: string
  preferredLanguage: string
  createdAt: string
  updatedAt: string
}

export type IssuerPublicKey = {
  keyId: string
  orgId: string
  createdAt: string
  publicKey: string
}

export type SigningKeyPair = IssuerPublicKey & {
  privateKey: string
}

export type SeedEnvelope = {
  version: '1.0'
  envelopeId: string
  seedId: string
  issuedAt: string
  issuer: {
    orgId: string
    keyId: string
  }
  learnerId: string
  deviceId: string
  pack: Pick<
    CurriculumPackManifest,
    'packId' | 'version' | 'grade' | 'subject' | 'language' | 'templateId'
  >
  delivery: {
    channel: DeliveryChannel
    sourceName?: string
  }
  seed: SeedPayload
  guidance?: SeedGuidance
}

export type SignedSeedEnvelope = {
  envelope: SeedEnvelope
  signature: string
  publicKey: string
}

export type SeedAssignment = {
  assignmentId: string
  createdAt: string
  learnerId: string
  deviceId: string
  status: 'pending' | 'delivered' | 'completed'
  envelope: SignedSeedEnvelope
}

export type LearnerSummary = {
  summaryId: string
  learnerId: string
  deviceId: string
  lessonId: string
  envelopeId?: string
  assignmentId?: string
  generatedAt: string
  answeredCount: number
  correctCount: number
  questionCount: number
  completedAt?: string
  syncedAt?: string
}

export type DeviceSyncResponse = {
  ok: true
  deviceId: string
  learner: LearnerRecord | null
  publicKeys: IssuerPublicKey[]
  packs: CurriculumPackManifest[]
  assignments: SeedAssignment[]
}

type CanonicalValue =
  | null
  | boolean
  | number
  | string
  | CanonicalValue[]
  | { [key: string]: CanonicalValue }

export function createSigningKeyPair({
  createdAt = new Date().toISOString(),
  keyId = 'seedling-key-1',
  orgId = 'seedling-labs',
}: {
  createdAt?: string
  keyId?: string
  orgId?: string
} = {}): SigningKeyPair {
  const pair = nacl.sign.keyPair()

  return {
    keyId,
    orgId,
    createdAt,
    publicKey: toHex(pair.publicKey),
    privateKey: toHex(pair.secretKey),
  }
}

export function signSeedEnvelope(
  envelope: SeedEnvelope,
  keyPair: SigningKeyPair,
): SignedSeedEnvelope {
  const payloadBytes = new TextEncoder().encode(canonicalizeEnvelope(envelope))
  const signature = nacl.sign.detached(payloadBytes, fromHex(keyPair.privateKey))

  return {
    envelope,
    signature: toHex(signature),
    publicKey: keyPair.publicKey,
  }
}

export function verifySignedSeedEnvelope(
  signedEnvelope: SignedSeedEnvelope,
  publicKeys: IssuerPublicKey[] = [],
): boolean {
  const issuerKey =
    publicKeys.find(
      (key) =>
        key.keyId === signedEnvelope.envelope.issuer.keyId &&
        key.orgId === signedEnvelope.envelope.issuer.orgId,
    ) ?? null
  const publicKey = issuerKey?.publicKey ?? signedEnvelope.publicKey

  if (!publicKey) {
    return false
  }

  const payloadBytes = new TextEncoder().encode(
    canonicalizeEnvelope(signedEnvelope.envelope),
  )

  return nacl.sign.detached.verify(
    payloadBytes,
    fromHex(signedEnvelope.signature),
    fromHex(publicKey),
  )
}

export function isPackCompatible(
  signedEnvelope: SignedSeedEnvelope,
  packs: CurriculumPackManifest[],
) {
  return packs.some(
    (pack) =>
      pack.packId === signedEnvelope.envelope.pack.packId &&
      pack.version === signedEnvelope.envelope.pack.version,
  )
}

export function canonicalizeEnvelope(envelope: SeedEnvelope) {
  return JSON.stringify(sortCanonical(envelope))
}

function sortCanonical(value: CanonicalValue): CanonicalValue {
  if (Array.isArray(value)) {
    return value.map((entry) => sortCanonical(entry))
  }

  if (!value || typeof value !== 'object') {
    return value
  }

  return Object.fromEntries(
    Object.entries(value)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => [key, sortCanonical(entry as CanonicalValue)]),
  )
}

function toHex(bytes: Uint8Array) {
  return Array.from(bytes)
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
}

function fromHex(hex: string) {
  if (hex.length % 2 !== 0) {
    throw new Error('Hex input must have an even length.')
  }

  const bytes = new Uint8Array(hex.length / 2)

  for (let index = 0; index < hex.length; index += 2) {
    bytes[index / 2] = Number.parseInt(hex.slice(index, index + 2), 16)
  }

  return bytes
}

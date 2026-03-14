import { SeedValidationError } from "./errors.js";
import {
  normalizeContext,
  normalizeGradeValue,
  normalizeLanguage,
  normalizeMode,
  toTitleCase,
  validateSeedPayload,
} from "./validators.js";

export function formatSeed(seedPayload) {
  const issues = validateSeedPayload(seedPayload);

  if (issues.length > 0) {
    throw new SeedValidationError("Seed payload is malformed.", issues);
  }

  const grade = normalizeGradeValue(seedPayload.grade);

  return [
    `G${grade}`,
    toTitleCase(seedPayload.subject),
    toTitleCase(seedPayload.topic),
    `Lang:${normalizeLanguage(seedPayload.language)}`,
    `Ctx:${normalizeContext(seedPayload.context)}`,
    `Mode:${toTitleCase(normalizeMode(seedPayload.mode))}`,
  ].join("|");
}

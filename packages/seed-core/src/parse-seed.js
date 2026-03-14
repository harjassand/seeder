import { SeedValidationError } from "./errors.js";
import {
  REQUIRED_SEGMENT_COUNT,
  makeIssue,
  normalizeContext,
  normalizeGradeValue,
  normalizeLanguage,
  normalizeMode,
  normalizeSubject,
  normalizeTopic,
  normalizeWhitespace,
} from "./validators.js";

const LABELS = {
  language: "Lang",
  context: "Ctx",
  mode: "Mode",
};

function splitSegments(seed) {
  return seed.split("|").map((segment) => segment.trim());
}

function parseLabeledSegment(segment, expectedLabel, field, normalizer, issues) {
  const separatorIndex = segment.indexOf(":");

  if (separatorIndex === -1) {
    issues.push(makeIssue(field, `${field} must use the ${expectedLabel}: prefix.`, segment));
    return null;
  }

  const prefix = segment.slice(0, separatorIndex).trim();
  const value = segment.slice(separatorIndex + 1);

  if (prefix.toLowerCase() !== expectedLabel.toLowerCase()) {
    issues.push(makeIssue(field, `${field} must use the ${expectedLabel}: prefix.`, segment));
    return null;
  }

  if (normalizeWhitespace(value) === "") {
    issues.push(makeIssue(field, `${field} cannot be empty.`, segment));
    return null;
  }

  return normalizer(value);
}

export function parseSeed(rawSeed) {
  if (typeof rawSeed !== "string") {
    throw new SeedValidationError("Seed is required.", [
      makeIssue("seed", "Seed must be provided as a string.", rawSeed),
    ]);
  }

  const trimmedSeed = rawSeed.trim();

  if (trimmedSeed === "") {
    throw new SeedValidationError("Seed is required.", [
      makeIssue("seed", "Seed must not be empty.", rawSeed),
    ]);
  }

  const segments = splitSegments(trimmedSeed);

  if (segments.length !== REQUIRED_SEGMENT_COUNT) {
    throw new SeedValidationError("Seed must contain exactly 6 pipe-delimited fields.", [
      makeIssue(
        "seed",
        "Expected 6 pipe-delimited fields in canonical order.",
        segments.length,
      ),
    ]);
  }

  const issues = [];
  const grade = normalizeGradeValue(segments[0]);

  if (!grade) {
    issues.push(makeIssue("grade", "grade must start with G followed by digits.", segments[0]));
  }

  if (normalizeWhitespace(segments[1]) === "") {
    issues.push(makeIssue("subject", "subject is required.", segments[1]));
  }

  if (normalizeWhitespace(segments[2]) === "") {
    issues.push(makeIssue("topic", "topic is required.", segments[2]));
  }

  const language = parseLabeledSegment(
    segments[3],
    LABELS.language,
    "language",
    normalizeLanguage,
    issues,
  );
  const context = parseLabeledSegment(
    segments[4],
    LABELS.context,
    "context",
    normalizeContext,
    issues,
  );
  const mode = parseLabeledSegment(segments[5], LABELS.mode, "mode", normalizeMode, issues);

  if (issues.length > 0) {
    throw new SeedValidationError("Seed is malformed.", issues);
  }

  return {
    raw: trimmedSeed,
    grade,
    subject: normalizeSubject(segments[1]),
    topic: normalizeTopic(segments[2]),
    language,
    context,
    mode,
  };
}

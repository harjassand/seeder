const WHITESPACE_RE = /\s+/g;
const NON_ALPHANUMERIC_RE = /[^a-z0-9]+/g;
const EDGE_UNDERSCORE_RE = /^_+|_+$/g;

export const REQUIRED_SEGMENT_COUNT = 6;

export function normalizeWhitespace(value) {
  return String(value).trim().replace(WHITESPACE_RE, " ");
}

export function normalizeCodeValue(value) {
  return normalizeWhitespace(value).toLowerCase();
}

export function capitalizeWord(word) {
  if (!word) {
    return "";
  }

  return word.slice(0, 1).toUpperCase() + word.slice(1).toLowerCase();
}

export function toTitleCase(value) {
  return normalizeWhitespace(value)
    .split(" ")
    .filter(Boolean)
    .map((token) => token.split("-").map(capitalizeWord).join("-"))
    .join(" ");
}

export function normalizeGradeValue(value) {
  const rawValue = normalizeWhitespace(value);
  const match = rawValue.match(/^g?\s*(\d+)$/i);
  return match ? match[1] : null;
}

export function normalizeSubject(value) {
  return normalizeCodeValue(value);
}

export function normalizeTopic(value) {
  return normalizeCodeValue(value);
}

export function normalizeLanguage(value) {
  return toTitleCase(value);
}

export function normalizeContext(value) {
  return normalizeWhitespace(value);
}

export function normalizeMode(value) {
  return normalizeCodeValue(value);
}

export function slugify(value) {
  return normalizeCodeValue(value)
    .replace(NON_ALPHANUMERIC_RE, "_")
    .replace(EDGE_UNDERSCORE_RE, "");
}

export function makeIssue(field, message, received) {
  const issue = { field, message };

  if (received !== undefined) {
    issue.received = received;
  }

  return issue;
}

export function validateSeedPayload(seedPayload) {
  if (!seedPayload || typeof seedPayload !== "object") {
    return [makeIssue("seed", "Seed payload must be an object.", seedPayload)];
  }

  const issues = [];
  const grade = normalizeGradeValue(seedPayload.grade);

  if (!grade) {
    issues.push(
      makeIssue("grade", "grade must contain digits only in code form.", seedPayload.grade),
    );
  }

  for (const field of ["subject", "topic", "language", "context", "mode"]) {
    const value = seedPayload[field];

    if (typeof value !== "string" || normalizeWhitespace(value) === "") {
      issues.push(makeIssue(field, `${field} is required.`, value));
    }
  }

  if (typeof seedPayload.raw !== "string" || normalizeWhitespace(seedPayload.raw) === "") {
    issues.push(makeIssue("raw", "raw seed string is required.", seedPayload.raw));
  }

  return issues;
}

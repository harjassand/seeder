import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { JsonRecord, SeedPayload } from "./types.js";

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeText(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }

  let normalized = value
    .replace(/\r\n/g, "\n")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, "\"")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[ \t]+/g, " ")
    .trim();

  while (/^["'].*["']$/.test(normalized) && normalized.length > 1) {
    normalized = normalized.slice(1, -1).trim();
  }

  return normalized.replace(/\s+([,.;:!?])/g, "$1");
}

export function normalizeTextList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((item) => normalizeText(item));
}

export function clampInteger(value: unknown, minimum: number, maximum: number, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number.parseInt(String(value), 10);

  if (!Number.isFinite(parsed)) {
    return fallback;
  }

  return Math.min(maximum, Math.max(minimum, Math.trunc(parsed)));
}

export function isIsoDateTime(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }

  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && value.includes("T");
}

export function nowIsoString(): string {
  return new Date().toISOString();
}

export function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  return slug || "item";
}

export function titleCase(value: string): string {
  return value
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function createLessonId(seed: SeedPayload): string {
  return `lesson_g${slugify(seed.grade)}_${slugify(seed.topic)}_${slugify(seed.context)}`;
}

export function findUpwardsPath(relativePath: string): string {
  let current = dirname(fileURLToPath(import.meta.url));

  while (true) {
    const candidate = resolve(current, relativePath);
    if (existsSync(candidate)) {
      return candidate;
    }

    const parent = dirname(current);
    if (parent === current) {
      break;
    }
    current = parent;
  }

  throw new Error(`Could not locate ${relativePath} from ${fileURLToPath(import.meta.url)}`);
}

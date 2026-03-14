import type { SeedPayload } from "../../contracts/src/index.js";

export type SeedIssue = {
  field: string;
  message: string;
  received?: unknown;
};

export class SeedValidationError extends Error {
  code: string;
  issues: SeedIssue[];
  constructor(message: string, issues?: SeedIssue[]);
}

export function parseSeed(rawSeed: string): SeedPayload;

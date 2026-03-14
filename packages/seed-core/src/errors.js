export class SeedValidationError extends Error {
  constructor(message, issues = []) {
    super(message);
    this.name = "SeedValidationError";
    this.code = "INVALID_SEED";
    this.issues = issues;
  }
}

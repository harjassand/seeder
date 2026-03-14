import {
  canonicalSeedString,
  fractionsSeedPayload,
} from "../../packages/contracts/src/index.js";
import {
  SeedValidationError,
  parseSeed,
} from "../../packages/seed-core/src/index.js";

describe("seed parser smoke contract", () => {
  it("parses the canonical seed into the frozen payload shape", () => {
    expect(parseSeed(canonicalSeedString)).toEqual(fractionsSeedPayload);
  });

  it("trims whitespace without changing the normalized output", () => {
    expect(parseSeed(`  ${canonicalSeedString}  `)).toEqual(
      fractionsSeedPayload,
    );
  });

  it("rejects malformed seeds with a useful error", () => {
    expect(() => parseSeed("G5|Math|Fractions")).toThrow(SeedValidationError);
  });
});

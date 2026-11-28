import fc from 'fast-check';

// Shared fast-check config (Req 15.19, 15.20).
// - numRuns: every property runs at least 100 cases.
// - seed: FC_SEED replays a run; otherwise a fresh seed is chosen.
//   fast-check includes the seed in its failure message, and the seed is
//   also printed on failure by the afterEach-free reporter below.
const envSeed = process.env.FC_SEED;
const parsed = envSeed !== undefined && envSeed !== '' ? Number(envSeed) : NaN;
export const FC_SEED: number = Number.isInteger(parsed)
  ? parsed
  : Math.floor(Math.random() * 0x7fffffff);

fc.configureGlobal({
  numRuns: 100,
  seed: FC_SEED,
  verbose: fc.VerbosityLevel.Verbose,
  errorWithCause: true,
});

console.log(`[fast-check] seed=${FC_SEED} (replay with FC_SEED=${FC_SEED})`);

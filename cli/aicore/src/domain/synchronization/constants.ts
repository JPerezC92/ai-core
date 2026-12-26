/**
 * Data-only constants owned by the synchronization domain.
 *
 * The document schema versions, the clearance filename and the protected
 * baseline sources are the synchronization contract's own vocabulary, so they
 * live with the rules that use them (P1).
 */

/** The two distribution modes a cleared source can resolve to. */
export type BindingMode = "raw" | "merge";

/** The three commands the engine performs, in the command line's own order. */
export const ADVANCED_COMMANDS = ["check", "apply", "init"] as const;

export type CommandName = (typeof ADVANCED_COMMANDS)[number];

export const MODE_RAW: BindingMode = "raw";
export const MODE_MERGE: BindingMode = "merge";

/** Every accepted binding mode, in contract order. */
export const BINDING_MODES: readonly BindingMode[] = [MODE_RAW, MODE_MERGE];

/** The clearance document's only accepted schema label. */
export const CLEARANCE_SCHEMA = 2;

/**
 * The distribution units a cleared source can declare.
 *
 * A unit is declared metadata, not compared content: it states which part of
 * the distribution a source belongs to, so a destination can receive one part
 * without the other. `baseline` is the part every destination needs to run, and
 * it always travels; the other two are the parts an operator chooses between.
 */
export type DistributionUnit = "baseline" | "development" | "incident";

/** The unit every destination receives, whatever it selects. */
export const BASELINE_UNIT: DistributionUnit = "baseline";

/** The units an operator chooses between, in contract order. */
export const SELECTABLE_UNITS: readonly DistributionUnit[] = ["development", "incident"];

/** Every accepted unit, in contract order. */
export const DISTRIBUTION_UNITS: readonly DistributionUnit[] = [BASELINE_UNIT, ...SELECTABLE_UNITS];

/** The bindings document's schema version. */
export const SCHEMA_VERSION = 1;

/** The source-side clearance registry's filename inside the source root. */
export const CLEARANCE_FILENAME = "distribution-clearance.json";

/**
 * The number of collision paths above which the full list goes to the
 * destination report instead of the terminal.
 */
export const COLLISION_LIST_THRESHOLD = 20;

/** Where a blocked run's report lives, relative to the destination root. */
export const SYNC_REPORT_PATH = ".aicore/sync-report.md";

/** The OpenCode project configuration, relative to a source or destination root. */
export const OPENCODE_CONFIGURATION_PATH = ".opencode/opencode.jsonc";

/**
 * The cleared sources a destination may never opt out of.
 *
 * They are the baseline an enrollment exists to deliver: the root runtime file
 * that carries the instruction entry point, the harness configuration the
 * profile merges, and the shared tooling standard the distributed
 * TypeScript-bearing skills resolve their compiler configuration from.
 * Declaring one as excluded — or naming a path that contains it, or a path it
 * contains — is refused rather than honored.
 */
export const PROTECTED_EXCLUSION_SOURCES: readonly string[] = [
	"AGENTS.md",
	OPENCODE_CONFIGURATION_PATH,
	".aicore/core/tooling/",
];

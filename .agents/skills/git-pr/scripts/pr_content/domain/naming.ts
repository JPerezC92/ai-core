/** Shared naming rules for branches, commit subjects and pull-request titles. */

/** The eleven Conventional Commits types accepted across branch, commit and PR names. */
export const CONVENTIONAL_TYPES = [
	"build",
	"chore",
	"ci",
	"docs",
	"feat",
	"fix",
	"perf",
	"refactor",
	"revert",
	"style",
	"test",
] as const;

export const MAX_TITLE_LENGTH = 72;
export const MAX_BRANCH_NAME_LENGTH = 60;

const TYPE_ALTERNATION = CONVENTIONAL_TYPES.join("|");
const KEBAB_SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";

/** `type/scope/description` where both scope and description are lowercase kebab-case. */
export const BRANCH_NAME_PATTERN = new RegExp(`^(?:${TYPE_ALTERNATION})/${KEBAB_SLUG}/${KEBAB_SLUG}$`, "u");

/** Conventional title aligned across git-commit and git-pr, with optional `!` breaking mark. */
export const CONVENTIONAL_TITLE_PATTERN = new RegExp(
	`^(?:${TYPE_ALTERNATION})\\(${KEBAB_SLUG}\\)(!)?: [a-z].*[^.]$`,
	"u",
);

/** A calendar date token embedded in a name, such as 2026-12-11 or 20261211. */
const CALENDAR_DATE_TOKEN =
	/(?<![a-z0-9])(?:19|20)[0-9]{2}[-_]?(?:0[1-9]|1[0-2])[-_]?(?:0[1-9]|[12][0-9]|3[01])(?![a-z0-9])/u;

/** Return why one branch name violates the standard, or undefined when it conforms. */
export function branchNameViolation(branch: string): string | undefined {
	if (branch.length > MAX_BRANCH_NAME_LENGTH) return `exceeds ${MAX_BRANCH_NAME_LENGTH} characters`;
	if (!BRANCH_NAME_PATTERN.test(branch)) {
		return "must match type/scope/description with a conventional type and lowercase kebab-case scope and description";
	}
	if (branch.split("/").some((segment) => segment === "deliver-pending" || segment.startsWith("deliver-pending-"))) {
		return "must not use a deliver-pending-* catch-all name";
	}
	if (CALENDAR_DATE_TOKEN.test(branch)) return "must not contain a calendar date";
	return undefined;
}

/** Return why one commit or pull-request title violates the standard, or undefined when it conforms. */
export function conventionalTitleViolation(title: string): string | undefined {
	if (title.length > MAX_TITLE_LENGTH) return `exceeds ${MAX_TITLE_LENGTH} characters`;
	if (title !== title.trim()) return "must not start or end with whitespace";
	if (!CONVENTIONAL_TITLE_PATTERN.test(title)) {
		return "must match type(scope): summary with a conventional type, lowercase kebab-case scope, optional breaking !, lowercase summary and no trailing period";
	}
	return undefined;
}

/** Report whether a conventional title carries the optional `!` breaking mark. */
export function hasBreakingMark(title: string): boolean {
	return CONVENTIONAL_TITLE_PATTERN.exec(title)?.[1] === "!";
}

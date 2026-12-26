import { parseSymptomReferences } from "./symptom-id.ts";

export interface ProblemFields {
	readonly id: string;
	readonly team: string;
	readonly symptom: string;
	readonly lifecycle: string;
	readonly allowExact: string;
	readonly status: string;
}

export interface ProblemError {
	readonly code: string;
	readonly message: string;
}

export const LIFECYCLE = {
	candidate: "candidate",
	active: "active",
	mitigated: "mitigated",
	resolved: "resolved",
	retired: "retired",
} as const;
export const ALLOW_EXACT = { yes: "yes", no: "no" } as const;
const TEAM = { incident: "incident", dev: "dev" } as const;
const STATUS = { open: "open", closed: "closed" } as const;

const TEAMS: readonly string[] = Object.values(TEAM);
const LIFECYCLES: readonly string[] = Object.values(LIFECYCLE);
const ALLOW_EXACT_VALUES: readonly string[] = Object.values(ALLOW_EXACT);
const STATUSES: readonly string[] = Object.values(STATUS);
const MATCHABLE: readonly string[] = [LIFECYCLE.candidate, LIFECYCLE.active, LIFECYCLE.mitigated];

export class Problem {
	readonly #fields: ProblemFields;

	private constructor(fields: ProblemFields) {
		this.#fields = Object.freeze({ ...fields });
	}

	static create(fields: ProblemFields): Problem | ProblemError {
		if (!TEAMS.includes(fields.team)) return { code: "invalid_team", message: fields.team };
		if (!LIFECYCLES.includes(fields.lifecycle)) {
			return { code: "invalid_lifecycle", message: fields.lifecycle };
		}
		if (!ALLOW_EXACT_VALUES.includes(fields.allowExact))
			return { code: "invalid_allow_exact", message: fields.allowExact };
		if (!STATUSES.includes(fields.status)) return { code: "invalid_status", message: fields.status };
		const references = parseSymptomReferences(fields.symptom);
		if (references.tokens.length === 0 || references.invalid.length > 0) {
			return { code: "missing_symptom_reference", message: fields.symptom };
		}
		return new Problem(fields);
	}

	get id(): string {
		return this.#fields.id;
	}
	get lifecycle(): string {
		return this.#fields.lifecycle;
	}
	get allowExact(): string {
		return this.#fields.allowExact;
	}
	get isIncident(): boolean {
		return this.#fields.team === TEAM.incident;
	}
	get isMatchable(): boolean {
		return MATCHABLE.includes(this.#fields.lifecycle);
	}
	get isExactMatchEligible(): boolean {
		return this.#fields.lifecycle === LIFECYCLE.active && this.#fields.allowExact === ALLOW_EXACT.yes;
	}
}

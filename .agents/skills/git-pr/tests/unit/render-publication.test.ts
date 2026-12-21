import { describe, expect, it } from "vitest";

import { RenderPublication } from "#scripts/pr_content/application/render_publication.ts";
import type { PublicationRenderer } from "#scripts/pr_content/domain/ports.ts";
import { isPublicationError } from "#scripts/pr_content/domain/records.ts";
import type { Publication, PublicationError, RenderedPublication } from "#scripts/pr_content/domain/records.ts";
import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";
import {
	AFTER,
	BASE_REF,
	BEFORE,
	FIRST_ITEM,
	HEAD_SHA,
	SECOND_ITEM,
	WHAT_CHANGED,
	WHY,
	makeAdvisoryFinding,
	makeCreationPublication,
	makeDebt,
	makeDecision,
	makeEvidence,
	makeReviewPublication,
	makeSingleStagePublication,
	TITLE,
} from "#tests/support/publication-fixtures.ts";

interface RenderedOutcome {
	readonly result: RenderedPublication | PublicationError;
	readonly bodies: string[];
}

function render(
	publication: Publication | PublicationError,
	renderer: PublicationRenderer = renderPublication,
): RenderedOutcome {
	const bodies: string[] = [];
	const result = new RenderPublication(
		() => publication,
		(_path: string, content: string) => {
			bodies.push(content);
		},
		renderer,
	).execute({ inputPath: "pr-publication.json", bodyPath: "pr-body.md" });
	return { result, bodies };
}

function headingOrder(body: string): string[] {
	return [...body.matchAll(/^## (.+)$/gmu)].map((match) => match[1]!);
}

describe("rendering one publication body", () => {
	it("renders a draft creation input with the four required sections and no review or verification fold", () => {
		const rendered = render(makeCreationPublication());

		expect(rendered.result).toEqual({ status: "prepared", command: "render", title: TITLE });
		expect(rendered.bodies).toHaveLength(1);
		const body = rendered.bodies[0]!;
		expect(headingOrder(body)).toEqual(["Why", "What changed", "Before and after", "Test plan"]);
		expect(body).toContain(`## Why\n\n${WHY}`);
		expect(body).toContain(`## What changed\n\n- ${WHAT_CHANGED}`);
		expect(body).toContain(`## Before and after\n\n**Before:** ${BEFORE}\n\n**After:** ${AFTER}`);
		expect(body).toContain(`- [ ] ${FIRST_ITEM}\n- [ ] ${SECOND_ITEM}`);
		expect(body).not.toContain("How it was checked");
		expect(body).not.toContain("## Review findings");
		expect(body).not.toContain("## Open debt");
	});

	it("renders a clean single-stage review with folded verification prose and no empty findings block", () => {
		const rendered = render(makeSingleStagePublication());

		expect(rendered.result).toEqual({
			status: "prepared",
			command: "render",
			title: TITLE,
			headSha: HEAD_SHA,
		});
		const body = rendered.bodies[0]!;
		expect(headingOrder(body)).toEqual(["Why", "What changed", "Before and after", "Test plan"]);
		expect(body).toContain("- [x] Run the focused suite\n- [ ] Confirm the import map resolves");
		expect(body).toContain("<summary>How it was checked (1 check passed)</summary>");
		expect(body).toContain("- **Focused suite:** ran the focused test suite — All focused tests passed; exit 0.");
		expect(body).not.toContain("## Review findings");
		expect(body).not.toContain("## Open debt");
		expect(body).not.toContain(HEAD_SHA);
		expect(body).not.toContain("origin/main");
		expect(body).not.toContain("Scope command");
	});

	it("renders the optional sections in canonical four-stage order with humanized findings and debt", () => {
		const base = makeSingleStagePublication();
		const deferral = makeDecision({
			actor: "user",
			statement: "Migrate legacy destination inventories automatically.",
			destination: "docs/debt.md (DEBT-066)",
		});
		const publication: Publication = {
			...base,
			title: "fix(review)!: deliver shared rules only with the development unit",
			why: [WHY, "Development-only destinations must stand on their own."],
			whatChanged: [WHAT_CHANGED, "Filtered destinations receive only the units they selected."],
			beforeAfter: { before: BEFORE, after: AFTER, visualNote: "Contrast screenshot in the delivery notes." },
			breakingChanges: {
				description: "Development-only installs stop shipping references to unselected units.",
				migration: "Re-run apply in enrolled destinations.",
			},
			risk: {
				level: "medium",
				summary: "Moves shared rules behind unit selection; full installs are unchanged.",
			},
			testPlan: [
				{ text: FIRST_ITEM, status: "PASSED", evidence: makeEvidence() },
				{
					text: SECOND_ITEM,
					status: "PASSED",
					evidence: makeEvidence({
						label: "Full install",
						method: "ran init and check against a disposable folder",
						result: "All three units delivered; exit 0.",
					}),
				},
			],
			relatedIssues: ["Closes #123", "Relates to #124"],
			followUpActions: ["Run pnpm aicore apply in enrolled destinations."],
			review: {
				headSha: HEAD_SHA,
				baseRef: BASE_REF,
				findings: [
					makeAdvisoryFinding({
						id: "F1",
						summary: "Shared rules still pointed to optional catalogs",
						severity: "BLOCK",
						status: "FIXED",
						resolution: "Moved references into the shared unit and added a guard.",
					}),
					makeAdvisoryFinding({
						id: "F2",
						summary: "Narrowing an existing install deletes files without confirmation",
						severity: "BLOCK",
						status: "OPEN",
						resolution: "Owner: PR author — add a refusal guard before merge.",
					}),
					makeAdvisoryFinding({
						id: "F3",
						summary: "Unit-selection check skips Cursor rules when the folder is absent",
						status: "IN PROGRESS",
						resolution: "Owner: PR author — updating folder check.",
					}),
					makeAdvisoryFinding({
						id: "F4",
						summary: "Legacy destination inventories need a manual unit field",
						status: "DEFERRED",
						resolution: "Recorded in docs/debt.md (DEBT-066).",
						deferral,
						acceptance: deferral,
					}),
					makeAdvisoryFinding({
						id: "F5",
						summary: "Suggested extracting a helper used only once",
						level: "low",
						status: "REJECTED",
						resolution: "Single caller only; kept inline per project simplicity rules.",
					}),
				],
				debt: [
					makeDebt({
						target: "follow-up",
						statement: "Document the unit selection flag in the adoption guide.",
						destination: "docs/debt.md (DEBT-067)",
					}),
				],
			},
		};

		const rendered = render(publication);

		expect(isPublicationError(rendered.result) ? rendered.result.code : "").toBe("");
		const body = rendered.bodies[0]!;
		expect(headingOrder(body)).toEqual([
			"Why",
			"What changed",
			"Before and after",
			"Breaking changes",
			"Change risk",
			"Test plan",
			"Review findings",
			"Open debt",
			"Action after merge",
			"Related issues",
		]);
		expect(body).toContain("**Visual note:** Contrast screenshot in the delivery notes.");
		expect(body).toContain(
			"## Breaking changes\n\n- Development-only installs stop shipping references to unselected units.\n- Migration: Re-run apply in enrolled destinations.",
		);
		expect(body).toContain(
			"## Change risk\n\n**Medium** — Moves shared rules behind unit selection; full installs are unchanged.",
		);
		expect(body).toContain("<summary>How it was checked (2 checks passed)</summary>");
		expect(body).toContain(
			"- **Full install:** ran init and check against a disposable folder — All three units delivered; exit 0.",
		);
		expect(body).toContain(
			"5 issues recorded in review: **1 open**, **1 in progress**, **1 resolved**, **1 deferred to technical debt**, **1 not a defect** (1 critical open).",
		);
		expect(body).toContain(
			"| Issue | Severity | Status | Outcome |\n| --- | --- | --- | --- |\n" +
				"| Shared rules still pointed to optional catalogs | Critical | Resolved | Moved references into the shared unit and added a guard. |\n" +
				"| Narrowing an existing install deletes files without confirmation | Critical | Open | Owner: PR author — add a refusal guard before merge. |\n" +
				"| Unit-selection check skips Cursor rules when the folder is absent | Moderate | In progress | Owner: PR author — updating folder check. |\n" +
				"| Legacy destination inventories need a manual unit field | Moderate | Deferred | Recorded in docs/debt.md (DEBT-066). |\n" +
				"| Suggested extracting a helper used only once | Low | Not a defect | Single caller only; kept inline per project simplicity rules. |",
		);
		expect(body).toContain(
			"## Open debt\n\n- Migrate legacy destination inventories automatically — tracked in docs/debt.md (DEBT-066), authorized by user on 2026-11-20.\n" +
				"- Document the unit selection flag in the adoption guide — tracked in docs/debt.md (DEBT-067), authorized by user on 2026-11-20.",
		);
		expect(body).toContain("## Action after merge\n\n- Run pnpm aicore apply in enrolled destinations.");
		expect(body).toContain("## Related issues\n\n- Closes #123\n- Relates to #124");
		expect(body).not.toMatch(/\bF[1-9]\b/u);
		expect(body).not.toContain(HEAD_SHA);
	});

	it("renders the human-readable humanization for every finding status and severity level", () => {
		const base = makeSingleStagePublication();
		const rendered = render({
			...base,
			review: {
				...base.review!,
				findings: [
					makeAdvisoryFinding({ id: "F1", status: "FIXED", severity: "BLOCK" }),
					makeAdvisoryFinding({ id: "F2", status: "REJECTED", level: "low" }),
				],
			},
		});

		const body = rendered.bodies[0]!;
		expect(body).toContain("2 issues recorded in review: **1 resolved**, **1 not a defect**.");
		expect(body).toContain("| Critical | Resolved |");
		expect(body).toContain("| Low | Not a defect |");
		expect(body).not.toContain("F1");
		expect(body).not.toContain("F2");
	});

	it("renders a passing verdict line as the last line and keeps prose dots and parentheses unescaped", () => {
		const rendered = render(makeReviewPublication());

		expect(rendered.result).toEqual({
			status: "prepared",
			command: "render",
			title: TITLE,
			headSha: HEAD_SHA,
			prNumber: 12,
		});
		const body = rendered.bodies[0]!;
		expect(body).toContain("[PASS] — Zero open findings; every required check is verified.\n");
		expect(body).not.toContain("\\.md");
		expect(body).not.toContain("\\.");
		expect(body).not.toContain("- PR:");
		expect(body).not.toContain("Immutable head SHA");
	});

	it("escapes HTML and Markdown control while leaving dots and parentheses readable in prose", () => {
		const rendered = render({
			...makeCreationPublication(),
			why: ['See docs/debt.md (DEBT-066) <script>alert("x")</script> *bold* a|b'],
			whatChanged: ["# heading-like bullet with `code` and _emphasis_"],
			beforeAfter: {
				before: "Line with <b>tag</b> and pipe | inside",
				after: "Done.",
			},
		});

		const body = rendered.bodies[0]!;
		expect(body).toContain('See docs/debt.md (DEBT-066) &lt;script&gt;alert("x")&lt;/script&gt; \\*bold\\* a\\|b');
		expect(body).toContain("- \\# heading-like bullet with \\`code\\` and \\_emphasis\\_");
		expect(body).toContain("**Before:** Line with &lt;b&gt;tag&lt;/b&gt; and pipe \\| inside");
		expect(body).not.toContain("<script>");
	});

	it("returns the reader refusal without writing a body", () => {
		const rendered = render({ code: "INPUT_INVALID", message: "valid JSON publication required" });

		expect(rendered.result).toEqual({ code: "INPUT_INVALID", message: "valid JSON publication required" });
		expect(rendered.bodies).toEqual([]);
	});

	it("refuses a body that does not match the canonical body format without writing", () => {
		const rendered = render(makeCreationPublication(), () => "not a canonical body");

		expect(isPublicationError(rendered.result) ? rendered.result.code : "").toBe("BODY_INVALID");
		expect(rendered.bodies).toEqual([]);
	});
});

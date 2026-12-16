import { describe, expect, it } from "vitest";

import { RenderPublication } from "#scripts/pr_content/application/render_publication.ts";
import type { PublicationRenderer } from "#scripts/pr_content/domain/ports.ts";
import { isPublicationError } from "#scripts/pr_content/domain/records.ts";
import type { Publication, PublicationError, RenderedPublication } from "#scripts/pr_content/domain/records.ts";
import { renderPublication } from "#scripts/pr_content/domain/rendering.ts";
import {
	HEAD_SHA,
	makeAdvisoryFinding,
	makeCreationPublication,
	makeDecision,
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

describe("rendering one publication body", () => {
	it("renders a draft creation input with no review record", () => {
		const rendered = render(makeCreationPublication());

		expect(rendered.result).toEqual({ status: "prepared", command: "render", title: TITLE });
		expect(rendered.bodies).toHaveLength(1);
		expect(rendered.bodies[0]).toContain("No review findings yet.");
	});

	it("renders a single-stage review body without a PR number line when review.prNumber is omitted", () => {
		const rendered = render(makeSingleStagePublication());

		expect(rendered.result).toEqual({
			status: "prepared",
			command: "render",
			title: TITLE,
			headSha: HEAD_SHA,
		});
		expect(rendered.bodies[0]).toContain("## Findings / blockers\n\nNo findings.");
		expect(rendered.bodies[0]).toContain("## Test evidence");
		expect(rendered.bodies[0]).not.toContain("- PR: `#");
		expect(rendered.bodies[0]).toContain(`- Immutable head SHA: \`${HEAD_SHA}\``);
		expect(rendered.bodies[0]).toContain("- Base: `origin/main`");
		expect(rendered.bodies[0]).toContain(`- Scope command: \`git diff "origin/main"...${HEAD_SHA}\``);
	});

	it("renders the PR number line and verdict when review.prNumber and verdict are present", () => {
		const rendered = render(makeReviewPublication());

		expect(rendered.result).toEqual({
			status: "prepared",
			command: "render",
			title: TITLE,
			headSha: HEAD_SHA,
			prNumber: 12,
		});
		expect(rendered.bodies[0]).toContain("- PR: `#12`");
		expect(rendered.bodies[0]).toContain("[PASS] — Zero open findings; every required check is verified\\.");
	});

	it("renders the findings table and open debt of a deferred finding", () => {
		const base = makeReviewPublication();
		const deferral = makeDecision({ actor: "user", destination: "debt.md DEBT-070" });
		const rendered = render({
			...base,
			review: {
				...base.review!,
				findings: [makeAdvisoryFinding({ status: "DEFERRED", acceptance: deferral, deferral })],
				verdict: { kind: "ADVISORY", basis: "user 2026-11-20" },
			},
		});

		expect(rendered.result).toEqual({
			status: "prepared",
			command: "render",
			title: TITLE,
			headSha: HEAD_SHA,
			prNumber: 12,
		});
		expect(rendered.bodies[0]).toContain("| F1 | `ADVISORY` | `DEFERRED` |");
		expect(rendered.bodies[0]).toContain(
			"## Open debt\n\n- F1 — debt\\.md DEBT-070, authorized by user on 2026-11-20",
		);
		expect(rendered.bodies[0]).toContain("[ADVISORY] — user 2026-11-20");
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

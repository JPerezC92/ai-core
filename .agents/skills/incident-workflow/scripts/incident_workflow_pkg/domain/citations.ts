/** The files a ticket record cites through its `path:` entries, and which of them it may cite. */

/**
 * Where a citation leads once every link on its way is followed. `fromTicket`
 * is the `/`-separated route from the ticket folder, or `null` when no relative
 * route exists, such as another drive.
 */
export type CitationLocation =
	| { readonly kind: "absolute" }
	| { readonly kind: "relative"; readonly fromTicket: string | null };

/** The paths a ticket record cites, in order; a commented-out entry cites nothing. */
export function readCitedPaths(content: string): string[] {
	const withoutComments = content.replace(/<!--[\s\S]*?-->/g, "");
	return [...withoutComments.matchAll(/\bpath:\s*\**\s*([^\n]+)/g)]
		.map((match) =>
			(match[1] ?? "")
				.trim()
				.replace(/^`+|`+$/g, "")
				.trim(),
		)
		.filter(Boolean);
}

/** The route of a citation that stays inside the ticket folder, or `null` for an unsafe one. */
export function routeInsideTicket(location: CitationLocation): string | null {
	if (location.kind === "absolute" || location.fromTicket === null) return null;
	const { fromTicket } = location;
	return fromTicket === ".." || fromTicket.startsWith("../") ? null : fromTicket;
}

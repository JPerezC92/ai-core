/**
 * Typed failures for the synchronization CLI.
 *
 * Every failure is a value with a stable code and a message, per architecture
 * contract C5; the CLI never throws a business failure and never invents a
 * domain error from an unexpected exception. A message never names a
 * command-line option: the delivery edge adds its own syntax (C12).
 */

export type Failure =
	| {
			readonly code: "invalid-unit" | "unavailable-configuration" | "invalid-destination";
			readonly message: string;
	  }
	| { readonly code: "unsupported-editor"; readonly editor: string; readonly message: string }
	| { readonly code: "unknown-editor"; readonly destinationIsBound: boolean; readonly message: string };

export type Result<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: Failure };

export function succeed<T>(value: T): Result<T> {
	return { ok: true, value };
}

export function fail<T = never>(failure: Failure): Result<T> {
	return { ok: false, failure };
}

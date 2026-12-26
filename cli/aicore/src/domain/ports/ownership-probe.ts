/**
 * Domain port: existence, without content, of a destination's paths.
 */

export interface OwnershipProbe {
	join(root: string, path: string): string;
	exists(path: string): Promise<boolean>;
}

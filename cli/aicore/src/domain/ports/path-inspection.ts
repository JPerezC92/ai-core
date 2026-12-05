/**
 * Domain port: the path and file-tree questions clearance expansion asks.
 *
 * Read-only by construction. Path composition, file existence and enumeration
 * over one root are all an expansion needs; ensuring a directory and writing a
 * file are not capabilities this operation may hold. The engine's wider
 * `FilesystemLayout` satisfies this port structurally.
 */

export interface PathInspection {
	/** Report whether the path exists as a regular file. */
	isFile(path: string): Promise<boolean>;
	/** Join a relative POSIX path onto a root path. */
	join(root: string, relative: string): string;
	/** Every regular file under `root`, as root-relative POSIX paths. */
	enumerateFilesUnder(root: string): Promise<readonly string[]>;
}

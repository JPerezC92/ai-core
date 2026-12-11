/**
 * Verify that no dependency version has drifted from the single root source.
 *
 * Two rules are checked:
 *
 *   1. A workspace package must reference a catalogued dependency as
 *      `catalog:`. Restating the number is the duplication the catalog exists
 *      to remove, and `pnpm install` accepts a restated version without
 *      complaint, so only an explicit check catches it.
 *   2. A distributed skill package must carry the same version the catalog
 *      declares. Those packages are copied out as self-contained artifacts, so
 *      they cannot use `catalog:`; they are kept honest from here instead.
 *
 * The catalog and the workspace project list are both read through `pnpm`
 * itself, so this check never re-implements the workspace file's syntax.
 *
 * Exit 0 only when no package diverges. Any other exit code names every
 * divergent package and dependency.
 *
 * Usage: node scripts/check-dependency-drift.mjs
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

/** Where distributed, self-contained skill packages live inside the workspace. */
const DISTRIBUTED_SKILL_PREFIX = [".agents", "skills"];

/** Dependency maps this check reads from a package manifest. */
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "optionalDependencies"];

/** Run a pnpm subcommand in the workspace root and parse its JSON output. */
function pnpmJson(args) {
	const stdout = execFileSync("pnpm", args, {
		cwd: process.cwd(),
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	});
	return JSON.parse(stdout);
}

/** Read the workspace catalog as pnpm resolves it. */
function readCatalog() {
	const catalog = pnpmJson(["config", "get", "catalog"]);
	if (catalog === null || typeof catalog !== "object" || Array.isArray(catalog)) {
		throw new Error("pnpm reported no catalog; define `catalog` in pnpm-workspace.yaml");
	}
	return catalog;
}

/** Enumerate every workspace project pnpm knows about. */
function readProjects() {
	const projects = pnpmJson(["list", "-r", "--depth", "-1", "--json"]);
	if (!Array.isArray(projects)) {
		throw new Error("pnpm did not report a workspace project list");
	}
	return projects;
}

/** True when the project path is a distributed skill package. */
function isDistributedSkill(root, projectPath) {
	const segments = relative(root, projectPath).split(sep);
	return (
		segments.length === DISTRIBUTED_SKILL_PREFIX.length + 1 &&
		segments[0] === DISTRIBUTED_SKILL_PREFIX[0] &&
		segments[1] === DISTRIBUTED_SKILL_PREFIX[1]
	);
}

/** Read the dependency declarations of one package manifest. */
function readDeclarations(projectPath) {
	const manifest = JSON.parse(readFileSync(resolve(projectPath, "package.json"), "utf8"));
	const declarations = new Map();
	for (const field of DEPENDENCY_FIELDS) {
		for (const [name, version] of Object.entries(manifest[field] ?? {})) {
			declarations.set(name, { version, field });
		}
	}
	return declarations;
}

function main() {
	const root = process.cwd();
	const catalog = readCatalog();
	const violations = [];
	let checked = 0;

	for (const project of readProjects()) {
		const relativePath = relative(root, project.path).split(sep).join("/");
		const declarations = readDeclarations(project.path);
		const distributed = isDistributedSkill(root, project.path);

		for (const [name, catalogVersion] of Object.entries(catalog)) {
			const declaration = declarations.get(name);
			if (declaration === undefined) continue;

			if (distributed) {
				checked += 1;
				if (declaration.version !== catalogVersion) {
					violations.push({
						package: relativePath,
						dependency: name,
						declared: declaration.version,
						expected: catalogVersion,
						rule: "a distributed package must carry the catalogued version",
					});
				}
				continue;
			}

			checked += 1;
			if (declaration.version !== "catalog:") {
				violations.push({
					package: relativePath,
					dependency: name,
					declared: declaration.version,
					expected: "catalog:",
					rule: "a workspace package must reference the catalog instead of restating the version",
				});
			}
		}

		if (distributed) {
			for (const [name, declaration] of declarations) {
				if (declaration.version === "catalog:") {
					violations.push({
						package: relativePath,
						dependency: name,
						declared: declaration.version,
						expected: "a concrete version",
						rule: "a distributed package cannot resolve a catalog outside this workspace",
					});
				}
			}
		}
	}

	const report = {
		catalog: Object.keys(catalog).length,
		checked,
		violations,
	};
	process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
	process.exitCode = violations.length === 0 ? 0 : 1;
}

main();

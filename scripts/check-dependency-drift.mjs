/**
 * Verify that no dependency version has drifted from the single root source.
 *
 * A catalogued dependency must be referenced as `catalog:` in every workspace
 * package. Restating the number is the duplication the catalog exists to
 * remove, and `pnpm install` accepts a restated version without complaint, so
 * only an explicit check catches it.
 *
 * The catalog and the workspace project list are both read through `pnpm`
 * itself, so this check never re-implements the workspace file's syntax.
 *
 * The distributed skill packages are covered by the same rule. They are copied
 * out as self-contained directories, so a receiving project has to declare this
 * catalog at its root and list the skills as workspace members before an
 * installation resolves; that requirement is documented where adoption is
 * described, and it is the receiving project's to satisfy.
 *
 * Exit 0 only when no package diverges. Any other exit code names every
 * divergent package and dependency.
 *
 * Usage: node scripts/check-dependency-drift.mjs
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

/** Dependency maps this check reads from a package manifest. */
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "optionalDependencies"];

/** Milliseconds before a pnpm call is abandoned, so a stalled one fails the gate instead of hanging it. */
const PNPM_TIMEOUT_MS = 60_000;

/** Run a pnpm subcommand in the workspace root and parse its JSON output. */
function pnpmJson(args) {
	const stdout = execFileSync("pnpm", args, {
		cwd: process.cwd(),
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
		timeout: PNPM_TIMEOUT_MS,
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

/** True when the project path is the workspace root. */
function isRootProject(projectPath) {
	return resolve(projectPath) === resolve(process.cwd());
}

/** Read a manifest's declared Node.js support range. */
function readNodeFloor(projectPath) {
	const manifest = JSON.parse(readFileSync(resolve(projectPath, "package.json"), "utf8"));
	const declared = manifest.engines?.node;
	return typeof declared === "string" ? declared : undefined;
}

/** Reduce a semver range or exact pin to its first major.minor, or undefined. */
function majorMinor(value) {
	const match = /(\d+)\.(\d+)\.\d+/u.exec(value ?? "");
	return match === null ? undefined : `${match[1]}.${match[2]}`;
}

function main() {
	const root = process.cwd();
	const catalog = readCatalog();
	const violations = [];
	const shared = new Map();
	let checked = 0;

	for (const project of readProjects()) {
		const relativePath = relative(root, project.path).split(sep).join("/");
		const declarations = readDeclarations(project.path);

		for (const [name, declaration] of declarations) {
			shared.set(name, [...(shared.get(name) ?? []), { relativePath, declaration }]);
		}

		for (const name of Object.keys(catalog)) {
			const declaration = declarations.get(name);
			if (declaration === undefined) continue;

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
	}

	// The reverse direction: a dependency two packages declare but the catalog
	// does not hold is the duplication itself, and `pnpm install` accepts it
	// silently. Without this pass the check would only police the entries
	// someone remembered to catalogue.
	for (const [name, declarations] of shared) {
		if (declarations.length < 2) continue;
		if (Object.hasOwn(catalog, name)) continue;
		checked += 1;
		violations.push({
			package: declarations.map((entry) => entry.relativePath).join(", "),
			dependency: name,
			declared: declarations[0].declaration.version,
			expected: "a catalog entry",
			rule: "a dependency declared by more than one workspace package must be declared in the catalog",
		});
	}

	// The type definitions must describe the runtime the repository claims to
	// support. Newer types let `tsc` accept an API that does not exist at the
	// declared floor, and the failure then happens at run time instead of at
	// compile time, on the machine of whoever is on the oldest supported Node.
	const rootProject = readProjects().find((project) => isRootProject(project.path));
	const nodeFloor = readNodeFloor(rootProject?.path ?? root);
	const floorMajorMinor = majorMinor(nodeFloor);
	const typesMajorMinor = majorMinor(catalog["@types/node"]);
	if (floorMajorMinor === undefined || typesMajorMinor === undefined) {
		violations.push({
			package: "package.json",
			dependency: "@types/node",
			declared: catalog["@types/node"] ?? "absent",
			expected: `a version line matching engines.node (${nodeFloor ?? "not declared"})`,
			rule: "the type definitions could not be compared with the declared runtime floor",
		});
	} else {
		checked += 1;
		if (typesMajorMinor !== floorMajorMinor) {
			violations.push({
				package: "package.json",
				dependency: "@types/node",
				declared: catalog["@types/node"],
				expected: `the ${floorMajorMinor} line of engines.node`,
				rule: "the type definitions must describe the oldest supported runtime",
			});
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

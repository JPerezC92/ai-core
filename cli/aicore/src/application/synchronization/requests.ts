/**
 * What one synchronization command is asked to do.
 *
 * The roots and the inventory path every command needs, the editor profile the
 * run acts for, and the units the operator selected.
 */

import type { DistributionUnit } from "#domain/synchronization/constants.ts";
import type { EditorProfile } from "#domain/synchronization/editor-profile.ts";

/** A read or write command's inputs. */
export type SynchronizationRequest = {
	readonly sourceRoot: string;
	readonly destinationRoot: string;
	readonly bindingsPath: string;
	/** The requested editor profile; absent leaves the destination's own choice. */
	readonly editor: EditorProfile | undefined;
	/**
	 * The selected units; absent leaves the destination's recorded choice in force
	 * and an unrecorded destination receives every selectable unit.
	 */
	readonly units?: readonly DistributionUnit[];
};

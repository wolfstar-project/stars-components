import { computePosition } from './hash.js';
import { ExperimentBucket } from './types.js';
import type { ExperimentDefinition, ExperimentSnapshot, ResolveEntityType, ResolveOptions, ResolveResult } from './types.js';

const NotEligible = (source: ResolveResult['source']): ResolveResult => ({ bucket: ExperimentBucket.NotEligible, source });

/**
 * Resolves the bucket of an entity in one experiment: disabled, then wrong kind of entity or outside the window,
 * then a manual override, then the hash against the rollout.
 *
 * The scope of the experiment is not checked here, see {@link resolveFromSnapshot}.
 */
export function resolveDefinition(
	definition: ExperimentDefinition,
	entityType: ResolveEntityType,
	entityId: string,
	now: Date = new Date()
): ResolveResult {
	if (!definition.enabled) return NotEligible('disabled');

	// A guild experiment never resolves for a user and the other way round: without this the hash would assign
	// an entity of the wrong kind.
	const kind = entityType === 'guild' ? 'GUILD' : 'USER';
	if (definition.entityType !== 'BOTH' && definition.entityType !== kind) return NotEligible('disabled');

	if (definition.startDate !== null && new Date(definition.startDate) > now) return NotEligible('disabled');
	if (definition.endDate !== null && new Date(definition.endDate) < now) return NotEligible('expired');

	const override = definition.overrides.find((entry) => entry.entityType === kind && entry.entityId === entityId);
	if (override) return { bucket: toBucket(override.bucket), source: 'override' };

	const position = computePosition(definition.id, entityId);
	return { bucket: position < definition.rollout ? ExperimentBucket.Eligible : ExperimentBucket.NotEligible, source: 'hash' };
}

/**
 * Resolves an entity against a snapshot. An experiment the snapshot does not hold, or that is limited to another
 * bot, is not eligible: the feature stays off.
 */
export function resolveFromSnapshot(
	snapshot: ExperimentSnapshot | null,
	experimentKey: string,
	entityType: ResolveEntityType,
	entityId: string,
	options: ResolveOptions = {}
): ResolveResult {
	const botId = options.botId ?? null;
	const definition = snapshot?.experiments.find((experiment) => experiment.id === experimentKey);
	if (!definition || (definition.botId !== null && definition.botId !== botId)) return NotEligible('disabled');
	return resolveDefinition(definition, entityType, entityId, options.now);
}

/** Whether a result turns the feature on. */
export function isEligibleBucket(bucket: ExperimentBucket): boolean {
	return bucket === ExperimentBucket.Eligible || bucket === ExperimentBucket.Override;
}

/** A stored number that is no known bucket is not eligible, so a corrupt row can never turn a feature on. */
function toBucket(value: number): ExperimentBucket {
	return value === ExperimentBucket.Eligible || value === ExperimentBucket.Override ? value : ExperimentBucket.NotEligible;
}

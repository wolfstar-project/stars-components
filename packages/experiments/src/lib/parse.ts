import { ExperimentBucket } from './types.js';
import type { ExperimentDefinition, ExperimentEntityType, ExperimentOverrideEntry, ExperimentSnapshot } from './types.js';

const EntityTypes: readonly string[] = ['GUILD', 'USER', 'BOTH'] satisfies ExperimentEntityType[];

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseDate(value: unknown): string | null | undefined {
	if (value === null) return null;
	return typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : undefined;
}

function parseOverride(value: unknown): ExperimentOverrideEntry | null {
	if (!isRecord(value)) return null;
	const { entityType, entityId, bucket } = value;
	if (entityType !== 'GUILD' && entityType !== 'USER') return null;
	if (typeof entityId !== 'string' || entityId === '') return null;
	if (bucket !== ExperimentBucket.Eligible && bucket !== ExperimentBucket.NotEligible && bucket !== ExperimentBucket.Override) return null;
	return { entityType, entityId, bucket };
}

function parseDefinition(value: unknown): ExperimentDefinition | null {
	if (!isRecord(value)) return null;
	const { id, entityType, enabled, rollout, botId, overrides } = value;
	const startDate = parseDate(value.startDate);
	const endDate = parseDate(value.endDate);

	if (typeof id !== 'string' || id === '') return null;
	if (typeof entityType !== 'string' || !EntityTypes.includes(entityType)) return null;
	if (typeof enabled !== 'boolean') return null;
	if (typeof rollout !== 'number' || !Number.isInteger(rollout) || rollout < 0 || rollout > 10_000) return null;
	if (startDate === undefined || endDate === undefined) return null;
	if (botId !== null && typeof botId !== 'string') return null;
	if (!Array.isArray(overrides)) return null;

	return {
		id,
		entityType: entityType as ExperimentEntityType,
		enabled,
		rollout,
		startDate,
		endDate,
		botId,
		// A broken override is dropped, not trusted: the entity falls back to the hash.
		overrides: overrides.map(parseOverride).filter((entry): entry is ExperimentOverrideEntry => entry !== null)
	};
}

/**
 * Reads what `GET /experiments/snapshot` answered. A body that is not a snapshot gives `null`, and an experiment
 * that is broken is left out, so a bad row turns one feature off and never the whole snapshot.
 */
export function parseSnapshot(value: unknown): ExperimentSnapshot | null {
	if (!isRecord(value) || value.version !== 1 || typeof value.generatedAt !== 'string' || !Array.isArray(value.experiments)) return null;
	return {
		version: 1,
		generatedAt: value.generatedAt,
		experiments: value.experiments.map(parseDefinition).filter((definition): definition is ExperimentDefinition => definition !== null)
	};
}

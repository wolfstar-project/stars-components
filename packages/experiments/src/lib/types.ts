/**
 * The bucket an entity lands in for an experiment. The numbers are stored by Ring and sent in its
 * snapshot, so they never change.
 */
export enum ExperimentBucket {
	/** Assigned in by the hash, or by an override: the feature is active. */
	Eligible = 0,
	/** Assigned out by the hash, or the experiment is disabled or expired: the feature is inactive. */
	NotEligible = 1,
	/** Forced on by an administrator: the feature is active whatever the rollout says. */
	Override = 2
}

/** Why an entity got its bucket, following the order of the resolution: disabled, expired, override, hash. */
export type ResolutionSource = 'disabled' | 'expired' | 'override' | 'hash';

/** What a definition or an override applies to. */
export type ExperimentEntityType = 'GUILD' | 'USER' | 'BOTH';

/** The kind of entity being resolved. */
export type ResolveEntityType = 'guild' | 'user';

export interface ResolveResult {
	bucket: ExperimentBucket;
	source: ResolutionSource;
}

/** A manual override of a guild or a user. It always wins over the hash. */
export interface ExperimentOverrideEntry {
	entityType: 'GUILD' | 'USER';
	entityId: string;
	bucket: ExperimentBucket;
}

/** One experiment as Ring keeps it, with its overrides. Dates are ISO 8601 strings in UTC. */
export interface ExperimentDefinition {
	/** The immutable key, `{YYYYMMDD}-{category}-{slug}`. */
	id: string;
	entityType: ExperimentEntityType;
	enabled: boolean;
	/** On a scale of 0 to 10000: 5000 is half of the entities, 10000 all of them. */
	rollout: number;
	startDate: string | null;
	endDate: string | null;
	/** The bot the experiment is limited to, `null` for every consumer. */
	botId: string | null;
	overrides: ExperimentOverrideEntry[];
}

/** What `GET /experiments/snapshot` answers. */
export interface ExperimentSnapshot {
	version: 1;
	generatedAt: string;
	experiments: ExperimentDefinition[];
}

export interface ResolveOptions {
	/** The consumer's scope. `null` or omitted resolves the experiments of no bot only. */
	botId?: string | null;
	/** The moment to resolve at. Defaults to now. */
	now?: Date;
}

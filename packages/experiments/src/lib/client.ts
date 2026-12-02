import { parseSnapshot } from './parse.js';
import { isEligibleBucket, resolveFromSnapshot } from './resolve.js';
import type { ExperimentSnapshot, ResolveEntityType, ResolveResult } from './types.js';

export interface ExperimentClientOptions {
	/** Ring's snapshot route, such as `https://ring.example/experiments/snapshot`. */
	url: string;
	/** The token Ring maps to this consumer, sent as the `authorization` header. */
	token: string;
	/** The consumer's scope, sent to Ring and used to resolve. `null` or omitted: the experiments of no bot only. */
	botId?: string | null;
	/** How often the snapshot is read again, in milliseconds. Defaults to a minute. */
	refreshInterval?: number;
	/** How long a read waits on Ring, in milliseconds. Defaults to 2 seconds. */
	timeout?: number;
	/** Defaults to the global `fetch`. */
	fetch?: typeof fetch;
	/** Called with every failed read. The last good snapshot stays in use. */
	onError?: (error: unknown) => void;
}

const DefaultRefreshInterval = 60_000;
const DefaultTimeout = 2000;

/**
 * Keeps Ring's snapshot of the experiments in memory and resolves against it, so a check never waits on the network.
 *
 * While the snapshot is not loaded, because Ring was never reached, nothing is eligible: a feature behind an
 * experiment stays off, as it is when no experiment exists. A failed read keeps the last good snapshot.
 */
export class ExperimentClient {
	readonly #options: Required<Omit<ExperimentClientOptions, 'onError' | 'botId'>> & Pick<ExperimentClientOptions, 'onError'>;
	readonly #botId: string | null;
	#snapshot: ExperimentSnapshot | null = null;
	#etag: string | null = null;
	#timer: ReturnType<typeof setInterval> | null = null;
	#pending: Promise<boolean> | null = null;

	public constructor(options: ExperimentClientOptions) {
		this.#botId = options.botId ?? null;
		this.#options = {
			url: options.url,
			token: options.token,
			refreshInterval: options.refreshInterval ?? DefaultRefreshInterval,
			timeout: options.timeout ?? DefaultTimeout,
			fetch: options.fetch ?? ((input, init) => fetch(input, init)),
			onError: options.onError
		};
	}

	/** Whether a snapshot was read at least once. */
	public get loaded(): boolean {
		return this.#snapshot !== null;
	}

	/** The snapshot in use, `null` until the first read succeeds. */
	public get snapshot(): ExperimentSnapshot | null {
		return this.#snapshot;
	}

	/** Reads the snapshot once and then on every interval. A failed read is reported and never thrown. */
	public async start(): Promise<void> {
		// A second start waits for the read of the first one, so both return once a snapshot is in.
		if (this.#timer !== null) {
			await this.#pending;
			return;
		}
		this.#timer = setInterval(() => void this.refresh(), this.#options.refreshInterval);
		// A timer of ours must never be what keeps a process alive.
		(this.#timer as { unref?: () => void }).unref?.();
		await this.refresh();
	}

	public stop(): void {
		if (this.#timer !== null) clearInterval(this.#timer);
		this.#timer = null;
	}

	/** Reads the snapshot now. Resolves `true` when it changed. Reads that overlap share one request. */
	public refresh(): Promise<boolean> {
		this.#pending ??= this.#read().finally(() => {
			this.#pending = null;
		});
		return this.#pending;
	}

	public resolve(experimentKey: string, entityType: ResolveEntityType, entityId: string, now?: Date): ResolveResult {
		return resolveFromSnapshot(this.#snapshot, experimentKey, entityType, entityId, { botId: this.#botId, now });
	}

	/** Whether the feature behind an experiment is on for a guild or a user. */
	public isEligible(experimentKey: string, entityType: ResolveEntityType, entityId: string, now?: Date): boolean {
		return isEligibleBucket(this.resolve(experimentKey, entityType, entityId, now).bucket);
	}

	async #read(): Promise<boolean> {
		try {
			const url = new URL(this.#options.url);
			if (this.#botId !== null) url.searchParams.set('botId', this.#botId);

			const headers: Record<string, string> = { authorization: this.#options.token, accept: 'application/json' };
			if (this.#etag !== null && this.#snapshot !== null) headers['if-none-match'] = this.#etag;

			const response = await this.#options.fetch(url, { headers, signal: AbortSignal.timeout(this.#options.timeout) });
			if (response.status === 304) return false;
			if (!response.ok) throw new Error(`Ring answered ${response.status} to the experiments snapshot`);

			const snapshot = parseSnapshot(await response.json());
			if (snapshot === null) throw new Error('Ring sent an experiments snapshot that cannot be read');

			this.#snapshot = snapshot;
			this.#etag = response.headers.get('etag');
			return true;
		} catch (error) {
			this.#options.onError?.(error);
			return false;
		}
	}
}

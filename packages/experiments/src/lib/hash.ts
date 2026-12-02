const C1 = 3432918353; // 0xcc9e2d51
const C2 = 461845907; // 0x1b873593
const Mix = 3864292196; // 0xe6546b64
const FMix1 = 2246822507; // 0x85ebca6b
const FMix2 = 3266489909; // 0xc2b2ae35
const ByteMask = 255;

/** The scale of the rollout and of {@link computePosition}. */
export const RolloutScale = 10_000;

/**
 * MurmurHash3 (x86, 32-bit), the hash Discord and Split.io bucket with. It is written out here so every consumer
 * assigns an entity to the same bucket without a dependency. It matches `murmurhash.v3(key)` of the `murmurhash` package
 * for keys of characters up to U+00FF, which is all that experiment keys (slugs) and snowflakes hold.
 */
export function murmurHash3(key: string, seed = 0): number {
	const remainder = key.length & 3;
	const bytes = key.length - remainder;

	let h1 = seed;
	let i = 0;

	while (i < bytes) {
		let k1 =
			(key.charCodeAt(i) & ByteMask) |
			((key.charCodeAt(++i) & ByteMask) << 8) |
			((key.charCodeAt(++i) & ByteMask) << 16) |
			((key.charCodeAt(++i) & ByteMask) << 24);
		++i;

		k1 = Math.imul(k1, C1);
		k1 = (k1 << 15) | (k1 >>> 17);
		k1 = Math.imul(k1, C2);

		h1 ^= k1;
		h1 = (h1 << 13) | (h1 >>> 19);
		h1 = (Math.imul(h1, 5) + Mix) | 0;
	}

	// The last one to three characters, folded in little-endian like the full blocks.
	if (remainder > 0) {
		let k1 = 0;
		if (remainder === 3) k1 ^= (key.charCodeAt(i + 2) & ByteMask) << 16;
		if (remainder >= 2) k1 ^= (key.charCodeAt(i + 1) & ByteMask) << 8;
		k1 ^= key.charCodeAt(i) & ByteMask;
		k1 = Math.imul(k1, C1);
		k1 = (k1 << 15) | (k1 >>> 17);
		k1 = Math.imul(k1, C2);
		h1 ^= k1;
	}

	h1 ^= key.length;
	h1 ^= h1 >>> 16;
	h1 = Math.imul(h1, FMix1);
	h1 ^= h1 >>> 13;
	h1 = Math.imul(h1, FMix2);
	h1 ^= h1 >>> 16;

	return h1 >>> 0;
}

/** The position of an entity in an experiment, in `[0, 9999]`: `MurmurHash3("{experiment}:{entity}") % 10000`. */
export function computePosition(experimentKey: string, entityId: string): number {
	return murmurHash3(`${experimentKey}:${entityId}`) % RolloutScale;
}

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { hostOf, listOf, type DemoMapState } from './demo-map.svelte.js';

	type Props = {
		title: string;
		caption?: string;
		/**
		 * What the demo's map reports. With it, the frame says when the map is
		 * loading, why it could not load, and which hosts failed once it had.
		 */
		map?: DemoMapState;
		/** Interactive controls shown under the map. */
		controls?: Snippet;
		children: Snippet;
	};

	let { title, caption, map, controls, children }: Props = $props();

	const failure = $derived.by(() => {
		const error = map?.status === 'error' ? map.error : null;
		if (!error) return null;

		// The URL of a request that failed, which a reason such as no WebGL has not.
		const host = hostOf((error as { url?: unknown }).url);
		return host ? `Its style did not load from ${host}.` : error.message;
	});

	// Said once: a style that failed is the failure above, not a notice too.
	const notice = $derived(
		map && map.status !== 'error' && map.failedHosts.length > 0
			? `Part of this map did not load from ${listOf(map.failedHosts)}.`
			: null
	);
</script>

<section class="demo">
	<header>
		<h3>{title}</h3>
		<span class="badge">live</span>
	</header>

	<div class="stage">
		{@render children()}

		{#if map}
			<div class="state" class:failed={failure} aria-live="polite">
				{#if map.status === 'loading'}
					<span class="loading" data-demo-loading>Loading map…</span>
				{:else if failure}
					<div class="failure" data-demo-failure>
						<strong>The map could not load.</strong>
						<span>{failure}</span>
					</div>
				{/if}
			</div>
		{/if}
	</div>

	{#if map}
		<div aria-live="polite">
			{#if notice}
				<p class="notice" data-demo-notice>{notice}</p>
			{/if}
		</div>
	{/if}

	{#if controls}
		<div class="controls">{@render controls()}</div>
	{/if}

	{#if caption}
		<p class="caption">{caption}</p>
	{/if}
</section>

<style>
	.demo {
		margin: 1.5rem 0 2rem;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		background: var(--bg-raised);
		box-shadow: var(--shadow);
		overflow: hidden;
	}

	header {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.7rem 1rem;
		border-bottom: 1px solid var(--border);
	}

	h3 {
		font-size: 0.95rem;
		font-weight: 600;
	}

	.badge {
		margin-left: auto;
		padding: 0.1rem 0.45rem;
		border-radius: 999px;
		background: var(--accent-soft);
		color: var(--accent);
		font-size: 0.68rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.stage {
		position: relative;
		height: 22rem;
		background: var(--bg-subtle);
	}

	/* Over the map, and never in the way of it. */
	.state {
		position: absolute;
		inset: 0;
		display: grid;
		justify-items: center;
		align-content: start;
		pointer-events: none;
	}

	.state.failed {
		align-content: center;
		padding: 1rem;
	}

	.loading {
		margin-top: 0.75rem;
		padding: 0.2rem 0.65rem;
		border: 1px solid var(--border);
		border-radius: 999px;
		background: var(--bg-raised);
		color: var(--text-muted);
		font-size: 0.78rem;
		box-shadow: var(--shadow);
		/* A map that loads at once never shows it. */
		animation: appear 0.2s ease-out 0.4s both;
	}

	.failure {
		display: grid;
		gap: 0.35rem;
		max-width: 26rem;
		padding: 1rem 1.25rem;
		border: 1px solid var(--warn);
		border-radius: var(--radius);
		background: var(--bg-raised);
		color: var(--text);
		font-size: 0.9rem;
		text-align: center;
		overflow-wrap: anywhere;
		pointer-events: auto;
	}

	.failure span {
		color: var(--text-muted);
	}

	.notice {
		margin: 0;
		padding: 0.55rem 1rem;
		border-top: 1px solid var(--border);
		background: var(--warn-soft);
		color: var(--text);
		font-size: 0.85rem;
		overflow-wrap: anywhere;
	}

	@keyframes appear {
		from {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.loading {
			animation-duration: 0s;
		}
	}

	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem 1.5rem;
		padding: 0.85rem 1rem;
		border-top: 1px solid var(--border);
		font-size: 0.875rem;
		color: var(--text-muted);
	}

	.caption {
		margin: 0;
		padding: 0.75rem 1rem;
		border-top: 1px solid var(--border);
		background: var(--bg-subtle);
		color: var(--text-muted);
		font-size: 0.875rem;
	}
</style>

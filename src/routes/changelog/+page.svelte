<script lang="ts">
	import type { Inline } from '../../docs/changelog.js';

	let { data } = $props();

	const ISSUES = 'https://github.com/CountlinkX-Solutions/maplibrex-svelte/issues/';
</script>

<svelte:head>
	<title>Changelog — maplibrex-svelte</title>
	<meta name="description" content="What each release of maplibrex-svelte changed." />
</svelte:head>

{#snippet line(runs: Inline[])}
	{#each runs as run, index (index)}
		{#if run.kind === 'code'}<code>{run.text}</code>{:else if run.kind === 'issue'}<a
				href="{ISSUES}{run.number}"
				rel="noreferrer">#{run.number}</a
			>{:else}{run.text}{/if}
	{/each}
{/snippet}

<article>
	<h1>Changelog</h1>
	<p class="summary">
		What each release changed, newest first. The same text as <code>CHANGELOG.md</code> in the repository,
		read from it when the site is built.
	</p>

	{#each data.releases as release (release.version)}
		<section>
			<h2 id="v{release.version}">{release.version}</h2>
			{#each release.summary as paragraph, index (index)}
				<p class="lead">{@render line(paragraph)}</p>
			{/each}
			{#each release.sections as section (section.title)}
				<h3>{section.title}</h3>
				<ul>
					{#each section.items as item, index (index)}
						<li>{@render line(item)}</li>
					{/each}
				</ul>
			{/each}
		</section>
	{/each}
</article>

<style>
	article {
		max-width: var(--content-max);
	}

	h1 {
		font-size: clamp(1.75rem, 1.3rem + 1.6vw, 2.35rem);
		font-weight: 620;
	}

	.summary {
		margin: 0.75rem 0 2rem;
		font-size: 1.1rem;
		color: var(--text-muted);
		max-width: 42rem;
	}

	h2 {
		margin: 2.5rem 0 0.75rem;
		font-size: 1.15rem;
		padding-bottom: 0.4rem;
		border-bottom: 1px solid var(--border);
	}

	h3 {
		margin: 1.5rem 0 0.5rem;
		font-size: 1rem;
	}

	.lead {
		color: var(--text-muted);
	}

	ul {
		margin: 0 0 1rem;
		padding-left: 1.25rem;
	}

	li {
		margin-bottom: 0.5rem;
	}

	:not(pre) > code {
		padding: 0.05rem 0.3rem;
		border-radius: 4px;
		background: var(--bg-code);
	}
</style>

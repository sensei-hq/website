<script lang="ts">
  // The catalog: every article of both sites and where it has been posted. A staged video opens its review screen
  // (/admin/catalog/<slug>), where it is published; the article then links it (both sites read /api/catalog).
  let { data } = $props();
  const fmt = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  const FILTERS = { all: 'All', live: 'Live', missing: 'Live, not on YouTube', scheduled: 'Scheduled' } as const;
  let filter = $state<keyof typeof FILTERS>('all');
  const rows = $derived(
    data.rows.filter((r) =>
      filter === 'live' ? r.live : filter === 'scheduled' ? !r.live : filter === 'missing' ? r.live && r.youtube.state !== 'posted' : true),
  );
  const onYouTube = $derived(data.rows.filter((r) => r.live && r.youtube.state === 'posted').length);
  const liveCount = $derived(data.rows.filter((r) => r.live).length);
</script>

<svelte:head><title>Admin · Catalog · Sensei HQ</title><meta name="robots" content="noindex" /></svelte:head>

<main class="adm">
  <header class="top">
    <div>
      <p class="mono eyebrow"><a href="/admin">Admin</a> · catalog</p>
      <h1 class="display">Catalog</h1>
    </div>
    <p class="mono who">{onYouTube} of {liveCount} live articles on YouTube</p>
  </header>

  {#if !data.ready}<p class="warn">No database is bound (DB). See docs/posting.md, step 2.</p>{/if}
  {#if data.ready && !data.keys}<p class="warn">The YouTube keys are not set on the site, so nothing can be published yet.</p>{/if}

  <div class="filters" role="group" aria-label="Show">
    {#each Object.entries(FILTERS) as [k, label]}
      <button class="btn small" class:primary={filter === k} aria-pressed={filter === k} onclick={() => (filter = k as keyof typeof FILTERS)}>{label}</button>
    {/each}
  </div>

  <table class="cat">
    <thead><tr><th>Date</th><th>Article</th><th>Site</th><th>YouTube</th></tr></thead>
    <tbody>
      {#each rows as r (r.slug)}
        <tr class:scheduled={!r.live}>
          <td class="mono date">{fmt(r.date)}{#if !r.live}<em>scheduled</em>{/if}</td>
          <td><a href="/admin/preview/{r.slug}" target="_blank" rel="noopener">{r.title}</a><span class="sub">{r.video === 'short' ? 'Short' : 'Film'}</span></td>
          <td class="mono">.{r.site}</td>
          <td class="yt">
            {#if r.youtube.state === 'posted'}
              <a class="state posted" href={r.youtube.url} target="_blank" rel="noopener" title="Open the video on YouTube">✓ On YouTube ↗</a>
            {:else if r.youtube.state === 'staged'}
              <a class="state awaiting" href="/admin/catalog/{r.slug}">Review and publish</a>
            {:else}
              <span class="state" title="Render and build it, then run bunx emaki stage {r.slug}">not staged</span>
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</main>

<style>
  :global(body) { background: var(--paper); color: var(--ink); }
  .adm { color: var(--ink); background: var(--paper); max-width: 1180px; margin: 0 auto; padding: 40px 28px 80px; display: flex; flex-direction: column; gap: 24px; font-family: var(--font-sans, Inter, system-ui, sans-serif); }
  .top { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
  h1 { margin: 6px 0 0; font-size: 40px; font-weight: 300; letter-spacing: -0.02em; }
  .eyebrow { margin: 0; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ink-soft); }
  .eyebrow a { color: inherit; }
  .who { margin: 0; font-size: 12px; color: var(--ink-soft); }
  .warn { margin: 0; padding: 12px 16px; border-radius: 10px; background: color-mix(in srgb, var(--accent) 12%, var(--paper)); }
  .filters { display: flex; gap: 8px; flex-wrap: wrap; }
  .btn { display: inline-block; padding: 10px 18px; border: 1px solid var(--paper-edge); border-radius: 999px; background: var(--paper); color: var(--ink); font: inherit; font-size: 14px; cursor: pointer; text-decoration: none; }
  .btn.primary { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .btn.small { padding: 6px 12px; font-size: 12px; }
  .cat { width: 100%; border-collapse: collapse; font-size: 14px; }
  .cat th { text-align: left; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--ink-soft); font-weight: 600; padding: 8px 10px; border-bottom: 1px solid var(--paper-edge); }
  .cat td { padding: 12px 10px; border-bottom: 1px solid var(--paper-edge); vertical-align: top; }
  .cat td a { color: var(--ink); }
  tr.scheduled td { color: var(--ink-mute); }
  .date { white-space: nowrap; font-size: 12px; }
  .date em { display: block; font-style: normal; font-size: 10px; color: var(--accent); letter-spacing: 0.06em; text-transform: uppercase; }
  .sub { display: block; font-size: 12px; color: var(--ink-soft); margin-top: 2px; }
  .state { display: inline-block; font-size: 12px; padding: 4px 10px; border-radius: 999px; white-space: nowrap; border: 1px solid var(--paper-edge); color: var(--ink-mute); text-decoration: none; cursor: default; }
  .state.awaiting { border-color: var(--accent); color: var(--accent) !important; cursor: pointer; }
  .state.posted { background: #599576; border-color: #599576; color: #fff !important; cursor: pointer; }
  @media (max-width: 700px) { .cat thead { display: none; } .cat td { display: block; border: 0; padding: 4px 0; } .cat tr { display: block; padding: 12px 0; border-bottom: 1px solid var(--paper-edge); } }
</style>

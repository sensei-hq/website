<script lang="ts">
  // The film consistency review: each designed film's open issues, scene by scene, each one opening (or previewing)
  // its scene in the show; then the Shorts still waiting for their design.
  import { page } from '$app/state';
  import { showHref } from '$lib/film-review';
  let { data } = $props();

  const fmt = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const SEVS = ['all', 'high', 'medium', 'low'] as const;
  const STATUSES = ['open', 'fixed', 'all'] as const;
  const ORIENTS = ['all', 'landscape', 'portrait'] as const;

  const q0 = page.url.searchParams;
  let sev = $state<(typeof SEVS)[number]>((SEVS as readonly string[]).includes(q0.get('severity') ?? '') ? (q0.get('severity') as never) : 'all');
  let status = $state<(typeof STATUSES)[number]>((STATUSES as readonly string[]).includes(q0.get('status') ?? '') ? (q0.get('status') as never) : 'open');
  let orient = $state<(typeof ORIENTS)[number]>('all');
  let liveOnly = $state(false);
  let q = $state('');
  let previews = $state<Record<string, boolean>>({});

  const words = $derived(q.toLowerCase().split(/\s+/).filter(Boolean));
  const keep = (i: (typeof data.rows)[number]['issues'][number]) =>
    (sev === 'all' || i.severity === sev) &&
    (status === 'all' || i.status === status) &&
    (orient === 'all' || i.orientation === orient || i.orientation === 'both') &&
    words.every((w) => `${i.film} ${i.scene} ${i.category} ${i.what}`.toLowerCase().includes(w));
  const rows = $derived(
    data.rows
      .filter((r) => !liveOnly || r.live)
      .map((r) => ({ ...r, shown: r.issues.filter(keep) }))
      .filter((r) => r.shown.length > 0),
  );
  const shownCount = $derived(rows.reduce((n, r) => n + r.shown.length, 0));
</script>

<svelte:head><title>Admin · Film review · Sensei HQ</title><meta name="robots" content="noindex" /></svelte:head>

<main class="adm">
  <header class="top">
    <div>
      <p class="mono eyebrow"><a href="/admin">Admin</a> · films</p>
      <h1 class="display">Film review</h1>
    </div>
    <p class="who mono">Reviewed {fmt(data.reviewed)} · today {fmt(data.today)}</p>
  </header>

  <section class="summary" aria-label="Summary">
    <div class="stat"><strong>{data.counts.open}</strong><span>open</span></div>
    <div class="stat high"><strong>{data.counts.high}</strong><span>high</span></div>
    <div class="stat medium"><strong>{data.counts.medium}</strong><span>medium</span></div>
    <div class="stat"><strong>{data.counts.low}</strong><span>low</span></div>
    <div class="stat ok"><strong>{data.counts.fixed}</strong><span>fixed</span></div>
    <div class="stat"><strong>{data.pending.length}</strong><span>awaiting design</span></div>
  </section>
  <p class="method">{data.method}</p>

  <section class="filters" aria-label="Filters">
    <fieldset>
      <legend>Severity</legend>
      {#each SEVS as s (s)}<label><input type="radio" name="sev" value={s} bind:group={sev} />{s[0].toUpperCase() + s.slice(1)}</label>{/each}
    </fieldset>
    <fieldset>
      <legend>Status</legend>
      {#each STATUSES as s (s)}<label><input type="radio" name="status" value={s} bind:group={status} />{s[0].toUpperCase() + s.slice(1)}</label>{/each}
    </fieldset>
    <fieldset>
      <legend>Orientation</legend>
      {#each ORIENTS as s (s)}<label><input type="radio" name="orient" value={s} bind:group={orient} />{s[0].toUpperCase() + s.slice(1)}</label>{/each}
    </fieldset>
    <label class="check"><input type="checkbox" bind:checked={liveOnly} /> Live articles only</label>
    <input class="search" type="search" placeholder="Search film, scene, text" bind:value={q} aria-label="Search issues" />
    <span class="mono count">{shownCount} issues in {rows.length} films</span>
  </section>

  {#each rows as r (r.film)}
    <section class="film" data-film={r.film}>
      <header>
        <h2>{r.film}</h2>
        <span class="mono meta">
          {#if r.publishDate}<a href="/articles/{r.article}" target="_blank" rel="noopener">{r.live ? 'live' : 'scheduled'} {fmt(r.publishDate)}</a>{/if}
          · {r.counts.open} open{#if r.counts.fixed} · {r.counts.fixed} fixed{/if}
          · <a href="/show/{r.film}" target="_blank" rel="noopener">Show ↗</a>
        </span>
      </header>
      <ul>
        {#each r.shown as i (i.id)}
          <li class="issue" class:done={i.status !== 'open'}>
            <div class="line">
              <span class="sev {i.severity}">{i.severity}</span>
              <span class="mono tag">{i.slide}. {i.scene}</span>
              <span class="mono tag">{i.orientation}</span>
              <span class="mono tag">{i.category}</span>
              {#if i.status !== 'open'}<span class="mono tag ok">{i.status}</span>{/if}
              <span class="acts">
                <button class="btn small" onclick={() => (previews[i.id] = !previews[i.id])} aria-pressed={Boolean(previews[i.id])}>Preview</button>
                <a class="btn small" href={showHref(i)} target="_blank" rel="noopener">Open in show ↗</a>
              </span>
            </div>
            <p class="what">{i.what}</p>
            {#if i.where}<p class="mono loc">{i.where}</p>{/if}
            {#if i.note}<p class="note">{i.note}</p>{/if}
            {#if previews[i.id]}
              <div class="pv" class:portrait={i.orientation === 'portrait'}>
                <iframe title="{i.film} scene {i.slide}" src={showHref(i)} loading="lazy"></iframe>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {:else}
    <p class="empty">No issues match.</p>
  {/each}

  <section class="pending">
    <h2>Awaiting design ({data.pending.length})</h2>
    <p class="method">Scaffolded Shorts: every scene but the close is a placeholder card, and the close names a logo ('brand') that is not registered, so the show cannot load them.</p>
    <ul>
      {#each data.pending as p (p.film)}
        <li>
          <span class="mono">{p.film}</span>
          {#if p.date}<a class="mono state" class:live={p.live} href="/articles/{p.article}" target="_blank" rel="noopener">{p.live ? 'live' : 'scheduled'} {fmt(p.date)}</a>{/if}
        </li>
      {/each}
    </ul>
  </section>
</main>

<style>
  :global(body) { background: var(--paper); color: var(--ink); }
  .adm { color: var(--ink); background: var(--paper); max-width: 1180px; margin: 0 auto; padding: 40px 28px 80px; display: flex; flex-direction: column; gap: 24px; font-family: var(--font-sans, Inter, system-ui, sans-serif); }
  .top { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
  h1 { margin: 6px 0 0; font-size: 40px; font-weight: 300; letter-spacing: -0.02em; }
  .eyebrow { margin: 0; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ink-soft); }
  .eyebrow a { color: inherit; }
  .who { margin: 0; font-size: 12px; color: var(--ink-soft); }
  .summary { display: flex; gap: 12px; flex-wrap: wrap; }
  .stat { display: flex; flex-direction: column; padding: 12px 18px; border: 1px solid var(--paper-edge); border-radius: 12px; min-width: 92px; }
  .stat strong { font-size: 28px; font-weight: 400; }
  .stat span { font-size: 12px; color: var(--ink-soft); }
  .stat.high strong { color: var(--accent); }
  .stat.ok strong { color: #599576; }
  .method { margin: 0; font-size: 13px; color: var(--ink-soft); max-width: 80ch; }
  .filters { display: flex; gap: 12px 20px; flex-wrap: wrap; align-items: center; position: sticky; top: env(safe-area-inset-top, 0px); background: var(--paper); padding: 10px 0; border-bottom: 1px solid var(--paper-edge); z-index: 1; }
  fieldset { border: 0; margin: 0; padding: 0; display: flex; gap: 10px; align-items: center; font-size: 13px; flex-wrap: wrap; }
  legend { float: left; margin-right: 6px; font-size: 11px; letter-spacing: 0.1em; text-transform: uppercase; color: var(--ink-soft); }
  fieldset label, .check { display: inline-flex; gap: 4px; align-items: center; font-size: 13px; cursor: pointer; }
  .search { padding: 6px 12px; border: 1px solid var(--paper-edge); border-radius: 999px; background: var(--paper); color: var(--ink); font: inherit; font-size: 13px; min-width: 0; flex: 1 1 180px; max-width: 280px; }
  .count { font-size: 12px; color: var(--ink-soft); }
  .film { border-top: 1px solid var(--paper-edge); padding-top: 14px; }
  .film header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
  .film h2 { margin: 0; font-size: 20px; font-weight: 500; }
  .meta { font-size: 12px; color: var(--ink-soft); }
  .meta a { color: inherit; }
  ul { list-style: none; margin: 10px 0 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
  .issue { padding: 12px 14px; border: 1px solid var(--paper-edge); border-radius: 12px; }
  .issue.done { opacity: 0.6; }
  .line { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .sev { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.08em; padding: 3px 8px; border-radius: 999px; border: 1px solid var(--paper-edge); }
  .sev.high { background: var(--accent); border-color: var(--accent); color: #fff; }
  .sev.medium { border-color: var(--accent); color: var(--accent); }
  .tag { font-size: 11px; color: var(--ink-soft); }
  .tag.ok { color: #599576; }
  .acts { margin-left: auto; display: flex; gap: 6px; }
  .what { margin: 8px 0 0; font-size: 14px; line-height: 1.5; }
  .loc { margin: 6px 0 0; font-size: 12px; color: var(--ink-soft); overflow-wrap: anywhere; }
  .note { margin: 6px 0 0; font-size: 13px; color: #599576; }
  .pv { margin-top: 10px; aspect-ratio: 16 / 9; max-width: 100%; border-radius: 10px; overflow: hidden; border: 1px solid var(--paper-edge); }
  .pv.portrait { aspect-ratio: 9 / 16; max-width: 360px; }
  .pv iframe { width: 100%; height: 100%; border: 0; display: block; }
  .btn { display: inline-block; padding: 10px 18px; border: 1px solid var(--paper-edge); border-radius: 999px; background: var(--paper); color: var(--ink); font: inherit; font-size: 14px; cursor: pointer; text-decoration: none; }
  .btn.small { padding: 5px 12px; font-size: 12px; }
  .btn[aria-pressed='true'] { background: var(--ink); color: var(--paper); border-color: var(--ink); }
  .empty { color: var(--ink-soft); }
  .pending { border-top: 1px solid var(--paper-edge); padding-top: 14px; display: flex; flex-direction: column; gap: 8px; }
  .pending h2 { margin: 0; font-size: 20px; font-weight: 500; }
  .pending li { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; font-size: 14px; }
  .state { font-size: 12px; padding: 3px 10px; border-radius: 999px; border: 1px solid var(--paper-edge); color: var(--ink-mute); text-decoration: none; }
  .state.live { border-color: var(--accent); color: var(--accent); }
</style>

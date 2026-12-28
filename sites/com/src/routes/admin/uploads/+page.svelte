<script lang="ts">
  // Scheduled YouTube uploads: the gap between uploads, what goes next and when, the backlog awaiting approval
  // (approve it in one go), and the last uploads with their outcome.
  import { enhance } from '$app/forms';
  let { data, form } = $props();

  const when = (iso: string) =>
    new Date(iso).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const day = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
</script>

<svelte:head><title>Admin · Scheduled uploads · Sensei HQ</title><meta name="robots" content="noindex" /></svelte:head>

<main class="adm">
  <header class="top">
    <div>
      <p class="mono eyebrow"><a href="/admin">Admin</a> · uploads</p>
      <h1 class="display">Scheduled uploads</h1>
    </div>
    <p class="who mono">Times in Chicago · checked every hour</p>
  </header>

  {#if form?.error}<p class="warn">{form.error}</p>{:else if form?.ok}<p class="okmsg">{form.ok}</p>{/if}

  {#if !data.ready}
    <p class="warn">No database is bound (DB). See docs/posting.md, step 2.</p>
  {:else}
    {#if data.paused}<p class="warn">Posting is paused on the <a href="/admin">posting desk</a>: nothing uploads until it is resumed.</p>{/if}

    <section class="status">
      {#if data.next.reason === 'due'}
        <p><strong>{data.next.slug}</strong> goes at the next hourly check.</p>
      {:else if data.next.reason === 'waiting'}
        <p>Next: <strong>{data.next.slug}</strong> at {when(data.next.at)}.</p>
      {:else if data.next.reason === 'none'}
        <p>Nothing approved is waiting.</p>
      {/if}
      <form method="POST" action="?/pacing" use:enhance class="gap">
        <span>One upload every</span>
        <label>At least (hours) <input name="min" type="number" min="1" max="48" step="0.5" value={data.pacing.minHours} /></label>
        <label>At most (hours) <input name="max" type="number" min="1" max="48" step="0.5" value={data.pacing.maxHours} /></label>
        <button class="btn">Save the gap</button>
      </form>
      <p class="hint">Each video waits a gap between these bounds after the last upload, so a backlog never runs into YouTube's daily upload quota.</p>
    </section>

    <section class="awaiting">
      <header>
        <h2>Awaiting approval ({data.awaiting.length})</h2>
        {#if data.awaiting.length}
          <form method="POST" action="?/approveAll" use:enhance>
            <button class="btn primary">Approve all {data.awaiting.length} for YouTube</button>
          </form>
        {/if}
      </header>
      <p class="hint">Staged videos of live articles. Approving one approves exactly what is staged; review any first at <a href="/admin/catalog">the catalog</a>.</p>
      <ul>
        {#each data.awaiting as a (a.slug)}
          <li><span class="mono date">{day(a.date)}</span> <a href="/admin/catalog/{a.slug}">{a.title}</a> <span class="mono tag">{a.short ? 'Short' : 'film'}</span></li>
        {:else}
          <li class="empty">None.</li>
        {/each}
      </ul>
    </section>

    <section class="plan">
      <h2>The schedule ({data.plan.length})</h2>
      <ul>
        {#each data.plan as p, i (p.slug)}
          <li>
            <span class="mono when">{when(p.at)}</span>
            <a href="/admin/catalog/{p.slug}">{p.title}</a>
            <span class="mono tag">{day(p.date)}{i ? ` · +${p.gap} h` : ''}</span>
          </li>
        {:else}
          <li class="empty">{data.paused ? 'Paused.' : 'Nothing approved is waiting.'}</li>
        {/each}
      </ul>
    </section>

    {#if data.setAside.length}
      <section class="aside">
        <h2>Set aside after {data.maxAttempts} failed attempts</h2>
        <p class="hint">Restage these (or fix what the failure says); a restaged video goes back on the schedule once approved.</p>
        <ul>{#each data.setAside as s (s)}<li><a href="/admin/catalog/{s}">{s}</a></li>{/each}</ul>
      </section>
    {/if}

    <section class="recent">
      <h2>Last uploads</h2>
      <ul>
        {#each data.recent as r (r.at + r.slug)}
          <li>
            <span class="mono when">{when(r.at)}</span>
            <span class="state {r.status}">{r.status}</span>
            {#if r.url}<a href={r.url} target="_blank" rel="noopener">{r.slug} ↗</a>{:else}{r.slug}{/if}
            {#if r.detail}<span class="detail">{r.detail}</span>{/if}
          </li>
        {:else}
          <li class="empty">None yet.</li>
        {/each}
      </ul>
    </section>
  {/if}
</main>

<style>
  :global(body) { background: var(--paper); color: var(--ink); }
  .adm { color: var(--ink); background: var(--paper); max-width: 1000px; margin: 0 auto; padding: 40px 28px 80px; display: flex; flex-direction: column; gap: 24px; font-family: var(--font-sans, Inter, system-ui, sans-serif); }
  .top { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
  h1 { margin: 6px 0 0; font-size: 40px; font-weight: 300; letter-spacing: -0.02em; }
  h2 { margin: 0; font-size: 20px; font-weight: 500; }
  .eyebrow { margin: 0; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ink-soft); }
  .eyebrow a, .warn a { color: inherit; }
  .who { margin: 0; font-size: 12px; color: var(--ink-soft); }
  .warn { margin: 0; padding: 12px 16px; border-radius: 10px; background: color-mix(in srgb, var(--accent) 12%, var(--paper)); }
  .okmsg { margin: 0; padding: 12px 16px; border-radius: 10px; background: color-mix(in srgb, #599576 14%, var(--paper)); }
  section { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--paper-edge); padding-top: 14px; }
  section > header { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
  .status p { margin: 0; }
  .gap { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; font-size: 14px; }
  .gap label { display: inline-flex; gap: 6px; align-items: center; font-size: 13px; color: var(--ink-soft); }
  .gap input { width: 5em; padding: 6px 8px; border: 1px solid var(--paper-edge); border-radius: 8px; background: var(--paper); color: var(--ink); font: inherit; }
  .hint { margin: 0; font-size: 13px; color: var(--ink-soft); }
  .hint a { color: inherit; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  li { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; font-size: 14px; }
  li a { color: var(--ink); }
  .when, .date { font-size: 12px; color: var(--ink-soft); min-width: 13em; }
  .date { min-width: 4em; }
  .tag { font-size: 11px; color: var(--ink-soft); }
  .detail { font-size: 12px; color: var(--ink-soft); overflow-wrap: anywhere; }
  .empty { color: var(--ink-soft); }
  .state { font-size: 11px; padding: 2px 8px; border-radius: 999px; border: 1px solid var(--paper-edge); }
  .state.posted { background: #599576; border-color: #599576; color: #fff; }
  .state.failed { border-color: var(--accent); color: var(--accent); }
  .btn { display: inline-block; padding: 8px 16px; border: 1px solid var(--paper-edge); border-radius: 999px; background: var(--paper); color: var(--ink); font: inherit; font-size: 14px; cursor: pointer; text-decoration: none; }
  .btn.primary { background: var(--ink); color: var(--paper); border-color: var(--ink); }
</style>

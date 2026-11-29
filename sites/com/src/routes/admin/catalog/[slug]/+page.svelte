<script lang="ts">
  // One staged video, laid out as YouTube shows it (a watch page for a film, the upright player for a Short), so it
  // is reviewed exactly as it will appear. Publish sends it out public; the article then links it.
  import { enhance } from '$app/forms';
  import { srtToVtt, descriptionParts } from '$lib/review';
  let { data, form } = $props();
  const r = $derived(data.review);
  const url = $derived(form?.url || data.posted);
  let busy = $state(false);
  let more = $state(false);
  let vtt = $state('');
  const fmt = (d: string) => new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  // YouTube plays the .srt it is given; a browser <track> plays WebVTT, so convert it here.
  $effect(() => {
    const src = r?.captions;
    if (!src) return;
    let gone = false, made = '';
    fetch(src).then((res) => (res.ok ? res.text() : '')).then((text) => {
      if (gone || !text) return;
      made = URL.createObjectURL(new Blob([srtToVtt(text)], { type: 'text/vtt' }));
      vtt = made;
    }).catch(() => {});
    return () => { gone = true; if (made) URL.revokeObjectURL(made); vtt = ''; };
  });
</script>

<svelte:head><title>Review · {data.article.title} · Sensei HQ</title><meta name="robots" content="noindex" /></svelte:head>

{#snippet publish()}
  {#if url}
    <a class="pub done" href={url} target="_blank" rel="noopener">✓ On YouTube ↗</a>
  {:else}
    <form method="POST" action="?/publish" use:enhance={() => { busy = true; return async ({ update }) => { await update(); busy = false; }; }}>
      <button class="pub" disabled={!data.keys || busy}>{busy ? 'Publishing…' : 'Publish to YouTube'}</button>
    </form>
  {/if}
{/snippet}

{#snippet channel()}
  <div class="chan">
    <span class="avatar" aria-hidden="true">S</span>
    <span class="name">Sensei HQ</span>
    {@render publish()}
  </div>
{/snippet}

<main class="yt">
  <nav class="bar">
    <a href="/admin/catalog">← Catalog</a>
    <span class="meta">Preview as on YouTube · {r?.short ? 'Short' : 'Film'} · .{data.article.site} · article {data.article.live ? 'live' : 'goes live'} {fmt(data.article.date)}</span>
    <a href="/admin/preview/{data.slug}" target="_blank" rel="noopener">Article ↗</a>
  </nav>

  {#if !data.keys && !url}<p class="note warn">The YouTube keys are not set on the site, so this cannot be published yet.</p>{/if}
  {#if form?.error}<p class="note warn">{form.error}</p>{/if}
  {#if form?.ok}<p class="note ok">{form.ok}: <a href={form.url} target="_blank" rel="noopener">{form.url}</a>. The article links it within five minutes.</p>{/if}

  {#if !r}
    <p class="note">Already on YouTube: <a href={data.posted} target="_blank" rel="noopener">{data.posted}</a></p>
  {:else if r.short}
    <section class="short">
      <div class="frame">
        <!-- svelte-ignore a11y_media_has_caption (a Short goes out without a caption file) -->
        <video src={r.video} controls playsinline preload="metadata"></video>
        <div class="over">
          {@render channel()}
          <h1>{r.title}</h1>
        </div>
      </div>
      <aside class="side">
        <h2>Description</h2>
        <p class="desc">{#each descriptionParts(r.description) as p}{#if p.href}<a href={p.href} target="_blank" rel="noopener">{p.text}</a>{:else if p.tag}<span class="tag">{p.text}</span>{:else}{p.text}{/if}{/each}</p>
        {#if r.tags.length}<p class="tags">Tags: {r.tags.join(', ')}</p>{/if}
        <p class="hint">Goes out public, exactly as shown. Staged {fmt(data.stagedAt)}.</p>
      </aside>
    </section>
  {:else}
    <section class="watch">
      <div class="player">
        <!-- svelte-ignore a11y_media_has_caption (the captions track is added once its .srt is fetched and converted) -->
        <video src={r.video} poster={r.thumb || undefined} controls playsinline preload="metadata">
          {#if vtt}<track kind="captions" src={vtt} srclang="en" label="English" default />{/if}
        </video>
      </div>
      <div class="below">
        <div class="main">
          <h1>{r.title}</h1>
          {@render channel()}
          <div class="box" class:open={more}>
            <p class="stats">Staged {fmt(data.stagedAt)} {#each r.description.match(/#\w+/g)?.slice(0, 3) ?? [] as t}<span class="tag">{t}</span> {/each}</p>
            <p class="desc">{#each descriptionParts(r.description) as p}{#if p.href}<a href={p.href} target="_blank" rel="noopener">{p.text}</a>{:else if p.tag}<span class="tag">{p.text}</span>{:else}{p.text}{/if}{/each}</p>
            {#if r.tags.length}<p class="tags">Tags: {r.tags.join(', ')}</p>{/if}
            <button class="toggle" onclick={() => (more = !more)}>{more ? 'Show less' : '…more'}</button>
          </div>
          <p class="hint">Goes out public, exactly as shown{r.captions ? ', with its captions' : ''}.</p>
        </div>
        {#if r.thumb}
          <aside class="thumbcard">
            <h2>In search and suggestions</h2>
            <img src={r.thumb} alt="Thumbnail" />
            <p class="ttl">{r.title}</p>
            <p class="by">Sensei HQ</p>
          </aside>
        {/if}
      </div>
    </section>
  {/if}
</main>

<style>
  /* YouTube's dark theme, which is how most viewers will see these dark renders. */
  :global(body) { background: #0f0f0f; }
  .yt { --bg: #0f0f0f; --fg: #f1f1f1; --soft: #aaa; --box: #272727; --link: #3ea6ff; min-height: 100vh; background: var(--bg); color: var(--fg);
    font-family: Roboto, Arial, system-ui, sans-serif; padding: 0 24px 48px; box-sizing: border-box; }
  .bar { display: flex; gap: 16px; align-items: center; justify-content: space-between; flex-wrap: wrap; padding: 14px 0; font-size: 13px; color: var(--soft); }
  .bar a { color: var(--fg); text-decoration: none; }
  .bar a:hover { text-decoration: underline; }
  .note { max-width: 1280px; margin: 0 auto 14px; padding: 10px 14px; border-radius: 10px; background: var(--box); font-size: 14px; }
  .note a { color: var(--link); }
  .warn { background: #4a2a12; }
  .ok { background: #173d2a; }
  h1 { font-size: 20px; font-weight: 700; line-height: 28px; margin: 12px 0 0; }
  h2 { font-size: 13px; font-weight: 500; color: var(--soft); margin: 0 0 10px; }
  .watch { max-width: 1280px; margin: 0 auto; }
  .player { background: #000; border-radius: 12px; overflow: hidden; aspect-ratio: 16 / 9; margin: 0 auto;
    /* leave the title and the channel row (with Publish) in view below it */
    width: min(100%, calc((100vh - 250px) * 16 / 9)); min-width: min(100%, 640px); }
  .player video { width: 100%; height: 100%; display: block; }
  .below { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 24px; }
  .chan { display: flex; align-items: center; gap: 12px; margin: 12px 0; }
  .avatar { width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center; background: #c0392b; font-weight: 700; color: #fff; }
  .name { font-weight: 500; font-size: 16px; }
  .pub { margin-left: 8px; padding: 0 16px; height: 36px; border-radius: 18px; border: 0; background: var(--fg); color: #0f0f0f; font: 500 14px/36px Roboto, Arial, sans-serif; cursor: pointer; text-decoration: none; display: inline-block; }
  .pub:disabled { opacity: 0.5; cursor: default; }
  .pub.done { background: #2e7d4f; color: #fff; }
  .box { background: var(--box); border-radius: 12px; padding: 12px; font-size: 14px; line-height: 20px; max-height: 128px; overflow: hidden; position: relative; }
  .box.open { max-height: none; }
  .box .toggle { position: absolute; right: 12px; bottom: 8px; background: var(--box); border: 0; color: var(--fg); font: 500 14px Roboto, Arial, sans-serif; cursor: pointer; padding: 0 0 0 12px; }
  .box.open .toggle { position: static; padding: 8px 0 0; }
  .stats { margin: 0 0 4px; font-weight: 500; }
  .desc { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .desc a, .tag { color: var(--link); text-decoration: none; }
  .tags { margin: 12px 0 0; color: var(--soft); font-size: 13px; }
  .hint { margin: 10px 0 0; font-size: 12px; color: var(--soft); }
  .thumbcard { padding-top: 12px; }
  .thumbcard img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 8px; display: block; }
  .ttl { margin: 8px 0 2px; font-size: 14px; font-weight: 500; line-height: 20px; }
  .by { margin: 0; font-size: 12px; color: var(--soft); }
  .short { display: flex; justify-content: center; gap: 32px; align-items: flex-start; flex-wrap: wrap; }
  .frame { position: relative; height: calc(100vh - 110px); min-height: 480px; aspect-ratio: 9 / 16; max-width: 100%; border-radius: 12px; overflow: hidden; background: #000; }
  .frame video { width: 100%; height: 100%; object-fit: cover; display: block; }
  .over { position: absolute; left: 0; right: 0; bottom: 56px; padding: 12px 16px; background: linear-gradient(transparent, rgba(0, 0, 0, 0.55)); pointer-events: none; }
  .over .chan, .over .pub { pointer-events: auto; }
  .over .chan { margin: 0; }
  .over .avatar { width: 32px; height: 32px; }
  .over h1 { font-size: 15px; line-height: 20px; font-weight: 400; margin: 8px 0 0; }
  .side { width: 360px; max-width: 100%; padding-top: 12px; font-size: 14px; line-height: 20px; }
  @media (max-width: 1000px) { .below { grid-template-columns: 1fr; } }
</style>

<script lang="ts">
  import { Button } from '@rokkit/ui';
  import { base } from '$app/paths';
  import { hairline } from '$lib/actions/hairline.js';
  import FilmEmbed from '@site/articles/FilmEmbed.svelte';

  // Live readouts, fed by each figure's onRead caption.
  let cap1 = $state('');
  let cap2 = $state('');
  let cap3 = $state('');
</script>

<svelte:head>
  <title>Relay — one run, however many assistants · Sensei</title>
  <meta
    name="description"
    content="Relay is the run engine inside sensei. It carries one piece of work across assistants, keeps every step observable, and stops exactly where a human must decide." />
</svelte:head>

<div class="relay-site">
  <!-- ═══ Nav ═══ -->
  <nav class="relay-nav">
    <div class="relay-shell nav-inner py-4">
      <a href="{base}/sensei" class="flex items-center gap-3 no-underline">
        <span class="i-brand:sensei text-sensei block flex-shrink-0" style="width:22px;height:22px" aria-hidden="true"></span>
        <span class="flex items-baseline gap-2">
          <span class="display text-ink text-base">Sensei</span>
          <span class="mono text-ink-soft text-xs" style="letter-spacing:0.08em">RELAY</span>
        </span>
      </a>
      <div class="flex items-center gap-4">
        <a href="{base}/sensei" class="text-ink-mute text-sm no-underline nav-link">← Sensei</a>
      </div>
    </div>
  </nav>

  <!-- ═══ Hero ═══ -->
  <header class="relay-shell hero pt-16 pb-8">
    <div class="flex items-baseline gap-3 mb-6">
      <span class="kanji text-sensei" style="font-size:44px;line-height:1">継</span>
      <span class="mono text-ink-soft text-xs" style="letter-spacing:0.12em;text-transform:uppercase">Relay · to hand over — In preview</span>
    </div>
    <h1 class="display text-ink m-0" style="font-size:56px;font-weight:300;line-height:1.08;letter-spacing:-0.025em;max-width:720px">
      One run, however many assistants.
    </h1>
    <p class="text-ink-mute m-0 mt-6 text-lg" style="line-height:1.6;max-width:600px">
      Relay is the run engine inside sensei. It carries one piece of work across
      assistants, keeps every step observable, and stops exactly where a human
      must decide.
    </p>
  </header>

  <!-- ═══ Stage 01 — Many hands ═══ -->
  <section class="relay-shell stage py-16">
    <div class="stage-grid">
      <div class="stage-copy">
        <div class="mono text-ink-faint text-xs mb-4" style="letter-spacing:0.12em">01</div>
        <h2 class="display text-ink m-0 text-3xl" style="font-weight:400;letter-spacing:-0.02em">Many hands</h2>
        <p class="mono text-ink-soft text-xs mt-2 mb-5" style="letter-spacing:0.1em;text-transform:uppercase">Start anywhere</p>
        <p class="text-ink-mute m-0 text-base" style="line-height:1.7;max-width:440px">
          There is no shortage of help. Claude, Codex, Copilot, Gemini, Zed,
          aider — a tray of sharp tools, each with its own habits and strengths.
          Reach for whichever fits the job in front of you.
        </p>
      </div>
      <div class="figure-card">
        <div
          class="hairline-figure"
          use:hairline={{ figure: 'riffle', play: true, intensity: 0.65, motion: false, label: 'A tray of assistant cards', onRead: (t) => (cap1 = t) }}>
        </div>
        <div class="figure-meta"><span>the tray — hover the cards</span><span class="readout">{cap1}</span></div>
      </div>
    </div>
  </section>

  <!-- ═══ Stage 02 — Slow or tangled ═══ -->
  <section class="relay-shell stage py-16">
    <div class="stage-grid flip">
      <div class="stage-copy">
        <div class="mono text-ink-faint text-xs mb-4" style="letter-spacing:0.12em">02</div>
        <h2 class="display text-ink m-0 text-3xl" style="font-weight:400;letter-spacing:-0.02em">Slow or tangled</h2>
        <p class="mono text-ink-soft text-xs mt-2 mb-5" style="letter-spacing:0.1em;text-transform:uppercase">Stuck either way</p>
        <p class="text-ink-mute m-0 text-base" style="line-height:1.7;max-width:440px">
          Ride one assistant and everything queues through a single gate —
          capable, but slow. Spread the work across many and the thread
          tangles: context moves by paste and screenshot, progress lives in
          scrollback, and a stalled run waits with nobody watching.
        </p>
      </div>
      <div class="figure-card">
        <div
          class="hairline-figure"
          use:hairline={{ figure: 'slow', play: true, intensity: 0.65, motion: false, label: 'Crates queuing through a single gate', onRead: (t) => (cap2 = t) }}>
        </div>
        <div class="figure-meta"><span>one lane — slow the clock</span><span class="readout">{cap2}</span></div>
      </div>
    </div>
  </section>

  <!-- ═══ Stage 03 — One relay ═══ -->
  <section class="relay-shell stage py-16">
    <div class="stage-grid">
      <div class="stage-copy">
        <div class="mono text-ink-faint text-xs mb-4" style="letter-spacing:0.12em">03</div>
        <h2 class="display text-ink m-0 text-3xl" style="font-weight:400;letter-spacing:-0.02em">One relay</h2>
        <p class="mono text-ink-soft text-xs mt-2 mb-5" style="letter-spacing:0.1em;text-transform:uppercase">Sensei holds the thread</p>
        <p class="text-ink-mute m-0 text-base" style="line-height:1.7;max-width:440px">
          Relay turns a plan into a run: observable, interruptible,
          assistant-agnostic. A driver carries each step on whichever backend
          fits; gates pause for your approval; nudges let you steer from
          anywhere. One inbox — whoever is doing the work.
        </p>
        <p class="text-ink-faint m-0 mt-4 text-sm" style="line-height:1.6;max-width:440px">
          In preview: the engine and the Claude driver run today; ACP and
          fallback drivers land behind the same seam.
        </p>
      </div>
      <div class="figure-card">
        <div
          class="hairline-figure"
          use:hairline={{ figure: 'relay', play: true, intensity: 0.65, label: 'A relay hub routing work to assistants', onRead: (t) => (cap3 = t) }}>
        </div>
        <div class="figure-meta"><span>the relay — trace a path</span><span class="readout">{cap3}</span></div>
      </div>
    </div>
  </section>

  <!-- ═══ Watch the story — emaki orientation before first use ═══ -->
  <section class="relay-shell stage py-16">
    <div class="stage-grid">
      <div class="stage-copy">
        <div class="mono text-ink-faint text-xs mb-4" style="letter-spacing:0.12em">04</div>
        <h2 class="display text-ink m-0 text-3xl" style="font-weight:400;letter-spacing:-0.02em">Watch the story</h2>
        <p class="mono text-ink-soft text-xs mt-2 mb-5" style="letter-spacing:0.1em;text-transform:uppercase">Oriented in a minute</p>
        <p class="text-ink-mute m-0 text-base" style="line-height:1.7;max-width:440px">
          Before you sign in, watch how a relay runs: your machines register,
          issues become a plan, agents pull from one queue, reviews and
          handoffs happen on their own — and you verify once before anything
          reaches your base branch.
        </p>
        <p class="m-0 mt-4 text-sm">
          <a href="{base}/show/sensei-relay" class="text-ink-mute nav-link">Open the full film →</a>
        </p>
      </div>
      <div class="figure-card">
        <FilmEmbed
          youtube=""
          title="Sensei Relay"
          kanji="継"
          length="0:56"
          cover="{base}/covers/sensei-relay.jpg"
          film="sensei-relay" />
      </div>
    </div>
  </section>

  <!-- ═══ Closer ═══ -->
  <section class="relay-shell closer py-24">
    <h2 class="display text-ink m-0 text-3xl" style="font-weight:300;line-height:1.2;letter-spacing:-0.022em;max-width:640px">
      Your assistants do the work. You stay in the loop.
    </h2>
    <div class="flex items-center flex-wrap gap-3 mt-8">
      <Button href="{base}/sensei" variant="primary" size="lg">Meet sensei</Button>
      <a href="{base}/sensei/docs" class="text-ink-mute text-sm no-underline nav-link">Read the docs →</a>
    </div>
  </section>

  <!-- ═══ Footer ═══ -->
  <footer class="border-t border-paper-edge">
    <div class="relay-shell mx-auto py-8 flex items-center justify-between flex-wrap gap-3">
      <span class="mono text-ink-faint text-xs">継 Relay · part of sensei · in preview</span>
      <a href="{base}/sensei" class="mono text-ink-faint text-xs no-underline nav-link">← Back to sensei</a>
    </div>
  </footer>
</div>

<style>
  .relay-site {
    background: var(--paper);
    color: var(--ink);
    min-height: 100vh;
  }
  .relay-shell {
    max-width: 1120px;
    margin: 0 auto;
    padding-left: 28px;
    padding-right: 28px;
  }
  .relay-nav {
    border-bottom: 1px solid var(--paper-edge);
  }
  .nav-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .nav-link {
    transition: color 0.15s;
  }
  .nav-link:hover {
    color: var(--ink);
  }
  .stage-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 40px;
    align-items: center;
  }
  @media (min-width: 900px) {
    .stage-grid {
      grid-template-columns: 1fr 1.1fr;
      gap: 64px;
    }
    .stage-grid.flip > .stage-copy {
      order: 2;
    }
    .stage-grid.flip > .figure-card {
      order: 1;
    }
  }
  .figure-card {
    border: 1px solid var(--paper-edge);
    border-radius: 10px;
    background: var(--paper-soft);
    overflow: hidden;
  }
  .hairline-figure {
    --hairline-plate: var(--paper-soft);
    --hairline-hi: var(--ink);
    --hairline-edge: var(--ink-mute);
    --hairline-mid: var(--ink-soft);
    --hairline-lo: var(--ink-faint);
    background: var(--paper-soft);
  }
  .figure-meta {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 18px 14px;
    border-top: 1px solid var(--paper-edge);
    font-family: var(--font-mono);
    font-size: 11px;
    letter-spacing: 0.08em;
    color: var(--ink-soft);
  }
  .figure-meta .readout {
    color: var(--ink-faint);
    white-space: nowrap;
  }
</style>

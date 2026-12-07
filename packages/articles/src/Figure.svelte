<script lang="ts">
  // One article figure in its card: a scene from the section's motion film (packages/content/src/motion/films); plus a caption.
  import { MotionScene } from '@senseihq/emaki-svelte';

  let {
    caption, label, motion,
    cc = false, voice = true, onccchange,
  }: {
    caption: string; label: string; motion?: { film: string; scene: string };
    cc?: boolean; voice?: boolean;
    onccchange?: (on: boolean) => void;
  } = $props();
</script>

<figure class="fig-card">
  {#if motion}
    <MotionScene film={motion.film} scene={motion.scene} {label} {cc} {voice} {onccchange} />
  {/if}
  <figcaption>{caption}</figcaption>
</figure>

<style>
  .fig-card {
    margin: 0;
    border: 1px solid var(--paper-edge);
    border-radius: 10px;
    background: var(--paper-soft);
    overflow: hidden;
  }
  figcaption {
    padding: 11px 18px 13px;
    border-top: 1px solid var(--paper-edge);
    font-family: var(--font-mono);
    font-size: 11px;
    letter-spacing: 0.08em;
    color: var(--ink-soft);
  }
</style>

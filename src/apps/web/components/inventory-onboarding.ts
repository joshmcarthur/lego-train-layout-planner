import type { Layout } from '@track-layout/connection-engine';
import {
  countSets,
  createEmptyInventory,
  createInventory,
  randomCollection,
  type TrackSet,
} from '@track-layout/inventory';
import { defaultGeneratorOptions } from '@track-layout/layout-generator';
import {
  createSerializedAppState,
  forkLayout,
  loadAutosave,
  loadInventory,
  saveAutosave,
} from '@track-layout/persistence';
import { CATALOGUE_V1, CATALOGUE_VERSION } from '@track-layout/piece-catalogue';
import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';

import { initAppStoreFromInventory, setInventory } from '../state/app-store.ts';
import { startLayoutSearch } from '../state/layout-search.ts';
import type { InventoryChange, InventoryForm } from './inventory-form.ts';
import './inventory-form.ts';
import './layout-thumbnail.ts';

/** Wait for typing to pause before looking for a new example. */
const PREVIEW_DELAY_MS = 200;
/** A quick look, not the full search on the Generate page. */
const PREVIEW_ATTEMPTS = 3000;

function collectionName(sets: TrackSet[]): string {
  const counts = new Map<string, number>();
  for (const { name } of sets) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts].map(([name, count]) => (count > 1 ? `${count} × ${name}` : name)).join(' + ');
}

@customElement('inventory-onboarding')
export class InventoryOnboarding extends LitElement {
  @state()
  private counts: Record<string, number> = createEmptyInventory(CATALOGUE_V1).counts;

  /** Sets behind the random collection, or null once the person enters their own. */
  @state()
  private sample: TrackSet[] | null = null;

  @state()
  private layout: Layout | null = null;

  @state()
  private searching = false;

  @state()
  private saveWarning = '';

  private returning = false;
  private keepLayout = false;
  private previewTimer: ReturnType<typeof setTimeout> | null = null;
  private cancelSearch: (() => void) | null = null;

  static override styles = css`
    :host {
      display: block;
    }

    h1 {
      margin: 0 0 0.25rem;
    }

    h2 {
      margin: 0 0 0.5rem;
      font-size: 1.125rem;
    }

    .intro {
      margin: 0 0 1.5rem;
      color: #444;
    }

    .columns {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      gap: 2rem;
      align-items: start;
    }

    .preview {
      position: sticky;
      top: 1rem;
      padding: 1rem;
      border: 1px solid #ddd;
      border-radius: 0.5rem;
      background: #fff;
    }

    .picture {
      --thumbnail-height: 20rem;
      display: grid;
      min-height: 20rem;
      align-items: center;
      transition: opacity 0.15s;
    }

    .picture.searching {
      opacity: 0.4;
    }

    .placeholder {
      margin: 0;
      text-align: center;
      color: #555;
    }

    .caption {
      min-height: 3rem;
      margin: 0.75rem 0;
      font-size: 0.9rem;
      color: #444;
    }

    .preview-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }

    button {
      font: inherit;
      padding: 0.4rem 0.75rem;
      border: 1px solid #ccc;
      border-radius: 0.375rem;
      background: #fff;
      color: inherit;
      cursor: pointer;
    }

    button:hover:not(:disabled) {
      background: #f5f9ff;
      border-color: #90caf9;
    }

    button:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .banner {
      margin: 0 0 1rem;
      padding: 0.75rem 1rem;
      border-radius: 0.5rem;
      background: #fff3e0;
      border: 1px solid #ffb74d;
      color: #5d4037;
    }

    @media (max-width: 48rem) {
      .columns {
        grid-template-columns: minmax(0, 1fr);
      }

      .preview {
        position: static;
        order: -1;
      }

      .picture {
        --thumbnail-height: 14rem;
        min-height: 14rem;
      }
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    initAppStoreFromInventory(() => null);

    // Someone who opened a shared layout has a session but no saved inventory.
    const existing = loadInventory() ?? loadAutosave()?.inventory;
    if (existing) {
      this.returning = true;
      this.counts = existing.counts;
      this.updatePreview();
    } else {
      this.shuffle();
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.stopPreview();
  }

  private shuffle(): void {
    const previous = this.sample ? collectionName(this.sample) : '';
    let sample = randomCollection();
    while (collectionName(sample) === previous) {
      sample = randomCollection();
    }
    this.sample = sample;
    this.counts = createInventory(countSets(sample), CATALOGUE_V1).counts;
    this.updatePreview();
  }

  private stopPreview(): void {
    if (this.previewTimer) {
      clearTimeout(this.previewTimer);
      this.previewTimer = null;
    }
    this.cancelSearch?.();
    this.cancelSearch = null;
    this.searching = false;
  }

  private updatePreview(): void {
    this.stopPreview();
    this.searching = true;
    this.cancelSearch = startLayoutSearch(
      createInventory(this.counts, CATALOGUE_V1),
      defaultGeneratorOptions({
        maxResults: 1,
        maxNodesExplored: PREVIEW_ATTEMPTS,
        seed: Math.floor(Math.random() * 2 ** 31),
      }),
      {
        onDone: (result) => {
          this.searching = false;
          this.layout = result.candidates[0] ?? null;
        },
        onError: () => {
          this.searching = false;
          this.layout = null;
        },
      },
    );
  }

  private handleChange(event: CustomEvent<InventoryChange>): void {
    this.counts = event.detail.counts;
    if (event.detail.source !== 'count') {
      this.sample = null;
    }
    this.stopPreview();
    // The old picture no longer matches the counts, so it must not be usable.
    this.searching = true;
    this.previewTimer = setTimeout(() => this.updatePreview(), PREVIEW_DELAY_MS);
  }

  private startWithLayout(): void {
    this.keepLayout = true;
    this.renderRoot.querySelector<InventoryForm>('inventory-form')?.submit();
    this.keepLayout = false;
  }

  private handleSubmit(event: CustomEvent<{ counts: Record<string, number> }>): void {
    const inventory = createInventory(event.detail.counts, CATALOGUE_V1);
    const result = setInventory(inventory);
    if (!result.ok) {
      this.saveWarning = 'Could not save; session only.';
    }

    if (this.keepLayout && this.layout) {
      saveAutosave(
        createSerializedAppState(forkLayout(this.layout), {
          catalogueVersion: CATALOGUE_VERSION,
          inventory,
        }),
      );
    }

    window.location.href = `${import.meta.env.BASE_URL}editor/`;
  }

  private caption(): string {
    if (this.searching) {
      return 'Laying some track…';
    }
    if (!this.layout) {
      return 'Add a set or some pieces to see what they could make.';
    }
    const used = this.layout.placements.length;
    const total = Object.values(this.counts).reduce((sum, count) => sum + count, 0);
    return `One idea, using ${used} of ${total} pieces.`;
  }

  override render() {
    return html`
      <h1>${this.returning ? 'Your inventory' : 'What track do you have?'}</h1>
      <p class="intro">
        ${this.returning
          ? 'Update your track and see what it could make.'
          : html`Here's a random collection to play with. Shuffle it, or add your own sets to
            replace it.`}
      </p>
      ${this.saveWarning
        ? html`<p class="banner" role="status">${this.saveWarning}</p>`
        : nothing}
      <div class="columns">
        <inventory-form
          .counts=${this.counts}
          .replaceOnAdd=${this.sample !== null}
          submitLabel=${this.returning ? 'Save and open editor' : 'Start with an empty editor'}
          @inventory-change=${this.handleChange}
          @inventory-submit=${this.handleSubmit}
        ></inventory-form>

        <section class="preview" aria-labelledby="preview-heading">
          <h2 id="preview-heading">
            ${this.sample ? collectionName(this.sample) : 'What you could build'}
          </h2>
          <div class="picture ${this.searching ? 'searching' : ''}">
            ${this.layout
              ? html`<layout-thumbnail .layout=${this.layout}></layout-thumbnail>`
              : html`<p class="placeholder">No layout yet</p>`}
          </div>
          <p class="caption" role="status">${this.caption()}</p>
          <div class="preview-actions">
            ${this.returning
              ? nothing
              : html`
                  <button
                    type="button"
                    ?disabled=${this.searching || !this.layout}
                    @click=${this.startWithLayout}
                  >
                    Start with this layout
                  </button>
                `}
            <button
              type="button"
              ?disabled=${this.searching || !this.layout}
              @click=${this.updatePreview}
            >
              Another idea
            </button>
            ${this.returning
              ? nothing
              : html`<button type="button" @click=${this.shuffle}>Shuffle collection</button>`}
          </div>
        </section>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'inventory-onboarding': InventoryOnboarding;
  }
}

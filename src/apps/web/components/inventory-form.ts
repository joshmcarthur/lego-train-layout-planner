import { CATALOGUE_V1, type PieceDefinition } from '@track-layout/piece-catalogue';
import {
  addCounts,
  createEmptyInventory,
  INVENTORY_PRESETS,
  MAX_PIECE_COUNT,
  randomInventory,
  TRACK_SETS,
  validateCount,
  type InventoryPresetId,
  type TrackSet,
} from '@track-layout/inventory';
import { LitElement, css, html, nothing } from 'lit';
import { customElement, property, state } from 'lit/decorators.js';

const CURVES_PER_LOOP = 16;

function describeSet(set: TrackSet): string {
  const parts = CATALOGUE_V1.all().flatMap((piece) => {
    const count = set.counts[piece.inventoryKey] ?? 0;
    if (count === 0) {
      return [];
    }
    switch (piece.category) {
      case 'straight':
        return [`${count} straight`];
      case 'curve':
        return [`${count} curved`];
      case 'switch-left':
        return [`${count} left switch`];
      case 'switch-right':
        return [`${count} right switch`];
      case 'crossing':
        return [`${count} crossing`];
    }
  });
  return parts.join(', ');
}

@customElement('inventory-form')
export class InventoryForm extends LitElement {
  @property({ type: Object })
  counts: Record<string, number> = {};

  @property({ type: String })
  submitLabel = 'Continue to editor';

  @state()
  private fieldErrors: Record<string, string> = {};

  @state()
  private formError = '';

  @state()
  private selectedPreset: InventoryPresetId = 'medium';

  static override styles = css`
    :host {
      display: block;
    }

    h2 {
      margin: 0 0 0.5rem;
      font-size: 1rem;
    }

    section {
      margin-bottom: 1.5rem;
    }

    .sets {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
      gap: 0.5rem;
    }

    .set {
      text-align: left;
    }

    .set small {
      display: block;
      color: #555;
    }

    .random-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
      margin-bottom: 1.5rem;
    }

    select,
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

    button.primary {
      background: #1565c0;
      border-color: #1565c0;
      color: #fff;
    }

    button.primary:hover {
      background: #0d47a1;
    }

    .row-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 1rem;
    }

    .link {
      border: none;
      background: none;
      color: #1565c0;
      padding: 0;
      text-decoration: underline;
    }

    .field {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      padding: 0.35rem 0;
      border-bottom: 1px solid #eee;
    }

    .field label {
      flex: 1;
      font-size: 0.95rem;
    }

    .stepper {
      display: flex;
    }

    .stepper button {
      width: 2.25rem;
      padding: 0.35rem 0;
    }

    .stepper button:first-child {
      border-radius: 0.375rem 0 0 0.375rem;
    }

    .stepper button:last-child {
      border-radius: 0 0.375rem 0.375rem 0;
    }

    input {
      width: 3.5rem;
      margin: 0 -1px;
      padding: 0.35rem 0.25rem;
      border: 1px solid #ccc;
      border-radius: 0;
      font: inherit;
      text-align: center;
      appearance: textfield;
    }

    input::-webkit-inner-spin-button {
      display: none;
    }

    input[aria-invalid='true'] {
      border-color: var(--color-invalid, #c62828);
    }

    .field-error,
    .form-error {
      margin: 0;
      color: var(--color-invalid, #c62828);
      font-size: 0.875rem;
    }

    .field-error {
      flex-basis: 100%;
    }

    details {
      margin-top: 0.75rem;
    }

    summary {
      cursor: pointer;
    }

    .note {
      margin: 0.5rem 0;
      font-size: 0.875rem;
      color: #555;
    }
  `;

  private emitChange(counts: Record<string, number>): void {
    this.counts = counts;
    this.formError = '';
    this.dispatchEvent(
      new CustomEvent('inventory-change', {
        detail: { counts },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private setCount(key: string, value: string | number): void {
    const result = validateCount(value);
    const nextErrors = { ...this.fieldErrors };
    if (result.ok) {
      delete nextErrors[key];
      this.emitChange({ ...this.counts, [key]: result.count });
    } else {
      nextErrors[key] = result.error;
    }
    this.fieldErrors = nextErrors;
  }

  private applyRandomPreset(): void {
    this.fieldErrors = {};
    this.emitChange({ ...randomInventory(this.selectedPreset, CATALOGUE_V1).counts });
  }

  private addSet(set: TrackSet): void {
    const counts = addCounts(this.counts, set.counts);
    for (const key of Object.keys(counts)) {
      counts[key] = Math.min(counts[key]!, MAX_PIECE_COUNT);
    }
    this.fieldErrors = {};
    this.emitChange(counts);
  }

  private clear(): void {
    this.fieldErrors = {};
    this.emitChange(createEmptyInventory(CATALOGUE_V1).counts);
  }

  private total(): number {
    return Object.values(this.counts).reduce((sum, count) => sum + count, 0);
  }

  private handleSubmit(event: Event): void {
    event.preventDefault();
    if (Object.keys(this.fieldErrors).length > 0) {
      this.formError = 'Fix the highlighted counts first.';
      return;
    }
    if (this.total() === 0) {
      this.formError = 'Add a set or at least one piece first.';
      return;
    }
    this.formError = '';
    this.dispatchEvent(
      new CustomEvent('inventory-submit', {
        detail: { counts: { ...this.counts } },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private summary(): string {
    const total = this.total();
    const curves = this.counts['curve-r40'] ?? 0;
    const pieces = `${total} ${total === 1 ? 'piece' : 'pieces'}`;
    if (total === 0) {
      return pieces;
    }
    return curves >= CURVES_PER_LOOP
      ? `${pieces}, enough curves for a loop`
      : `${pieces}, ${CURVES_PER_LOOP - curves} more curved tracks needed for a loop`;
  }

  override render() {
    const pieces = CATALOGUE_V1.all();
    const extras = pieces.filter((piece) => piece.extra);
    const ownsExtras = extras.some((piece) => (this.counts[piece.inventoryKey] ?? 0) > 0);

    return html`
      <form novalidate @submit=${this.handleSubmit}>
        <div class="random-row">
          <label for="preset">Random inventory</label>
          <select
            id="preset"
            @change=${(event: Event) => {
              this.selectedPreset = (event.target as HTMLSelectElement)
                .value as InventoryPresetId;
            }}
          >
            ${INVENTORY_PRESETS.map(
              (preset) => html`
                <option value=${preset.id} ?selected=${preset.id === this.selectedPreset}>
                  ${preset.label}
                </option>
              `,
            )}
          </select>
          <button type="button" @click=${this.applyRandomPreset}>Apply</button>
        </div>

        <section aria-labelledby="sets-heading">
          <h2 id="sets-heading">Add a set you own</h2>
          <div class="sets">
            ${TRACK_SETS.map(
              (set) => html`
                <button type="button" class="set" @click=${() => this.addSet(set)}>
                  + ${set.name} ${set.id}
                  <small>${describeSet(set)}</small>
                  ${set.unsupported
                    ? html`<small>${set.unsupported} not supported yet</small>`
                    : nothing}
                </button>
              `,
            )}
          </div>
        </section>

        <section aria-labelledby="pieces-heading">
          <div class="row-header">
            <h2 id="pieces-heading">Pieces</h2>
            <button
              type="button"
              class="link"
              ?disabled=${this.total() === 0}
              @click=${this.clear}
            >
              Clear all
            </button>
          </div>
          ${pieces.filter((piece) => !piece.extra).map((piece) => this.renderField(piece))}
          <details ?open=${ownsExtras}>
            <summary>Other brands and older track</summary>
            <p class="note">
              Generated layouts can use a crossing. Place the other pieces yourself in the editor.
            </p>
            ${extras.map((piece) => this.renderField(piece))}
          </details>
          <p class="note" role="status">${this.summary()}</p>
        </section>

        <div aria-live="polite">
          ${this.formError ? html`<p class="form-error">${this.formError}</p>` : nothing}
        </div>

        <button class="primary" type="submit">${this.submitLabel}</button>
      </form>
    `;
  }

  private renderField(piece: PieceDefinition) {
    const key = piece.inventoryKey;
    const error = this.fieldErrors[key];
    const count = this.counts[key] ?? 0;

    return html`
      <div class="field">
        <label for=${key}>${piece.name}</label>
        <div class="stepper">
          <button
            type="button"
            aria-label="Remove one ${piece.name}"
            ?disabled=${count <= 0}
            @click=${() => this.setCount(key, count - 1)}
          >
            −
          </button>
          <input
            id=${key}
            type="number"
            inputmode="numeric"
            min="0"
            max=${MAX_PIECE_COUNT}
            .value=${String(count)}
            aria-invalid=${error ? 'true' : 'false'}
            @input=${(event: Event) =>
              this.setCount(key, (event.target as HTMLInputElement).value)}
          />
          <button
            type="button"
            aria-label="Add one ${piece.name}"
            ?disabled=${count >= MAX_PIECE_COUNT}
            @click=${() => this.setCount(key, count + 1)}
          >
            +
          </button>
        </div>
        ${error ? html`<p class="field-error">${error}</p>` : nothing}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'inventory-form': InventoryForm;
  }
}

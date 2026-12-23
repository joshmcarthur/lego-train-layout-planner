import type { Layout } from '@track-layout/connection-engine';
import { LitElement, css, html, nothing } from 'lit';
import { customElement, state } from 'lit/decorators.js';

import { layoutBounds } from '../rendering/layout-bounds.ts';
import { renderTrackPiece } from '../rendering/render-track-piece.ts';
import { trackPieceStyles } from '../rendering/track-piece-styles.ts';
import { getState, subscribe } from '../state/app-store.ts';
import { validateEditorLayout } from '../state/cached-validation.ts';
import { summariseLayout } from '../state/layout-summary.ts';

/** The current layout on one page. Hidden on screen; replaces the page in print. */
@customElement('print-sheet')
export class PrintSheet extends LitElement {
  @state()
  private layout: Layout = getState().layout;

  private unsubscribe: (() => void) | null = null;
  // @page has no effect inside a shadow root, so this goes in the document.
  private pageStyle = document.createElement('style');

  static override styles = [
    trackPieceStyles,
    css`
      :host {
        display: none;
      }

      @media print {
        :host {
          display: flex;
          flex-direction: column;
          gap: 4mm;
          /* Just under a page, so rounding cannot spill onto a second one. */
          height: 99vh;
          color: #000;
        }
      }

      h1,
      p,
      ul {
        margin: 0;
      }

      h1 {
        font-size: 16pt;
      }

      p,
      li {
        font-size: 11pt;
      }

      svg {
        flex: 1;
        min-height: 0;
        width: 100%;
      }

      /* Show where one piece ends and the next begins. */
      .footprint {
        stroke: #888;
        stroke-width: 0.4;
      }

      ul {
        display: flex;
        flex-wrap: wrap;
        gap: 1mm 8mm;
        padding: 0;
        list-style: none;
      }
    `,
  ];

  override connectedCallback(): void {
    super.connectedCallback();
    this.layout = getState().layout;
    this.unsubscribe = subscribe(({ layout }) => {
      this.layout = layout;
    });
    document.head.append(this.pageStyle);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.pageStyle.remove();
  }

  override updated(): void {
    const summary = summariseLayout(this.layout);
    const wide = summary !== null && summary.studs.width > summary.studs.depth;
    this.pageStyle.textContent = `@page { size: ${wide ? 'landscape' : 'portrait'}; margin: 12mm; }`;
  }

  override render() {
    const summary = summariseLayout(this.layout);
    const bounds = layoutBounds(this.layout, 1);
    if (!summary || !bounds) {
      return html`<p>Nothing to print yet. Place some track first.</p>`;
    }

    const { pieces, total, studs, cm } = summary;
    const { minX, minY, maxX, maxY } = bounds;
    return html`
      <h1>Train track layout</h1>
      <p>
        Needs about ${cm.width} × ${cm.depth} cm (${studs.width} × ${studs.depth} studs) for the
        track, plus room for trains to overhang.
      </p>
      ${validateEditorLayout(this.layout).valid
        ? nothing
        : html`<p><strong>This layout has problems to fix in the editor first.</strong></p>`}
      <svg
        viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}"
        role="img"
        aria-label="Track layout, ${total} pieces"
      >
        ${this.layout.placements.map((placement) => renderTrackPiece(placement))}
      </svg>
      <p><strong>${total} ${total === 1 ? 'piece' : 'pieces'}</strong></p>
      <ul>
        ${pieces.map(({ name, count }) => html`<li>${count} × ${name}</li>`)}
      </ul>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'print-sheet': PrintSheet;
  }
}

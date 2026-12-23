import type { Layout } from '@track-layout/connection-engine';
import { LitElement, css, html } from 'lit';
import { customElement, property } from 'lit/decorators.js';

import { layoutBounds } from '../rendering/layout-bounds.ts';
import { renderTrackPiece } from '../rendering/render-track-piece.ts';
import { trackPieceStyles } from '../rendering/track-piece-styles.ts';

const PADDING = 4;
const EMPTY_BOUNDS = { minX: -8, minY: -8, maxX: 24, maxY: 24 };

@customElement('layout-thumbnail')
export class LayoutThumbnail extends LitElement {
  @property({ attribute: false })
  layout!: Layout;

  static override styles = [
    trackPieceStyles,
    css`
    :host {
      display: block;
    }

    svg {
      display: block;
      width: 100%;
      height: var(--thumbnail-height, 10rem);
      background: #fafafa;
      border-radius: 0.375rem;
    }
  `,
  ];

  override render() {
    const { minX, minY, maxX, maxY } = layoutBounds(this.layout, PADDING) ?? EMPTY_BOUNDS;
    const width = maxX - minX;
    const height = maxY - minY;

    return html`
      <svg
        viewBox="${minX} ${minY} ${width} ${height}"
        role="img"
        aria-label="Layout thumbnail, ${this.layout.placements.length} pieces"
      >
        ${this.layout.placements.map((placement) => renderTrackPiece(placement))}
      </svg>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'layout-thumbnail': LayoutThumbnail;
  }
}

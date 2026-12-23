import { CATALOGUE_VERSION } from '@track-layout/piece-catalogue';
import {
  createSerializedAppState,
  exportJsonFile,
  importJsonFile,
} from '@track-layout/persistence';
import { LitElement, css, html } from 'lit';
import { customElement, state } from 'lit/decorators.js';

import { getState, loadEditorSession } from '../state/app-store.ts';

@customElement('import-export-menu')
export class ImportExportMenu extends LitElement {
  @state()
  private message = '';

  static override styles = css`
    details {
      position: relative;
    }

    summary,
    button {
      padding: 0.4rem 0.75rem;
      border: 1px solid #ccc;
      border-radius: 0.375rem;
      background: #fff;
      font: inherit;
      cursor: pointer;
    }

    summary:hover,
    button:hover {
      background: #f5f5f5;
    }

    .menu {
      position: absolute;
      right: 0;
      top: calc(100% + 0.25rem);
      z-index: 10;
      display: grid;
      min-width: 10rem;
      padding: 0.25rem;
      border: 1px solid #ddd;
      border-radius: 0.5rem;
      background: #fff;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
    }

    .menu button {
      border: none;
      text-align: left;
    }

    .message {
      position: fixed;
      right: 1.5rem;
      bottom: 1.5rem;
      padding: 0.75rem 1rem;
      border-radius: 0.5rem;
      background: #1b5e20;
      color: #fff;
      font-size: 0.875rem;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
      z-index: 1001;
    }

    .message.error {
      background: #b71c1c;
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('pointerdown', this.handleOutsidePointer);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener('pointerdown', this.handleOutsidePointer);
  }

  private handleOutsidePointer = (event: Event): void => {
    if (!event.composedPath().includes(this)) {
      this.closeMenu();
    }
  };

  private closeMenu(): void {
    this.renderRoot.querySelector('details')?.removeAttribute('open');
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.closeMenu();
      this.renderRoot.querySelector('summary')?.focus();
    }
  }

  private showMessage(message: string): void {
    this.message = message;
    window.setTimeout(() => {
      this.message = '';
    }, 3000);
  }

  private chooseFile(): void {
    this.closeMenu();
    this.renderRoot.querySelector('input')?.click();
  }

  private handlePrint(): void {
    this.closeMenu();
    window.print();
  }

  private handleExport(): void {
    this.closeMenu();
    const { layout, storedInventory } = getState();
    const state = createSerializedAppState(layout, {
      catalogueVersion: CATALOGUE_VERSION,
      inventory: storedInventory ?? undefined,
      meta: { name: 'export', createdAt: new Date().toISOString() },
    });
    exportJsonFile(state, 'layout.json');
    this.showMessage('Download started');
  }

  private async handleImport(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }

    const imported = await importJsonFile(file);
    if (!imported) {
      this.showMessage('Invalid layout file');
      return;
    }

    loadEditorSession(imported.layout, {
      catalogueMismatch: imported.catalogueVersion !== CATALOGUE_VERSION,
    });
    this.showMessage('Layout imported');
    this.dispatchEvent(new CustomEvent('layout-imported', { bubbles: true, composed: true }));
  }

  override render() {
    return html`
      <details @keydown=${this.handleKeyDown}>
        <summary>More</summary>
        <div class="menu">
          <button type="button" @click=${this.handlePrint}>Print</button>
          <button type="button" @click=${this.handleExport}>Export JSON</button>
          <button type="button" @click=${this.chooseFile}>Import JSON</button>
        </div>
      </details>
      <input type="file" accept="application/json,.json" hidden @change=${this.handleImport} />
      ${this.message
        ? html`<div
            class="message ${this.message === 'Invalid layout file' ? 'error' : ''}"
            role="status"
          >
            ${this.message}
          </div>`
        : null}
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'import-export-menu': ImportExportMenu;
  }
}

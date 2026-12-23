import {
  validateLayout,
  type Layout,
  type ValidationResult,
} from '@track-layout/connection-engine';
import { CATALOGUE_V1 } from '@track-layout/piece-catalogue';

const results = new WeakMap<Layout, ValidationResult>();

/**
 * Validate the layout being edited, once per version of it. Editor layouts are
 * replaced rather than mutated, so the object identifies the version. Pointer
 * moves and panning re-render without changing the layout.
 */
export function validateEditorLayout(layout: Layout): ValidationResult {
  let result = results.get(layout);
  if (!result) {
    result = validateLayout(layout, CATALOGUE_V1);
    results.set(layout, result);
  }
  return result;
}

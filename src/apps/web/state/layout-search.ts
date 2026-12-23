import type { Inventory } from '@track-layout/inventory';
import type {
  GeneratorOptions,
  GeneratorResult,
  WorkerRequest,
  WorkerResponse,
} from '@track-layout/layout-generator';
import LayoutSearchWorker from '../../../packages/layout-generator/worker.ts?worker';

export interface LayoutSearchCallbacks {
  onProgress?: (explored: number) => void;
  onDone: (result: GeneratorResult) => void;
  onError: () => void;
}

/** Search for layouts off the main thread. Returns a function that cancels it. */
export function startLayoutSearch(
  inventory: Inventory,
  options: GeneratorOptions,
  callbacks: LayoutSearchCallbacks,
): () => void {
  const worker = new LayoutSearchWorker();

  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    if (event.data.status === 'progress') {
      callbacks.onProgress?.(event.data.explored);
      return;
    }
    worker.terminate();
    callbacks.onDone(event.data);
  };
  worker.onerror = () => {
    worker.terminate();
    callbacks.onError();
  };
  worker.postMessage({ type: 'search', inventory, options } satisfies WorkerRequest);

  return () => worker.terminate();
}

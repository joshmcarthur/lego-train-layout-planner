import type { WorkerRequest } from './types.ts';
import { handleWorkerRequest } from './worker-handler.ts';

// Entry point for `new Worker()` only. Importing it on a page would make every
// window message start a search there; use worker-handler.ts instead.
self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  handleWorkerRequest(event.data, (message) => {
    self.postMessage(message);
  });
});

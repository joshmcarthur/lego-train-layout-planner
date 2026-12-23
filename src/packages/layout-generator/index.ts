export const PACKAGE_VERSION = '0.1.0';

export { canonicalHash } from './dedupe.ts';
export { searchLayouts } from './search.ts';
export { handleWorkerRequest } from './worker-handler.ts';
export {
  DEFAULT_MAX_NODES_EXPLORED,
  DEFAULT_MAX_RESULTS,
  DEFAULT_MIN_PIECES,
  DEFAULT_TIMEOUT_MS,
  defaultGeneratorOptions,
} from './types.ts';
export type {
  GeneratorOptions,
  GeneratorProgress,
  GeneratorResult,
  WorkerCancelRequest,
  WorkerDoneMessage,
  WorkerProgressMessage,
  WorkerRequest,
  WorkerResponse,
  WorkerSearchRequest,
} from './types.ts';

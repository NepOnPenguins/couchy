import { ApiError } from './client';

/** Translation key for an error that no page handles specially. */
export function genericErrorKey(error: unknown): 'errors.network' | 'errors.unexpected' {
  return error instanceof ApiError && error.isNetworkError ? 'errors.network' : 'errors.unexpected';
}

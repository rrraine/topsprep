import { drawioLibraryResponse } from '@topsprep/ui/drawio-libs';

/** The use case shape library the embedded draw.io editor loads (see `drawio-libraries.ts`). */
export function GET(): Response {
  return drawioLibraryResponse('use-case');
}

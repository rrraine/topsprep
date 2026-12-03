import { drawioLibraryResponse } from '@topsprep/ui/drawio-libs';

/** The shape library the embedded draw.io editor loads for a diagram kind (`drawio-libraries.ts`). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ name: string }> },
): Promise<Response> {
  const { name } = await params;
  return drawioLibraryResponse(name);
}

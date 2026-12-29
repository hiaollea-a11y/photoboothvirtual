export async function readBoundedBody(
  request: Request,
  maxBytes: number
): Promise<{ body: Uint8Array<ArrayBuffer> | null; tooLarge: boolean }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const declaredLength = Number(contentLength);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { body: null, tooLarge: true };
    }
  }

  if (!request.body) {
    return { body: new Uint8Array(0), tooLarge: false };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;

      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { body: null, tooLarge: true };
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  // Allocate an owned ArrayBuffer so the result is a valid Fetch BodyInit
  // under TypeScript's newer typed-array definitions.
  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return { body, tooLarge: false };
}

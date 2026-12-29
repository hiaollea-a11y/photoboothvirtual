export async function readBoundedBody(
  request: Request,
  maxBytes: number
): Promise<{ body: Buffer | null; tooLarge: boolean }> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const declaredLength = Number(contentLength);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      return { body: null, tooLarge: true };
    }
  }

  if (!request.body) return { body: Buffer.alloc(0), tooLarge: false };

  const reader = request.body.getReader();
  const chunks: Buffer[] = [];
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

      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  return { body: Buffer.concat(chunks, totalBytes), tooLarge: false };
}

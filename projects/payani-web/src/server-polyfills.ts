/**
 * The NSwag clients read every response body with FileReader, which browsers have and Node does not. On the SSR
 * server this small FileReader (text only, which is all the clients use) reads the Blob with Blob.text().
 */
interface TextReadEvent {
  target: { result: string | null };
}

class ServerFileReader {
  result: string | null = null;
  onload: ((event: TextReadEvent) => void) | null = null;
  onerror: ((error: unknown) => void) | null = null;

  readAsText(blob: Blob): void {
    blob.text().then(
      (text) => {
        this.result = text;
        this.onload?.({ target: this });
      },
      (error: unknown) => this.onerror?.(error),
    );
  }
}

const scope = globalThis as unknown as { FileReader?: unknown };
scope.FileReader ??= ServerFileReader;

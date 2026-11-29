export async function readFile(uri: string): Promise<ArrayBuffer> {
  return (await fetch(uri)).arrayBuffer();
}

import { File } from 'expo-file-system';

/** Lee un archivo local del teléfono (file:// o content://) como bytes. */
export function readFile(uri: string): Promise<ArrayBuffer> {
  return new File(uri).arrayBuffer();
}

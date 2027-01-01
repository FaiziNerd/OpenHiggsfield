/**
 * Our example pictures are AVIF files. Some tools and model servers cannot read those,
 * so an example that is opened as a file becomes a JPEG first.
 */
export async function examplePicture(url: string, signal?: AbortSignal): Promise<Blob> {
  const response = await fetch(url, signal ? { signal } : {});
  if (!response.ok) throw new Error('This example could not load. Reload the page or choose your own picture.');
  const file = await response.blob();
  if (!/avif/.test(file.type)) return file;
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    canvas.getContext('2d')!.drawImage(image, 0, 0);
    return await new Promise((resolve, reject) => canvas.toBlob(
      (blob) => blob ? resolve(blob) : reject(new Error('This example could not open. Choose your own picture.')), 'image/jpeg', .95));
  } finally { image.close(); }
}

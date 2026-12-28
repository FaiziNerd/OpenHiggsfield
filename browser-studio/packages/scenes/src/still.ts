/** The camera view as a picture file. */
export async function stagePicture(canvas: HTMLCanvasElement): Promise<Blob> {
  const image = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!image?.size) throw new Error('This browser could not save the picture.');
  return image;
}

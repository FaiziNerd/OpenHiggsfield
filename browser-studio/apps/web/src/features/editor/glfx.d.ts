declare module 'glfx' {
  export interface Texture { loadContentsOf(element: HTMLCanvasElement): void; destroy(): void }
  export interface Surface extends HTMLCanvasElement {
    texture(element: HTMLCanvasElement): Texture;
    draw(texture: Texture): Surface;
    brightnessContrast(brightness: number, contrast: number): Surface;
    hueSaturation(hue: number, saturation: number): Surface;
    vibrance(amount: number): Surface;
    tiltShift(x1: number, y1: number, x2: number, y2: number, blur: number, gradient: number): Surface;
    perspective(before: number[], after: number[]): Surface;
    update(): void;
  }
  const fx: { canvas(): Surface };
  export default fx;
}

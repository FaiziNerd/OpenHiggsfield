declare module 'oflow/src/flowCalculator.js' {
  export default class FlowCalculator {
    constructor(step: number);
    calculate(previous: Uint8ClampedArray, next: Uint8ClampedArray, width: number, height: number):
      { zones: { x: number; y: number; u: number; v: number }[] };
  }
}

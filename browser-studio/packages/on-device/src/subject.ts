import type { Progress } from './stage.ts';

/** Run U²-NetP with the bundled single-threaded CPU runtime. The verified
 * launcher file is preferred to the pinned model on Hugging Face. */
export function subjectMask(pixels:Uint8ClampedArray<ArrayBuffer>, notify?:Progress, signal?:AbortSignal):Promise<Uint8Array<ArrayBuffer>> {
  return new Promise((resolve,reject)=>{
    signal?.throwIfAborted();
    const worker = new Worker(new URL('./subject-worker.js',import.meta.url),{type:'module'});
    function close() {
      signal?.removeEventListener('abort',stop);
      worker.terminate();
    }
    function stop() { close();reject(new DOMException('Stopped.','AbortError')); }
    signal?.addEventListener('abort',stop,{once:true});
    worker.onmessage = ({data})=>{
      if (data.error) { close();reject(Error(data.error)); }
      else if (data.alpha instanceof Uint8ClampedArray) {
        close();
        if (data.alpha.length!==320*320) reject(Error('No subject was found. Choose a different photo.'));
        else resolve(new Uint8Array(data.alpha.buffer));
      } else if (typeof data.value==='number') notify?.(data.value,data.stage);
    };
    worker.onerror = worker.onmessageerror = ()=>{
      close();
      reject(Error('The cutout tool could not start. Try a recent browser or use Exact area.'));
    };
    worker.postMessage(pixels,[pixels.buffer]);
  });
}

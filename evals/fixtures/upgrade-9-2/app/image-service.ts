export function halve(size: { width: number; height: number }) {
  return new Promise((resolve, reject) => {
    const worker = new Worker('resize')
    worker.onmessage = (msg) => {
      worker.terminate()
      resolve(msg.data)
    }
    worker.onerror = reject
    worker.postMessage(size)
  })
}

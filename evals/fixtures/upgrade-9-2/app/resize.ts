import '@nativescript/core/globals'

self.onmessage = (msg: MessageEvent) => {
  self.postMessage({ width: msg.data.width / 2, height: msg.data.height / 2 })
}

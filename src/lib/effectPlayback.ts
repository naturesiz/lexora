// Only one effect can own audio. A pronunciation, replay or page exit cancels it.
let current: (() => void) | undefined
export function stopEffects() { current?.() }

export function prepareEffect(onFailure: () => void) {
  stopEffects()
  let ctx: AudioContext
  try {
    // iPadOS needs this inside the tap handler, before the SVG fetch.
    ctx = new AudioContext()
  } catch {
    onFailure()
    return
  }

  const stop = () => {
    if (current !== stop) return
    current = undefined
    document.removeEventListener('visibilitychange', stop)
    window.removeEventListener('pagehide', stop)
    void ctx.close().catch(() => {})
  }
  const fail = () => {
    if (current !== stop) return
    stop()
    onFailure()
  }
  current = stop
  window.addEventListener('pagehide', stop)
  document.addEventListener('visibilitychange', stop)
  try {
    void ctx.resume().catch(fail)
  } catch { fail() }
  return {
    stop,
    start(samples: Float32Array, rate: number) {
      if (current !== stop) return
      try {
        const buffer = ctx.createBuffer(1, samples.length, rate)
        buffer.getChannelData(0).set(samples)
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(ctx.destination)
        source.onended = stop
        source.start()
      } catch { fail() }
    },
  }
}

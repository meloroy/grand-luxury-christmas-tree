type Capture = {
  started: boolean
  resolve: (blob: Blob) => void
  reject: (error: Error) => void
  timer: number
}

let pending: Capture | null = null

export function requestSceneCapture(): Promise<Blob> {
  if (pending) return Promise.reject(new Error('A capture is already in progress'))
  return new Promise((resolve, reject) => {
    pending = {
      started: false,
      resolve,
      reject,
      timer: window.setTimeout(() => cancelSceneCapture(), 8000),
    }
  })
}

export function cancelSceneCapture() {
  if (!pending) return
  window.clearTimeout(pending.timer)
  pending.reject(new Error('Scene capture unavailable'))
  pending = null
}

/** Called after postprocessing, before WebGL discards the drawing buffer. */
export function captureSceneFrame(canvas: HTMLCanvasElement) {
  const job = pending
  if (!job || job.started) return
  job.started = true
  try {
    canvas.toBlob((blob) => {
      if (pending !== job) return
      window.clearTimeout(job.timer)
      pending = null
      if (blob) job.resolve(blob)
      else job.reject(new Error('Could not create the image'))
    }, 'image/png')
  } catch (error) {
    window.clearTimeout(job.timer)
    pending = null
    job.reject(error instanceof Error ? error : new Error('Could not capture the scene'))
  }
}

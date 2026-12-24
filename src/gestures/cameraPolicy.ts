export type HandDelegate = 'CPU' | 'GPU'

export function preferredHandDelegate(userAgent: string, platform: string, touchPoints: number): HandDelegate {
  // iPad desktop mode advertises a Mac but still runs iOS WebKit.
  return /iPhone|iPad|iPod/i.test(userAgent) || (platform === 'MacIntel' && touchPoints > 1) ? 'CPU' : 'GPU'
}

export class DetectionRecovery {
  private failures = 0
  private recovered = false

  success() { this.failures = 0 }

  failure(delegate: HandDelegate): 'retry' | 'cpu' | 'stop' {
    this.failures += 1
    if (this.failures < 3) return 'retry'
    if (delegate === 'GPU' && !this.recovered) {
      this.recovered = true
      this.failures = 0
      return 'cpu'
    }
    return 'stop'
  }
}

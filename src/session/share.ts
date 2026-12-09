import { requestSceneCapture } from '../scene/capture'

export async function shareMemory(): Promise<'shared' | 'saved' | 'cancelled'> {
  const blob = await requestSceneCapture()
  const file = new File([blob], '圣诞回忆.png', { type: 'image/png' })
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ title: '我的圣诞回忆', files: [file] })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // Browsers that cannot open a native share sheet can still save the image.
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'saved'
}

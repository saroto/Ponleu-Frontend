import { EVIDENCE } from './workflow'

const MAX_EDGE = 1600
const QUALITY = 0.82

/**
 * Shrinks a phone photo before upload: longest edge 1600px, JPEG. Field officers are often
 * on mobile data, and a 12 MP photo is 5-10 MB. Re-encoding also drops EXIF, including GPS.
 *
 * Returns the original file if the browser can't decode it (e.g. HEIC outside Safari) and
 * it's already an allowed type, or if re-encoding wouldn't make it smaller.
 */
export async function prepareImage(file: File): Promise<File> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    if (EVIDENCE.contentTypes.includes(file.type)) return file
    throw new Error(`${file.name}: this image format isn't supported. Use JPEG, PNG or WebP.`)
  }
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY))
    if (!blob || (blob.size >= file.size && EVIDENCE.contentTypes.includes(file.type))) return file
    const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
    return new File([blob], name, { type: 'image/jpeg', lastModified: file.lastModified })
  } finally {
    bitmap.close()
  }
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

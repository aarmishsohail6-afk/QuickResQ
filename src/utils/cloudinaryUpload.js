const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET

// Uploads a File to Cloudinary using an unsigned upload preset and returns
// the resulting hosted URL (a short string) instead of a base64 data URL.
// This avoids blowing the ~5-10MB localStorage quota that zustand's persist
// middleware writes into on every store change — large data URLs for
// photos/videos were silently failing that write (QuotaExceededError),
// which is why attachments kept showing as broken after a reload.
export async function uploadToCloudinary(file) {
  if (!CLOUD_NAME || !UPLOAD_PRESET) {
    throw new Error(
      'Cloudinary is not configured. Set VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET in your environment variables.'
    )
  }

  const isImage = file.type.startsWith('image/')
  const resourceType = isImage ? 'image' : 'video'
  const endpoint = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/${resourceType}/upload`

  const formData = new FormData()
  formData.append('file', file)
  formData.append('upload_preset', UPLOAD_PRESET)

  console.log('Cloudinary config check:', CLOUD_NAME, UPLOAD_PRESET)
  const res = await fetch(endpoint, { method: 'POST', body: formData })
  if (!res.ok) {
    const errBody = await res.json().catch(() => null)
    throw new Error(errBody?.error?.message || 'Upload failed. Please try again.')
  }

  const data = await res.json()
  return data.secure_url
}
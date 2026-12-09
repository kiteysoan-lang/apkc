export async function compressImage(file, maxDimension = 1280, quality = 0.72) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Sélectionnez un fichier image valide.')
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('La photo doit peser moins de 12 Mo.')
  }

  const image = await createImageBitmap(file)
  const scale = Math.min(1, maxDimension / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Impossible de préparer cette image sur cet appareil.')
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result)
      else reject(new Error('La compression de la photo a échoué.'))
    }, 'image/jpeg', quality)
  })
  return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' })
}

export async function prepareProfilePicture(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
    throw new Error('Choose a JPEG, PNG, or WebP picture.');
  if (file.size > 5 * 1024 * 1024)
    throw new Error('Choose a picture smaller than 5 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(
          new Error('This picture could not be opened. Try another image.'),
        );
      image.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context)
      throw new Error('Your browser could not prepare this picture.');
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 256, 256);
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      256,
      256,
    );
    const result = canvas.toDataURL('image/jpeg', 0.85);
    if (result.length > 140000)
      throw new Error('Choose a smaller or simpler picture.');
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}

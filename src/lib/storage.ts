/**
 * Compresses an image file and returns it as a Base64 string.
 * This skips Firebase Storage because the user's project requires a paid plan for Storage.
 * Small compressed Base64 images are stored directly in Firestore documents.
 * 
 * @param file The original image file
 * @param maxWidth Maximum width of the image
 * @param quality Quality from 0 to 1
 */
export async function compressImageToBase64(file: File, maxWidth = 800, quality = 0.6): Promise<string> {
  console.log('Memulai kompresi gambar ke Base64:', file.name);
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      return reject(new Error('File yang dipilih bukan gambar.'));
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Resize if larger than maxWidth
        if (width > maxWidth) {
          height = (maxWidth / width) * height;
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('Gagal mendapatkan context canvas.'));

        ctx.drawImage(img, 0, 0, width, height);
        
        // Convert to Base64 with quality reduction
        const base64 = canvas.toDataURL('image/jpeg', quality);
        console.log('Kompresi Base64 selesai. Ukuran estimasi:', (base64.length / 1024).toFixed(2), 'KB');
        resolve(base64);
      };
      img.onerror = () => reject(new Error('Gagal memuat gambar.'));
      img.src = event.target?.result as string;
    };
    reader.onerror = (err) => reject(err);
  });
}

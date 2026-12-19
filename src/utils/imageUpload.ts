function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Wybrany plik nie jest poprawnym obrazem.'));
    };
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.src = objectUrl;
  });
}

function renderScaledCanvas(
  img: HTMLImageElement,
  maxDimension: number,
): HTMLCanvasElement | null {
  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas;
}

/**
 * Kompresuje i skaluje wybrane zdjęcie z dysku do lekkiego pliku JPEG (Blob)
 * do wysyłki do Supabase Storage.
 */
export async function compressImageFileToBlob(
  file: File,
  maxDimension = 1800,
  quality = 0.85,
): Promise<Blob> {
  const img = await loadImageElement(file);
  const canvas = renderScaledCanvas(img, maxDimension);
  if (!canvas) return file;

  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob ?? file),
      'image/jpeg',
      quality,
    );
  });
}

/**
 * Kompresuje i skaluje wybrane zdjęcie z dysku do lekkiego data URL (JPEG),
 * dzięki czemu galeria pokoju bezpiecznie mieści się w localStorage.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 1000,
  quality = 0.8,
): Promise<string> {
  const img = await loadImageElement(file);
  const canvas = renderScaledCanvas(img, maxDimension);
  if (!canvas) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Nie udało się odczytać pliku zdjęcia.'));
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
  }
  return canvas.toDataURL('image/jpeg', quality);
}

import { supabase } from '../supabase';
import imageCompression from 'browser-image-compression';

export const compressAndConvertToBase64 = (file: File, maxWidth = 800, maxHeight = 800, quality = 0.75): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(event.target?.result as string); // fallback to original base64
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Failed to load image for compression'));
    };
    reader.onerror = () => reject(new Error('Failed to read file'));
  });
};

/**
 * Shrink a tenant shop photo in the browser to at most 1200 px wide
 * and about 300 KB JPEG before uploading to storage.
 */
export const compressTenantPhoto = async (file: File): Promise<File> => {
  const maxWidth = 1200;
  const maxSizeBytes = 300 * 1024;

  // Primary: browser-image-compression targeting <= 0.3 MB & <= 1200px
  try {
    const compressed = await imageCompression(file, {
      maxSizeMB: 0.3,
      maxWidthOrHeight: maxWidth,
      useWebWorker: true,
      fileType: 'image/jpeg',
      initialQuality: 0.82,
    });
    if (compressed.size <= maxSizeBytes * 1.15) {
      const baseName = file.name.replace(/\.[^.]+$/, '') || 'shop-photo';
      return new File([compressed], `${baseName}.jpg`, { type: 'image/jpeg' });
    }
  } catch (err) {
    console.warn('Primary tenant photo compression failed, falling back to canvas:', err);
  }

  // Fallback: direct HTML canvas resize (max 1200px wide) + iterative JPEG quality
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not load the selected photo.'));
    el.src = dataUrl;
  });

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;
  if (width > maxWidth) {
    height = Math.round((height * maxWidth) / width);
    width = maxWidth;
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not prepare the photo for upload.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  let quality = 0.8;
  let blob: Blob | null = null;
  for (let i = 0; i < 6; i++) {
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    );
    if (blob && blob.size <= maxSizeBytes) break;
    quality = Math.max(0.4, quality - 0.1);
  }

  if (!blob) {
    throw new Error('Could not compress the selected photo.');
  }
  const baseName = file.name.replace(/\.[^.]+$/, '') || 'shop-photo';
  return new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' });
};

export const uploadToSupabase = async (file: File): Promise<string> => {
  const options = {
    maxSizeMB: 0.5,
    maxWidthOrHeight: 1200,
    useWebWorker: true,
    fileType: 'image/jpeg'
  };
  
  let fileToUpload = file;
  try {
    fileToUpload = await imageCompression(file, options);
  } catch (error) {
    console.warn('Image compression failed, uploading original:', error);
  }

  const fileExt = fileToUpload.name.split('.').pop() || 'jpg';
  const filePath = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;

  try {
    const { data, error } = await supabase.storage
      .from('images')
      .upload(filePath, fileToUpload, {
        upsert: false,
        contentType: fileToUpload.type
      });

    if (error) {
      console.warn('Supabase storage upload failed, falling back to base64:', error);
      return await compressAndConvertToBase64(fileToUpload);
    }

    const { data: { publicUrl } } = supabase.storage
      .from('images')
      .getPublicUrl(filePath);

    return publicUrl;
  } catch (err) {
    console.warn('Supabase storage exception, falling back to base64:', err);
    return await compressAndConvertToBase64(fileToUpload);
  }
};

export const uploadOrConvertToBase64 = async (file: File, path: string): Promise<string> => {
  const cleanPath = path.replace(/^\/+/, '');
  try {
    const { data, error } = await supabase.storage.from('images').upload(cleanPath, file, {
      upsert: false,
      contentType: file.type
    });
    
    if (error) {
      console.warn('Supabase storage upload failed, falling back to base64:', error);
      return await compressAndConvertToBase64(file);
    }
    
    const { data: { publicUrl } } = supabase.storage.from('images').getPublicUrl(cleanPath);
    return publicUrl;
  } catch (err) {
    console.warn('Supabase storage exception, falling back to base64:', err);
    return await compressAndConvertToBase64(file);
  }
};

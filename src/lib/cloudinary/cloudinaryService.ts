import { Platform } from 'react-native';

export type StorageFolder = 'tasks' | 'products' | 'avatars';

const CLOUDINARY_CLOUD_NAME = 'nuksw9ui';
const CLOUDINARY_UPLOAD_PRESET = 'unishare_preset';
const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

/**
 * Upload một ảnh từ URI nội bộ lên Cloudinary (unsigned upload) và trả về secure_url.
 * Nếu URI đã là HTTP/HTTPS URL hợp lệ thì giữ nguyên.
 */
export const uploadImageToCloudinary = async (
  uri: string,
  folder: StorageFolder,
  userId: string
): Promise<string> => {
  if (uri.startsWith('http://') || uri.startsWith('https://')) {
    return uri;
  }

  const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
  const formData = new FormData();

  if (Platform.OS === 'web') {
    if (uri.startsWith('data:')) {
      formData.append('file', uri);
    } else {
      const fileResponse = await fetch(uri);
      const blob = await fileResponse.blob();
      formData.append('file', blob, fileName);
    }
  } else {
    const normalizedUri = Platform.OS === 'android' ? uri : uri.replace('file://', '');
    formData.append('file', {
      uri: normalizedUri,
      type: 'image/jpeg',
      name: fileName,
    } as any);
  }

  formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
  formData.append('folder', `unishare/${folder}/${userId}`);

  // Sử dụng XMLHttpRequest trên React Native để tránh lỗi Unsupported FormDataPart implementation của OkHttp/fetch trên Android
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', CLOUDINARY_UPLOAD_URL);

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && data?.secure_url) {
          resolve(data.secure_url as string);
        } else {
          const errMsg = data?.error?.message || `Lỗi tải ảnh lên Cloudinary (status ${xhr.status})`;
          reject(new Error(errMsg));
        }
      } catch (err: any) {
        reject(new Error(`Không thể phân tích phản hồi từ Cloudinary: ${err.message}`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Lỗi kết nối mạng khi tải ảnh lên Cloudinary.'));
    };

    xhr.send(formData);
  });
};

/**
 * Upload danh sách ảnh lên Cloudinary và trả về mảng imageUrls.
 */
export const uploadImagesToCloudinary = async (
  localUris: string[],
  folder: StorageFolder,
  userId: string
): Promise<string[]> => {
  if (!localUris || localUris.length === 0) {
    return [];
  }

  return Promise.all(
    localUris.map((uri) => uploadImageToCloudinary(uri, folder, userId))
  );
};

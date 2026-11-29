import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../../lib/firebase/config';
import { uploadImage } from '../../../lib/firebase/storageService';
import { User } from '../../../types';

export interface UpdateProfileInput {
  displayName?: string;
  phone?: string;
  university: string;
  bio: string;
  showPhonePublic: boolean;
  avatarUri?: string | null;
  markCompleted?: boolean;
}

export const normalizeVietnamPhone = (raw: string): string => {
  const cleaned = raw.replace(/[\s.-]/g, '').trim();
  if (cleaned.startsWith('+84')) {
    return '0' + cleaned.slice(3);
  }
  if (cleaned.startsWith('84') && cleaned.length === 11) {
    return '0' + cleaned.slice(2);
  }
  return cleaned;
};

export const isValidVietnamPhone = (raw: string): boolean => {
  const normalized = normalizeVietnamPhone(raw);
  return /^0(3|5|7|8|9)\d{8}$/.test(normalized);
};

export const formatVietnamPhone = (raw?: string): string => {
  if (!raw) return '';
  const digits = normalizeVietnamPhone(raw);
  if (digits.length === 10) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
  }
  return raw;
};

export const getDisplayPhone = (
  phone: string | undefined,
  options: {
    isOwner: boolean;
    showPhonePublic?: boolean;
    hasActiveTransaction?: boolean;
  }
): { text: string; canCall: boolean; rawDigits: string } => {
  if (!phone) {
    return { text: 'Chưa cập nhật SĐT', canCall: false, rawDigits: '' };
  }

  const digits = normalizeVietnamPhone(phone);
  const canReveal =
    options.isOwner ||
    Boolean(options.showPhonePublic) ||
    Boolean(options.hasActiveTransaction);

  if (canReveal) {
    return {
      text: formatVietnamPhone(digits),
      canCall: !options.isOwner && digits.length >= 10,
      rawDigits: digits,
    };
  }

  if (digits.length === 10) {
    return {
      text: `${digits.slice(0, 4)} *** ${digits.slice(7)}`,
      canCall: false,
      rawDigits: '',
    };
  }

  return { text: 'Đã ẩn số điện thoại', canCall: false, rawDigits: '' };
};

export const updateUserProfile = async (
  uid: string,
  input: UpdateProfileInput
): Promise<User> => {
  const userRef = doc(db, 'users', uid);
  const currentSnap = await getDoc(userRef);

  if (!currentSnap.exists()) {
    throw new Error('Không tìm thấy hồ sơ người dùng trên hệ thống.');
  }

  const existingUser = currentSnap.data() as User;
  const finalName = (input.displayName ?? existingUser.displayName ?? '').trim();
  const finalPhone = normalizeVietnamPhone(
    input.phone ?? existingUser.phone ?? ''
  );
  const trimmedUniversity = input.university.trim();
  const trimmedBio = input.bio.trim().slice(0, 160);

  if (finalName.length < 2) {
    throw new Error('Họ và tên cần ít nhất 2 ký tự.');
  }

  if (!isValidVietnamPhone(finalPhone)) {
    throw new Error('Số điện thoại không hợp lệ (cần đúng 10 số Việt Nam).');
  }

  if (!trimmedUniversity) {
    throw new Error('Vui lòng chọn hoặc nhập trường / khu vực của bạn.');
  }

  let finalAvatarUrl =
    input.avatarUri !== undefined ? input.avatarUri : existingUser.avatarUrl ?? null;

  if (
    finalAvatarUrl &&
    !finalAvatarUrl.startsWith('http://') &&
    !finalAvatarUrl.startsWith('https://')
  ) {
    finalAvatarUrl = await uploadImage(finalAvatarUrl, 'avatars', uid);
  }

  const payload: Record<string, any> = {
    displayName: finalName,
    phone: finalPhone,
    university: trimmedUniversity,
    bio: trimmedBio,
    showPhonePublic: input.showPhonePublic,
    avatarUrl: finalAvatarUrl,
    updatedAt: Date.now(),
  };

  if (input.markCompleted) {
    payload.profileCompleted = true;
  }

  await updateDoc(userRef, payload);

  const updatedSnap = await getDoc(userRef);
  const updatedData = updatedSnap.data() as User;
  return { ...updatedData, uid: updatedData.uid || uid };
};
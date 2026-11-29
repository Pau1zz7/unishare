import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from '../../../lib/firebase/config';
import { User, RegisterInput } from '../../../types';
import {
  isValidVietnamPhone,
  normalizeVietnamPhone,
} from '../../profile/services/profileService';

export const getFirebaseErrorMessage = (errorCode: string): string => {
  switch (errorCode) {
    case 'auth/email-already-in-use':
      return 'Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.';
    case 'auth/invalid-email':
      return 'Địa chỉ email không hợp lệ.';
    case 'auth/weak-password':
      return 'Mật khẩu quá yếu, vui lòng nhập từ 6 ký tự trở lên.';
    case 'auth/user-not-found':
      return 'Tài khoản không tồn tại trên hệ thống.';
    case 'auth/wrong-password':
      return 'Mật khẩu không chính xác. Vui lòng kiểm tra lại.';
    case 'auth/invalid-credential':
      return 'Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.';
    case 'auth/too-many-requests':
      return 'Tài khoản tạm thời bị khóa do nhập sai quá nhiều lần. Vui lòng thử lại sau.';
    case 'auth/network-request-failed':
      return 'Lỗi kết nối mạng. Vui lòng kiểm tra Internet.';
    default:
      return 'Đã có lỗi xảy ra. Vui lòng thử lại sau.';
  }
};

export const register = async (input: RegisterInput): Promise<User> => {
  const normalizedEmail = input.email.trim().toLowerCase();
  const trimmedName = input.displayName.trim();
  const normalizedPhone = normalizeVietnamPhone(input.phone);

  if (!normalizedEmail.endsWith('.edu.vn')) {
    throw new Error('Vui lòng sử dụng email sinh viên (.edu.vn).');
  }

  if (trimmedName.length < 2) {
    throw new Error('Vui lòng nhập họ và tên hợp lệ.');
  }

  if (!isValidVietnamPhone(normalizedPhone)) {
    throw new Error('Số điện thoại không hợp lệ (cần đúng 10 số Việt Nam).');
  }

  const userCredential = await createUserWithEmailAndPassword(
    auth,
    normalizedEmail,
    input.password
  );
  const uid = userCredential.user.uid;

  await sendEmailVerification(userCredential.user);

  const newUser: User = {
    uid,
    email: normalizedEmail,
    displayName: trimmedName,
    phone: normalizedPhone,
    avatarUrl: null,
    bio: '',
    university: '',
    showPhonePublic: false,
    profileCompleted: false,
    role: 'user',
    status: 'active',
    trustScore: 0,
    totalReviews: 0,
    createdAt: Date.now(),
  };

  await setDoc(doc(db, 'users', uid), newUser);

  await signOut(auth);

  return newUser;
};

export const login = async (email: string, password: string): Promise<User> => {
  const normalizedEmail = email.trim().toLowerCase();
  const userCredential = await signInWithEmailAndPassword(
    auth,
    normalizedEmail,
    password
  );

  if (!userCredential.user.emailVerified) {
    await signOut(auth);
    throw new Error('Vui lòng kiểm tra hộp thư email để kích hoạt tài khoản.');
  }

  const uid = userCredential.user.uid;
  const userDoc = await getDoc(doc(db, 'users', uid));

  if (!userDoc.exists()) {
    throw new Error('Không tìm thấy dữ liệu người dùng trên hệ thống.');
  }

  const userData = userDoc.data() as User;

  if (userData.status === 'banned') {
    await signOut(auth);
    throw new Error('Tài khoản của bạn đã bị khóa do vi phạm.');
  }

  return { ...userData, uid: userData.uid || uid };
};

export const logout = async (): Promise<void> => {
  await signOut(auth);
};

export const sendPasswordReset = async (email: string): Promise<void> => {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
};
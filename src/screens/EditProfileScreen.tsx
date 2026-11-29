import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Alert,
  ActivityIndicator,
  Switch,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../store/useAuthStore';
import {
  formatVietnamPhone,
  isValidVietnamPhone,
  normalizeVietnamPhone,
  updateUserProfile,
} from '../features/profile/services/profileService';
import {
  colors,
  typography,
  spacing,
  borderRadius,
  shadows,
} from '../theme/tokens';

const CAMPUS_SUGGESTIONS = [
  'ĐH Công nghệ Thông tin (UIT)',
  'KTX Khu B • ĐHQG TP.HCM',
  'KTX Khu A • ĐHQG TP.HCM',
  'ĐH Khoa học Tự nhiên (HCMUS)',
  'ĐH Bách Khoa (HCMUT)',
  'ĐH Kinh tế - Luật (UEL)',
];

const MAX_BIO_LENGTH = 160;

export default function EditProfileScreen({ route, navigation }: any) {
  const mode: 'setup' | 'edit' =
    route?.params?.mode === 'setup' ? 'setup' : 'edit';
  const isSetupMode = mode === 'setup';

  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const hasRegisteredName = (user?.displayName || '').trim().length >= 2;
  const hasRegisteredPhone = isValidVietnamPhone(user?.phone || '');
  const showNameInput = !isSetupMode || !hasRegisteredName;
  const showPhoneInput = !isSetupMode || !hasRegisteredPhone;

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [showPhonePublic, setShowPhonePublic] = useState(
    Boolean(user?.showPhonePublic)
  );
  const [avatarUri, setAvatarUri] = useState<string | null>(
    user?.avatarUrl ?? null
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isSetupMode) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => true
    );
    return () => subscription.remove();
  }, [isSetupMode]);

  const handlePickAvatar = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Chưa cấp quyền thư viện ảnh',
        'Vui lòng cho phép ứng dụng truy cập thư viện ảnh để đổi ảnh đại diện.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.75,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setAvatarUri(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!user?.uid) {
      Alert.alert('Lỗi phiên đăng nhập', 'Vui lòng đăng nhập lại.');
      navigation.replace('Login');
      return;
    }

    const effectiveName = showNameInput ? displayName : user.displayName || '';
    const effectivePhone = showPhoneInput ? phone : user.phone || '';

    if (effectiveName.trim().length < 2) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập họ và tên đầy đủ.');
      return;
    }

    if (!isValidVietnamPhone(effectivePhone)) {
      Alert.alert(
        'Số điện thoại chưa đúng',
        'Vui lòng nhập số điện thoại di động Việt Nam gồm 10 chữ số (VD: 0912345678).'
      );
      return;
    }

    if (!university.trim()) {
      Alert.alert(
        'Thiếu khu vực / trường',
        'Vui lòng chọn hoặc nhập trường đại học / KTX bạn đang ở.'
      );
      return;
    }

    setSaving(true);
    try {
      const updatedUser = await updateUserProfile(user.uid, {
        displayName: showNameInput ? displayName : undefined,
        phone: showPhoneInput ? phone : undefined,
        university,
        bio,
        showPhonePublic,
        avatarUri,
        markCompleted: true,
      });

      setUser(updatedUser);

      if (isSetupMode) {
        Alert.alert(
          'Hoàn tất hồ sơ',
          'Chào mừng bạn đến với cộng đồng UniShare!',
          [{ text: 'Bắt đầu ngay', onPress: () => navigation.replace('MainTab') }]
        );
      } else {
        Alert.alert('Đã lưu thay đổi', 'Hồ sơ của bạn đã được cập nhật.', [
          { text: 'Xong', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (err: any) {
      Alert.alert(
        'Không thể lưu hồ sơ',
        err?.message || 'Đã có lỗi xảy ra khi cập nhật hồ sơ.'
      );
    } finally {
      setSaving(false);
    }
  };

  const phoneForPreview = showPhoneInput ? phone : user?.phone || '';
  const normalizedPreview = normalizeVietnamPhone(phoneForPreview);
  const previewPhone = isValidVietnamPhone(normalizedPreview)
    ? showPhonePublic
      ? formatVietnamPhone(normalizedPreview)
      : `${normalizedPreview.slice(0, 4)} *** ${normalizedPreview.slice(7)}`
    : 'Chưa hợp lệ';

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        {isSetupMode ? (
          <View style={styles.headerPlaceholder} />
        ) : (
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            disabled={saving}
          >
            <Feather
              name="arrow-left"
              size={22}
              color={colors.neutral.textPrimary}
            />
          </TouchableOpacity>
        )}

        <Text style={styles.headerTitle}>
          {isSetupMode ? 'Hoàn thiện hồ sơ sinh viên' : 'Chỉnh sửa hồ sơ'}
        </Text>

        <View style={styles.headerPlaceholder} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {isSetupMode && (
            <View style={styles.setupBanner}>
              <Feather name="shield" size={18} color={colors.primary[600]} />
              <Text style={styles.setupBannerText}>
                Chỉ cần bổ sung trường / khu vực và ảnh đại diện (tùy chọn). Tên và SĐT bạn đã đăng ký được tự động giữ nguyên.
              </Text>
            </View>
          )}

          <View style={styles.avatarSection}>
            <TouchableOpacity
              style={styles.avatarWrapper}
              onPress={handlePickAvatar}
              activeOpacity={0.8}
              disabled={saving}
            >
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitial}>
                    {(displayName || user?.displayName || user?.email || 'U')
                      .trim()
                      .charAt(0)
                      .toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={styles.cameraBadge}>
                <Feather name="camera" size={14} color="#FFFFFF" />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handlePickAvatar}
              disabled={saving}
              style={styles.changeAvatarBtn}
            >
              <Text style={styles.changeAvatarText}>
                {avatarUri ? 'Đổi ảnh đại diện' : 'Thêm ảnh đại diện'}
              </Text>
            </TouchableOpacity>

            {avatarUri && (
              <TouchableOpacity
                onPress={() => setAvatarUri(null)}
                disabled={saving}
              >
                <Text style={styles.removeAvatarText}>Gỡ ảnh hiện tại</Text>
              </TouchableOpacity>
            )}
          </View>

          {isSetupMode && hasRegisteredName && hasRegisteredPhone && (
            <View style={styles.summaryCard}>
              <Text style={styles.summaryHeader}>Thông tin đã đăng ký</Text>
              <View style={styles.summaryRow}>
                <Feather name="user" size={14} color={colors.primary[600]} />
                <Text style={styles.summaryValue}>{user?.displayName}</Text>
              </View>
              <View style={styles.summaryRow}>
                <Feather name="phone" size={14} color={colors.primary[600]} />
                <Text style={styles.summaryValue}>
                  {formatVietnamPhone(user?.phone)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Feather name="mail" size={14} color={colors.primary[600]} />
                <Text style={styles.summaryValue}>{user?.email}</Text>
              </View>
            </View>
          )}

          <View style={styles.card}>
            {showNameInput && (
              <>
                <Text style={styles.label}>
                  Họ và tên <Text style={styles.required}>*</Text>
                </Text>
                <View style={styles.inputRow}>
                  <Feather
                    name="user"
                    size={18}
                    color={colors.neutral.textMuted}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="VD: Nguyễn Hoàng Phúc"
                    placeholderTextColor={colors.neutral.textMuted}
                    value={displayName}
                    onChangeText={setDisplayName}
                    maxLength={60}
                  />
                </View>
              </>
            )}

            {showPhoneInput && (
              <>
                <Text style={styles.label}>
                  Số điện thoại liên hệ <Text style={styles.required}>*</Text>
                </Text>
                <View style={styles.inputRow}>
                  <Feather
                    name="phone"
                    size={18}
                    color={colors.neutral.textMuted}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="VD: 0912345678"
                    placeholderTextColor={colors.neutral.textMuted}
                    value={phone}
                    onChangeText={setPhone}
                    keyboardType="phone-pad"
                    maxLength={15}
                  />
                </View>
              </>
            )}

            <View style={styles.privacyBox}>
              <View style={{ flex: 1, marginRight: spacing[3] }}>
                <Text style={styles.privacyTitle}>
                  Hiển thị SĐT công khai trên hồ sơ
                </Text>
                <Text style={styles.privacySub}>
                  {showPhonePublic
                    ? `Sinh viên khác sẽ thấy: ${previewPhone}`
                    : `Người lạ chỉ thấy: ${previewPhone}. Chỉ hiện đủ khi nhận việc chung.`}
                </Text>
              </View>
              <Switch
                value={showPhonePublic}
                onValueChange={setShowPhonePublic}
                trackColor={{
                  false: colors.neutral.border,
                  true: colors.primary[200],
                }}
                thumbColor={
                  showPhonePublic ? colors.primary[600] : colors.neutral.surface
                }
              />
            </View>

            <Text style={styles.label}>
              Trường / Khu vực sinh sống <Text style={styles.required}>*</Text>
            </Text>
            <View style={styles.inputRow}>
              <Feather
                name="map-pin"
                size={18}
                color={colors.neutral.textMuted}
              />
              <TextInput
                style={styles.input}
                placeholder="Chọn nhanh bên dưới hoặc tự nhập"
                placeholderTextColor={colors.neutral.textMuted}
                value={university}
                onChangeText={setUniversity}
                maxLength={80}
              />
            </View>

            <View style={styles.chipsWrap}>
              {CAMPUS_SUGGESTIONS.map((item) => {
                const active = university === item;
                return (
                  <TouchableOpacity
                    key={item}
                    style={[styles.chip, active && styles.chipActive]}
                    onPress={() => setUniversity(item)}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        active && styles.chipTextActive,
                      ]}
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.labelRow}>
              <Text style={styles.label}>Giới thiệu ngắn (Bio)</Text>
              <Text style={styles.charCount}>
                {bio.length}/{MAX_BIO_LENGTH}
              </Text>
            </View>
            <TextInput
              style={styles.bioInput}
              placeholder="VD: SV K19 UIT • Hay đi tuyến UIT – KTX Khu B tầm 17h, nhận mua hộ đồ ăn và lấy hàng Shopee."
              placeholderTextColor={colors.neutral.textMuted}
              value={bio}
              onChangeText={(text) => setBio(text.slice(0, MAX_BIO_LENGTH))}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>
        </ScrollView>

        <View style={styles.bottomBar}>
          <TouchableOpacity
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator
                size="small"
                color="#FFFFFF"
                style={{ marginRight: 8 }}
              />
            ) : (
              <Feather
                name="check"
                size={18}
                color="#FFFFFF"
                style={{ marginRight: 6 }}
              />
            )}
            <Text style={styles.saveBtnText}>
              {saving
                ? 'Đang lưu hồ sơ...'
                : isSetupMode
                ? 'Hoàn tất & Vào ứng dụng'
                : 'Lưu thay đổi'}
            </Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.neutral.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    backgroundColor: colors.neutral.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.neutral.border,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.neutral.background,
  },
  headerPlaceholder: {
    width: 38,
    height: 38,
  },
  headerTitle: {
    fontSize: typography.fontSize.base,
    fontWeight: typography.fontWeight.bold,
    color: colors.neutral.textPrimary,
  },
  scrollContent: {
    padding: spacing[4],
    paddingBottom: 110,
    gap: spacing[3],
  },
  setupBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.primary[50],
    borderWidth: 1,
    borderColor: colors.primary[200],
    borderRadius: borderRadius.lg,
    padding: spacing[3],
    gap: spacing[2],
  },
  setupBannerText: {
    flex: 1,
    fontSize: typography.fontSize.xs,
    color: colors.primary[800],
    lineHeight: 18,
  },
  avatarSection: {
    alignItems: 'center',
    paddingVertical: spacing[2],
  },
  avatarWrapper: {
    position: 'relative',
  },
  avatarImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    borderColor: colors.neutral.surface,
  },
  avatarFallback: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.primary[100],
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: colors.neutral.surface,
  },
  avatarInitial: {
    fontSize: 34,
    fontWeight: typography.fontWeight.bold,
    color: colors.primary[700],
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary[600],
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.neutral.surface,
  },
  changeAvatarBtn: {
    marginTop: spacing[2],
    paddingVertical: 4,
  },
  changeAvatarText: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.semibold,
    color: colors.primary[600],
  },
  removeAvatarText: {
    fontSize: typography.fontSize.xs,
    color: colors.semantic.danger.DEFAULT,
    marginTop: 2,
  },
  summaryCard: {
    backgroundColor: colors.neutral.surface,
    borderRadius: borderRadius.xl,
    padding: spacing[4],
    borderWidth: 1,
    borderColor: colors.neutral.border,
    gap: spacing[2],
  },
  summaryHeader: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.bold,
    color: colors.neutral.textMuted,
    marginBottom: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  summaryValue: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.medium,
    color: colors.neutral.textPrimary,
  },
  card: {
    backgroundColor: colors.neutral.surface,
    borderRadius: borderRadius.xl,
    padding: spacing[4],
    borderWidth: 1,
    borderColor: colors.neutral.border,
    ...shadows.sm,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing[3],
  },
  label: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.bold,
    color: colors.neutral.textPrimary,
    marginTop: spacing[3],
    marginBottom: spacing[2],
  },
  required: {
    color: colors.semantic.danger.DEFAULT,
  },
  charCount: {
    fontSize: 11,
    color: colors.neutral.textMuted,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.neutral.background,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    paddingHorizontal: spacing[3],
    height: 46,
    gap: spacing[2],
  },
  input: {
    flex: 1,
    fontSize: typography.fontSize.sm,
    color: colors.neutral.textPrimary,
  },
  privacyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.neutral.background,
    borderRadius: borderRadius.lg,
    padding: spacing[3],
    marginTop: spacing[2],
    borderWidth: 1,
    borderColor: colors.neutral.border,
  },
  privacyTitle: {
    fontSize: typography.fontSize.xs,
    fontWeight: typography.fontWeight.semibold,
    color: colors.neutral.textPrimary,
  },
  privacySub: {
    fontSize: 11,
    color: colors.neutral.textMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
    marginTop: spacing[2],
  },
  chip: {
    paddingHorizontal: spacing[3],
    paddingVertical: 6,
    borderRadius: borderRadius.full,
    backgroundColor: colors.neutral.background,
    borderWidth: 1,
    borderColor: colors.neutral.border,
  },
  chipActive: {
    backgroundColor: colors.primary[50],
    borderColor: colors.primary[600],
  },
  chipText: {
    fontSize: 11,
    color: colors.neutral.textSecondary,
    fontWeight: typography.fontWeight.medium,
  },
  chipTextActive: {
    color: colors.primary[700],
    fontWeight: typography.fontWeight.bold,
  },
  bioInput: {
    backgroundColor: colors.neutral.background,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.neutral.border,
    padding: spacing[3],
    minHeight: 96,
    fontSize: typography.fontSize.sm,
    color: colors.neutral.textPrimary,
    lineHeight: 20,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.neutral.surface,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderTopWidth: 1,
    borderTopColor: colors.neutral.border,
    ...shadows.bottomSheet,
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary[600],
    paddingVertical: 14,
    borderRadius: borderRadius.xl,
  },
  saveBtnDisabled: {
    opacity: 0.7,
  },
  saveBtnText: {
    fontSize: typography.fontSize.sm,
    fontWeight: typography.fontWeight.bold,
    color: '#FFFFFF',
  },
});
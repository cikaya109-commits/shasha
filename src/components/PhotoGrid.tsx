import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { Body, ErrorText, SwitchRow } from '@/components/ui';
import {
  deletePhoto,
  listMyPhotos,
  mainPhotoNotice,
  MAX_PHOTOS,
  moveToFront,
  pickPhoto,
  setPhotoOrder,
  uploadPhoto,
  type MyPhoto,
  type PhotoError,
} from '@/lib/photos';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

/** Bis zu 6 eigene Fotos: hinzufügen, Hauptfoto wählen, löschen, unscharfe Vorschau. */
export function PhotoGrid({ onCountChange }: { onCountChange?: (count: number) => void }) {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const [photos, setPhotos] = useState<MyPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<PhotoError | 'saveFailed' | null>(null);

  const reload = useCallback(async () => {
    const list = await listMyPhotos();
    setPhotos(list);
    onCountChange?.(list.length);
    setLoading(false);
  }, [onCountChange]);

  useEffect(() => {
    reload();
  }, [reload]);

  async function add() {
    setError(null);
    const picked = await pickPhoto();
    if (!picked) return;
    if (!picked.ok) {
      setError(picked.error);
      return;
    }
    setUploading(true);
    const res = await uploadPhoto(picked.bytes);
    if (!res.ok) setError(res.error);
    await reload();
    setUploading(false);
  }

  async function remove(id: string) {
    setConfirmId(null);
    setBusyId(id);
    if (!(await deletePhoto(id))) setError('saveFailed');
    await reload();
    setBusyId(null);
  }

  async function makeMain(id: string) {
    setBusyId(id);
    setError(null);
    const res = await setPhotoOrder(moveToFront(photos.map((p) => p.id), id));
    if (!res.ok) setError(res.error === 'unknown' || res.error === 'network' ? 'saveFailed' : res.error);
    await reload();
    setBusyId(null);
  }

  const slots = Array.from({ length: MAX_PHOTOS }, (_, i) => photos[i] ?? null);
  const firstEmpty = photos.length;
  const notice = mainPhotoNotice(photos);

  return (
    <View style={styles.root}>
      <Body muted style={styles.hint}>{t('photos.hint')}</Body>

      <View style={styles.grid}>
        {slots.map((photo, i) => {
          if (!photo) {
            const isNext = i === firstEmpty;
            return (
              <Pressable
                key={`empty-${i}`}
                accessibilityRole="button"
                accessibilityLabel={t('photos.add')}
                disabled={!isNext || uploading || loading}
                onPress={add}
                style={[styles.slot, styles.empty, { borderColor: isNext ? app.accent : app.border, backgroundColor: app.surface }]}
              >
                {isNext && uploading ? (
                  <ActivityIndicator color={app.accent} />
                ) : (
                  <Text style={[styles.plus, { color: isNext ? app.accent : app.border }]}>+</Text>
                )}
              </Pressable>
            );
          }
          const uri = preview ? photo.blurUrl : photo.fullUrl;
          const busy = busyId === photo.id;
          return (
            <View key={photo.id} style={styles.slot}>
              {uri ? <Image source={{ uri }} style={styles.img} accessibilityIgnoresInvertColors /> : <View style={[styles.img, { backgroundColor: app.border }]} />}
              {i === 0 ? (
                <View style={[styles.mainBadge, { backgroundColor: app.accent }]}>
                  <Text style={styles.mainText}>{t('photos.main')}</Text>
                </View>
              ) : null}
              {photo.status !== 'approved' ? (
                <View style={[styles.statusBadge, i === 0 && styles.statusBelowMain, { backgroundColor: photo.status === 'rejected' ? brand.red : 'rgba(27,42,65,0.75)' }]}>
                  <Text style={styles.mainText}>{t(photo.status === 'rejected' ? 'photos.rejected' : 'photos.pending')}</Text>
                </View>
              ) : null}
              {busy ? (
                <View style={styles.overlay}>
                  <ActivityIndicator color="#FFFFFF" />
                </View>
              ) : (
                <View style={styles.actions}>
                  {i > 0 ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={t('photos.makeMain')} hitSlop={6} onPress={() => makeMain(photo.id)} style={styles.action}>
                      <Text style={styles.actionText}>★</Text>
                    </Pressable>
                  ) : (
                    <View />
                  )}
                  {confirmId === photo.id ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={t('photos.confirmDelete')} onPress={() => remove(photo.id)} style={[styles.action, styles.confirm]}>
                      <Text style={[styles.actionText, { fontSize: 12 }]}>{t('photos.confirmDelete')}</Text>
                    </Pressable>
                  ) : (
                    <Pressable accessibilityRole="button" accessibilityLabel={t('photos.delete')} hitSlop={6} onPress={() => setConfirmId(photo.id)} style={styles.action}>
                      <Text style={styles.actionText}>✕</Text>
                    </Pressable>
                  )}
                </View>
              )}
            </View>
          );
        })}
      </View>

      {photos.length > 0 ? (
        <SwitchRow title={t('photos.preview')} hint={t('photos.previewHint')} value={preview} onChange={setPreview} />
      ) : null}

      {notice ? <Body muted style={styles.hint}>{t(notice === 'pending' ? 'photos.mainPending' : 'photos.mainRejected')}</Body> : null}

      <ErrorText>{error ? t(`photos.errors.${error}`) : null}</ErrorText>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 16 },
  hint: { fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  slot: { width: '31%', aspectRatio: 3 / 4, borderRadius: 14, overflow: 'hidden' },
  empty: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  plus: { fontSize: 32, lineHeight: 36, fontFamily: fonts.body },
  img: { width: '100%', height: '100%' },
  mainBadge: { position: 'absolute', top: 6, left: 6, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusBadge: { position: 'absolute', top: 6, left: 6, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  statusBelowMain: { top: 32 },
  mainText: { color: '#FFFFFF', fontFamily: fonts.bodySemiBold, fontSize: 11 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center' },
  actions: { position: 'absolute', bottom: 6, left: 6, right: 6, flexDirection: 'row', justifyContent: 'space-between' },
  action: { minWidth: 30, height: 30, borderRadius: 999, backgroundColor: 'rgba(27,42,65,0.75)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  confirm: { backgroundColor: brand.red },
  actionText: { color: '#FFFFFF', fontFamily: fonts.bodySemiBold, fontSize: 14 },
});

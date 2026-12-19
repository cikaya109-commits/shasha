import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/AppText';
import { useTranslation } from 'react-i18next';

import { ContactWarning, ErrorText, LinkButton, PrimaryButton, TextArea } from '@/components/ui';
import { isRTL, type Language } from '@/i18n/languages';
import { formatDay } from '@/lib/account';
import { useAuth } from '@/lib/auth';
import { hasContact } from '@/lib/contact';
import { syncPlan } from '@/lib/gold';
import { amountOfProduct, canSendNote, loadNoteStatus, NOTE_MAX, noteLengthOk, sendInterestWithNote, type NoteAmount, type NoteError, type NoteStatus } from '@/lib/notes';
import { buy, loadOfferingPackages, STORE_AVAILABLE, type StorePackage } from '@/lib/purchases';
import { useTheme } from '@/theme/ThemeContext';
import { brand, fonts } from '@/theme/tokens';

type Offer = { amount: NoteAmount; pkg: StorePackage };

/**
 * Interesse mit Nachricht: Satz schreiben und senden. Ohne Gold-Nachricht und ohne Guthaben:
 * 1 oder 3 Nachrichten kaufen (Einmalkauf). Guthaben schreibt nur der Server gut.
 */
export function NoteDialog({
  visible,
  to,
  name,
  onClose,
  onSent,
}: {
  visible: boolean;
  to: string;
  name: string;
  onClose: () => void;
  onSent: (matched: boolean) => void;
}) {
  const { t, i18n } = useTranslation();
  const { theme } = useTheme();
  const app = theme.app;
  const lang = i18n.language;
  const rtl = isRTL(lang as Language);
  const { profile } = useAuth();
  const [status, setStatus] = useState<NoteStatus | null>(null);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState<'send' | 'buy' | null>(null);
  const [error, setError] = useState<NoteError | 'buy_error' | 'buy_pending' | 'buy_waiting' | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setStatus(null);
    loadNoteStatus().then(setStatus);
    if (STORE_AVAILABLE && Platform.OS !== 'web' && profile) {
      loadOfferingPackages(profile.id, 'note').then((pk) => {
        const list: Offer[] = [];
        for (const p of pk ?? []) {
          const a = amountOfProduct(p.product.identifier);
          if (a) list.push({ amount: a, pkg: p });
        }
        setOffers(list.sort((x, y) => x.amount - y.amount));
      });
    } else setOffers([]);
  }, [visible, profile]);

  const close = () => {
    if (busy) return;
    onClose();
  };

  const send = async () => {
    if (busy || !noteLengthOk(text) || hasContact(text)) return;
    setBusy('send');
    setError(null);
    const res = await sendInterestWithNote(to, text);
    setBusy(null);
    if (res.ok) {
      setText('');
      onSent(res.matched);
      return;
    }
    setError(res.error);
    if (res.error === 'no_credits') loadNoteStatus().then(setStatus);
  };

  const purchase = async (o: Offer) => {
    if (busy || !profile) return;
    setBusy('buy');
    setError(null);
    const before = status?.credits ?? 0;
    const res = await buy(profile.id, o.pkg);
    if (res === 'ok') {
      // Server nachschauen lassen, bis das Guthaben da ist (höchstens ~15 s)
      let fresh: NoteStatus | null = null;
      for (let i = 0; i < 5; i++) {
        await syncPlan();
        fresh = await loadNoteStatus();
        if (fresh && fresh.credits > before) break;
        await new Promise((r) => setTimeout(r, 3000));
      }
      if (fresh) setStatus(fresh);
      if (!fresh || fresh.credits <= before) setError('buy_waiting');
    } else if (res === 'pending') setError('buy_pending');
    else if (res === 'error') setError('buy_error');
    setBusy(null);
  };

  const ready = canSendNote(status);
  const contact = hasContact(text);
  const statusText = !status
    ? null
    : status.gold_free
      ? t('note.goldFree')
      : status.credits > 0
        ? t('note.credits', { n: status.credits })
        : status.next_free_at
          ? t('note.goldNext', { date: formatDay(new Date(status.next_free_at), lang) })
          : t('note.noCredits');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: app.surface, direction: rtl ? 'rtl' : 'ltr' }]} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={[styles.title, { color: app.text }]}>{t('note.title', { name })}</Text>
          <Text style={[styles.small, { color: app.textMuted, textAlign: rtl ? 'right' : 'left' }]}>{t('note.intro', { name })}</Text>

          {status === null ? <ActivityIndicator color={app.accent} /> : null}
          {status && !status.enabled ? <ErrorText>{t('note.errors.note_off')}</ErrorText> : null}

          {status?.enabled ? (
            <>
              <TextArea value={text} onChangeText={setText} max={NOTE_MAX} label={t('note.label')} placeholder={t('note.placeholder')} />
              {contact ? <ContactWarning text={t('note.errors.note_contact')} /> : null}
              {statusText ? <Text style={[styles.small, { color: ready ? '#1F6B3A' : app.textMuted, textAlign: rtl ? 'right' : 'left' }]}>{statusText}</Text> : null}

              {ready ? (
                <PrimaryButton label={t('note.send')} onPress={send} loading={busy === 'send'} disabled={!noteLengthOk(text) || contact || !!busy} />
              ) : offers === null ? (
                <ActivityIndicator color={app.accent} />
              ) : offers.length ? (
                <View style={{ gap: 8 }}>
                  {offers.map((o) => (
                    <Pressable
                      key={o.amount}
                      accessibilityRole="button"
                      disabled={!!busy}
                      onPress={() => purchase(o)}
                      style={({ pressed }) => [styles.offer, { borderColor: brand.gold, opacity: pressed || busy ? 0.6 : 1 }]}
                    >
                      <Text style={[styles.offerText, { color: app.text, flex: 1, textAlign: rtl ? 'right' : 'left' }]}>{t(o.amount === 1 ? 'note.buy1' : 'note.buy3')}</Text>
                      {busy === 'buy' ? <ActivityIndicator color={app.text} /> : <Text style={[styles.offerText, { color: app.text }]}>{o.pkg.product.priceString}</Text>}
                    </Pressable>
                  ))}
                  <Text style={[styles.tiny, { color: app.textMuted, textAlign: rtl ? 'right' : 'left' }]}>{t('note.buyHint')}</Text>
                </View>
              ) : (
                <>
                  <PrimaryButton label={t('gold.soonButton')} onPress={() => undefined} disabled />
                  <Text style={[styles.tiny, { color: app.textMuted, textAlign: rtl ? 'right' : 'left' }]}>{t('note.prices')}</Text>
                </>
              )}
            </>
          ) : null}

          {error ? <ErrorText>{t(`note.errors.${error}`)}</ErrorText> : null}
          <LinkButton label={t('note.cancel')} onPress={close} disabled={!!busy} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  dialog: { borderRadius: 20, padding: 20, gap: 12, width: '100%', maxWidth: 440 },
  title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28, textAlign: 'center' },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  tiny: { fontFamily: fonts.body, fontSize: 12, lineHeight: 17 },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 14 },
  offerText: { fontFamily: fonts.bodySemiBold, fontSize: 16 },
});

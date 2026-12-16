import { callPermissionsGranted, neededCallPermissions } from '@/lib/callPermissions';

describe('Mikrofon/Kamera für Anrufe', () => {
  it('iPhone und Web: nichts zu fragen (das iPhone fragt selbst)', () => {
    expect(neededCallPermissions('ios', true)).toEqual([]);
    expect(neededCallPermissions('web', false)).toEqual([]);
  });

  it('Android: Sprachanruf braucht nur das Mikrofon, Video auch die Kamera', () => {
    expect(neededCallPermissions('android', false)).toEqual(['android.permission.RECORD_AUDIO']);
    expect(neededCallPermissions('android', true)).toEqual(['android.permission.RECORD_AUDIO', 'android.permission.CAMERA']);
  });

  it('fehlt eine Erlaubnis, gibt es keinen Anruf', () => {
    const video = neededCallPermissions('android', true);
    expect(callPermissionsGranted(video, { 'android.permission.RECORD_AUDIO': 'granted', 'android.permission.CAMERA': 'granted' })).toBe(true);
    expect(callPermissionsGranted(video, { 'android.permission.RECORD_AUDIO': 'granted', 'android.permission.CAMERA': 'denied' })).toBe(false);
    expect(callPermissionsGranted(video, { 'android.permission.RECORD_AUDIO': 'never_ask_again' })).toBe(false);
    expect(callPermissionsGranted([], {})).toBe(true);
  });
});

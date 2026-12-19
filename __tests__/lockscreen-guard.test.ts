/**
 * Android-Sicherheit: Die App darf nur während eines Anrufs über dem Sperrbildschirm erscheinen.
 */
const mockExitApp = jest.fn();
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, BackHandler: { exitApp: () => mockExitApp() } }));

type Mod = typeof import('../src/components/calls/lockscreenGuard.native');

function load(available: boolean, locked = false) {
  const native = { setLockscreenAllowed: jest.fn(), moveAppToBack: jest.fn(), isDeviceLocked: jest.fn(() => (available ? locked : null)) };
  let guard!: Mod;
  jest.isolateModules(() => {
    jest.doMock('../src/lib/callLockscreen', () => ({ ...native, lockscreenGuardAvailable: available }));
    guard = require('../src/components/calls/lockscreenGuard.native');
  });
  return { guard, native };
}

beforeEach(() => mockExitApp.mockClear());

describe('Sperrbildschirm nur während eines Anrufs', () => {
  it('Anruf klingelt → erlaubt; Anruf vorbei → wieder gesperrt', () => {
    const { guard, native } = load(true);
    guard.lockscreenCallStarted('ring:a');
    expect(native.setLockscreenAllowed).toHaveBeenLastCalledWith(true);
    guard.lockscreenCallEnded('ring:a');
    expect(native.setLockscreenAllowed).toHaveBeenLastCalledWith(false);
    expect(guard._liveCalls()).toBe(0);
  });

  it('solange der Anruf-Bildschirm noch offen ist, bleibt es erlaubt', () => {
    const { guard, native } = load(true);
    guard.lockscreenCallStarted('ring:a');
    guard.lockscreenCallStarted('screen:a');
    native.setLockscreenAllowed.mockClear();
    guard.lockscreenCallEnded('ring:a');
    expect(native.setLockscreenAllowed).not.toHaveBeenCalled();
    guard.lockscreenCallEnded('screen:a');
    expect(native.setLockscreenAllowed).toHaveBeenLastCalledWith(false);
  });

  it('Handy gesperrt → App verschwindet hinter den Sperrbildschirm (PIN nötig)', () => {
    const { guard, native } = load(true, true);
    guard.lockscreenCallStarted('screen:a');
    guard.lockscreenCallEnded('screen:a', true);
    expect(native.moveAppToBack).toHaveBeenCalled();
    expect(mockExitApp).not.toHaveBeenCalled();
  });

  it('Handy entsperrt → App bleibt offen', () => {
    const { guard, native } = load(true, false);
    guard.lockscreenCallStarted('screen:a');
    guard.lockscreenCallEnded('screen:a', true);
    expect(native.moveAppToBack).not.toHaveBeenCalled();
  });

  it('Bildschirm aus ohne Anruf → gesperrt; während eines Anrufs nicht', () => {
    const { guard, native } = load(true);
    guard.lockscreenClearIfIdle();
    expect(native.setLockscreenAllowed).toHaveBeenLastCalledWith(false);
    guard.lockscreenCallStarted('screen:a');
    native.setLockscreenAllowed.mockClear();
    guard.lockscreenClearIfIdle();
    expect(native.setLockscreenAllowed).not.toHaveBeenCalled();
  });

  it('älterer Build ohne Baustein: nach einem Anruf über die Handy-Anzeige schliesst sich die App', () => {
    const { guard } = load(false);
    guard.lockscreenCallStarted('screen:a');
    guard.lockscreenCallEnded('screen:a', true);
    expect(mockExitApp).toHaveBeenCalledTimes(1);
    // eigener Anruf (nicht über die Handy-Anzeige) → App bleibt offen
    guard.lockscreenCallStarted('screen:b');
    guard.lockscreenCallEnded('screen:b', false);
    expect(mockExitApp).toHaveBeenCalledTimes(1);
  });

  it('zweimal beenden zählt nur einmal', () => {
    const { guard } = load(false);
    guard.lockscreenCallStarted('screen:a');
    guard.lockscreenCallEnded('screen:a', true);
    guard.lockscreenCallEnded('screen:a', true);
    expect(mockExitApp).toHaveBeenCalledTimes(1);
  });
});

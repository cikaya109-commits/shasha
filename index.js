// Einstieg der App. Die Anruf-Einrichtung muss ausserhalb von React laufen,
// weil das iPhone die App bei einem Anruf auch nur im Hintergrund startet.
import 'expo-router/entry';
import { setupCallPush } from './src/components/calls/pushSetup';

setupCallPush();

import { useLocalSearchParams } from 'expo-router';

import { CallScreen } from '@/components/calls/CallScreen';

/** Anruf-Bildschirm. dir: 'out' = ich rufe an, 'in' = es klingelt bei mir */
export default function CallRoute() {
  const p = useLocalSearchParams<{ id: string; dir?: string; kind?: string; name?: string }>();
  return (
    <CallScreen
      callId={String(p.id ?? '')}
      incoming={p.dir === 'in'}
      kind={p.kind === 'video' ? 'video' : 'audio'}
      name={String(p.name ?? '')}
    />
  );
}

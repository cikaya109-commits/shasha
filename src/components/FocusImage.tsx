import { useEffect, useState } from 'react';
import { Image, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { focusCrop, type FaceSpan } from '@/lib/focusCrop';

/** Füllt den Rahmen wie «cover» (mittig); ist die Gesichtslage bekannt, bleibt der ganze Kopf im Bild. */
export function FocusImage({ uri, face = null }: { uri: string; face?: FaceSpan }) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [img, setImg] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    let alive = true;
    setImg(null);
    Image.getSize(
      uri,
      (width, height) => alive && setImg({ width, height }),
      () => {},
    );
    return () => {
      alive = false;
    };
  }, [uri]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox((b) => (b.width === width && b.height === height ? b : { width, height }));
  };

  const pos = img && box.width ? focusCrop(box, img, face) : null;
  return (
    <View style={styles.fill} onLayout={onLayout} pointerEvents="none">
      {pos ? (
        <Image source={{ uri }} style={{ position: 'absolute', ...pos }} accessibilityIgnoresInvertColors />
      ) : (
        <Image source={{ uri }} style={styles.fill} resizeMode="cover" accessibilityIgnoresInvertColors />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, overflow: 'hidden' },
});

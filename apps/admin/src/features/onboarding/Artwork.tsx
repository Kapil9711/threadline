import { useMemo } from 'react';
import { Image, StyleSheet } from 'react-native';
import { studioPhotos } from "../../ui/Brand";

const photographs = [
  studioPhotos.studio,
  studioPhotos.customers,
  studioPhotos.orders,
] as const;

export function Artwork({ step }: { step: number }) {
  const styles = useStyles();
  return (
    <Image
      source={photographs[step]}
      style={styles.image}
      resizeMode="cover"
      accessible={false}
    />
  );
}

function useStyles() {
  return useMemo(() => StyleSheet.create({
    image: { width: "100%", height: "100%" },
  }), []);
}

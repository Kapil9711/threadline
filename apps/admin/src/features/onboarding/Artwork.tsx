import { Image, StyleSheet } from 'react-native';

const photographs = [
  require('../../../assets/onboarding/welcome.jpg'),
  require('../../../assets/onboarding/customers.jpg'),
  require('../../../assets/onboarding/orders.jpg'),
] as const;

export function Artwork({ step }: { step: number }) {
  return (
    <Image
      source={photographs[step]}
      style={styles.photo}
      resizeMode="cover"
      accessible={false}
    />
  );
}

const styles = StyleSheet.create({ photo: { width: '100%', height: '100%' } });

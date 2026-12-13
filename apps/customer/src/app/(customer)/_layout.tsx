import { Redirect, Stack } from 'expo-router';
import { useCustomerAuth } from '../../features/auth/store';

/**
 * Auth-guarded stack layout for signed-in Sunrise Tailors customers.
 */
export default function CustomerGroupLayout() {
  const ready = useCustomerAuth((s) => s.ready);
  const session = useCustomerAuth((s) => s.session);

  if (ready && !session) {
    return <Redirect href="/login" />;
  }

  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right', animationDuration: 260 }} />;
}

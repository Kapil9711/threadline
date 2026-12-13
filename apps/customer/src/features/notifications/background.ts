import notifee, { EventType } from '@notifee/react-native';
import { getMessaging, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import { Platform } from 'react-native';
import { displayOrderNotification, type IncomingRemoteMessage } from './push';

if (Platform.OS !== 'web') {
  setBackgroundMessageHandler(getMessaging(), async (remoteMessage: IncomingRemoteMessage) => {
    await displayOrderNotification(remoteMessage);
  });

  notifee.onBackgroundEvent(async ({ type }) => {
    if (type === EventType.PRESS) {
      // Cold-start/foreground navigation is handled via getInitialNotification() and onForegroundEvent().
    }
  });
}

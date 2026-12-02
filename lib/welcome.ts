import AsyncStorage from '@react-native-async-storage/async-storage';

const STORE = 'adviento:welcomed';
export const wasWelcomed = () => AsyncStorage.getItem(STORE).then((v) => v === '1').catch(() => true);
export const markWelcomed = () => AsyncStorage.setItem(STORE, '1').catch(() => {});

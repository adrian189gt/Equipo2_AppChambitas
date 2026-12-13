/**
 * Configuracion dinamica de Expo: parte de app.json y le agrega la llave
 * del mapa de Android, para que ninguna llave quede escrita en el codigo.
 *
 * La llave NO lleva EXPO_PUBLIC_: solo se usa al armar el APK, nunca viaja
 * dentro del codigo JavaScript.
 *   - En la compu se lee del archivo .env
 *   - En los servidores de Expo se configura con:  npx eas-cli env:create
 */
module.exports = ({ config }) => {
  const llaveMapsAndroid = process.env.GOOGLE_MAPS_ANDROID_KEY;

  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      ...(llaveMapsAndroid ? [['react-native-maps', { androidGoogleMapsApiKey: llaveMapsAndroid }]] : []),
    ],
  };
};

import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * Aviso que funciona en celular Y en navegador.
 * Alert.alert de React Native no hace nada en web, asi que ahi usamos
 * el aviso del navegador y luego corremos el primer boton (ej. "Ver mi perfil").
 */
export function avisar(titulo: string, mensaje?: string, botones?: AlertButton[]) {
  if (Platform.OS === 'web') {
    window.alert(mensaje ? `${titulo}\n\n${mensaje}` : titulo);
    botones?.find((b) => b.style !== 'cancel')?.onPress?.();
    return;
  }
  Alert.alert(titulo, mensaje, botones);
}

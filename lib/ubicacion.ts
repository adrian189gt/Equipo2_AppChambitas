import { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import { CENTRO_OAXACA } from './mock';

/**
 * Da la ubicacion de la persona EN TIEMPO REAL: se queda escuchando el GPS
 * y se actualiza cuando se mueve. Si no da permiso, usa el centro de Oaxaca
 * y lo avisa (denegado): nunca bloqueamos la busqueda por falta de permiso.
 */
export function useUbicacion() {
  const [estado, setEstado] = useState({ origen: CENTRO_OAXACA, esReal: false, cargando: true, denegado: false });

  useEffect(() => {
    let suscripcion: Location.LocationSubscription | undefined;
    let vivo = true;

    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          if (vivo) setEstado((e) => ({ ...e, cargando: false, denegado: true }));
          return;
        }
        // Cada vez que la persona se mueve ~30 m, llega su nueva posicion.
        suscripcion = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 30, timeInterval: 5000 },
          ({ coords }) => {
            if (vivo) setEstado({ origen: { lat: coords.latitude, lng: coords.longitude }, esReal: true, cargando: false, denegado: false });
          },
        );
      } catch {
        if (vivo) setEstado((e) => ({ ...e, cargando: false, denegado: true }));
      }
    })();

    // Al salir de la pantalla dejamos de escuchar el GPS.
    return () => { vivo = false; suscripcion?.remove(); };
  }, []);

  return estado;
}

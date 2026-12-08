import React, { forwardRef } from 'react';
import { Platform, StyleProp, ViewStyle } from 'react-native';
import Constants from 'expo-constants';
import MapView, { MapViewProps, PROVIDER_GOOGLE } from 'react-native-maps';
import { NITE_MAP_STYLE } from '../../mapStyle';
import { COLORS } from '../../theme';

// Expo Go on iOS cannot load the Google Maps SDK; fall back to Apple Maps there.
// Production/dev builds use Google everywhere so the nite skin is identical.
const useGoogle = Platform.OS === 'android' || Constants.executionEnvironment !== 'storeClient';

type Props = MapViewProps & { style?: StyleProp<ViewStyle> };

/** react-native-maps with the nite dark skin applied. */
const NiteMap = forwardRef<MapView, Props>(function NiteMap(props, ref) {
  return (
    <MapView
      ref={ref}
      provider={useGoogle ? PROVIDER_GOOGLE : undefined}
      customMapStyle={NITE_MAP_STYLE}
      userInterfaceStyle="dark"
      showsUserLocation={false}
      showsCompass={false}
      showsMyLocationButton={false}
      showsPointsOfInterests={false}
      toolbarEnabled={false}
      rotateEnabled
      pitchEnabled={false}
      moveOnMarkerPress={false}
      mapPadding={{ top: 0, right: 0, bottom: 0, left: 0 }}
      {...props}
      style={[{ backgroundColor: COLORS.background }, props.style]}
    />
  );
});

export default NiteMap;

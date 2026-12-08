import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FeatureName, PlanFeatureName, RootStackParamList } from './types';
import { Mode } from '../components/ModeToggle';

type Nav = NativeStackNavigationProp<RootStackParamList>;

/**
 * Shared wiring for the Find/Plan shell so every feature screen navigates
 * identically. Each feature has its own route, so new screens drop in without
 * touching the shell.
 */
export function useShellNav() {
  const navigation = useNavigation<Nav>();

  return {
    onSelectFeature: (feature: FeatureName | PlanFeatureName) => navigation.navigate(feature),
    onChangeMode: (mode: Mode) => navigation.navigate(mode === 'plan' ? 'HomePlan' : 'HomeFind'),
    onCreate: () => navigation.navigate('CreateReel'),
    onSelectTab: (tab: string) => {
      if (tab === 'home') navigation.navigate('HomeFind');
      else if (tab === 'messages') navigation.navigate('Messages');
      else if (tab === 'reels') navigation.navigate('Reels');
      else if (tab === 'profile') navigation.navigate('Profile');
    },
  };
}

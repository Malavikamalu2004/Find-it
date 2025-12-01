import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from "expo-router";
import { ActivityIndicator, LogBox, View } from 'react-native';
import { AuthProvider } from "../contexts/AuthContext";

// Ignore deprecated SafeAreaView warning from expo-firebase-recaptcha
LogBox.ignoreLogs(['SafeAreaView has been deprecated']);

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#000" />
      </View>
    );
  }

  return (
    <AuthProvider>
      <Stack>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="splash" options={{ headerShown: false, title: 'Welcome' }} />
        <Stack.Screen name="signin" options={{ headerShown: false, title: 'Sign In' }} />
        <Stack.Screen name="signup" options={{ headerShown: false, title: 'Sign Up' }} />
        <Stack.Screen name="home" options={{ headerShown: false, title: 'Home' }} />
        <Stack.Screen name="profile" options={{ headerShown: false, title: 'Profile' }} />
      </Stack>
    </AuthProvider>
  );
}

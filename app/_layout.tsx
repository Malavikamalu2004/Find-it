import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { Ionicons } from '@expo/vector-icons';
import { Stack } from "expo-router";
import { ActivityIndicator, LogBox, Text, TouchableOpacity, View } from 'react-native';
import { AuthProvider, useAuth } from "../contexts/AuthContext";

// Ignore deprecated SafeAreaView warning from expo-firebase-recaptcha
LogBox.ignoreLogs(['SafeAreaView has been deprecated']);

function AppContent() {
  const { isAppLocked, authenticate } = useAuth();

  if (isAppLocked) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#ffffff' }}>
        <Ionicons name="lock-closed" size={64} color="#000" />
        <Text style={{ marginTop: 20, fontSize: 20, fontWeight: '600', color: '#000' }}>App Locked</Text>
        <Text style={{ marginTop: 8, fontSize: 14, color: '#666' }}>Please authenticate to continue</Text>
        <TouchableOpacity
          onPress={() => authenticate()}
          style={{ marginTop: 30, paddingVertical: 12, paddingHorizontal: 32, backgroundColor: '#000', borderRadius: 24 }}
        >
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>Unlock</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <Stack>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="splash" options={{ headerShown: false, title: 'Welcome' }} />
      <Stack.Screen name="signin" options={{ headerShown: false, title: 'Sign In' }} />
      <Stack.Screen name="signup" options={{ headerShown: false, title: 'Sign Up' }} />
      <Stack.Screen name="home" options={{ headerShown: false, title: 'Home' }} />
      <Stack.Screen name="profile" options={{ headerShown: false, title: 'Profile' }} />
    </Stack>
  );
}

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
      <AppContent />
    </AuthProvider>
  );
}

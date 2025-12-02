// app/home.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';

import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Dimensions, Image, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import { generateResponse } from '../services/ai';

type TabType = 'ai-chat' | 'items' | 'track';

interface Item {
  id: string;
  name: string;
  imageUri: string;
  priority: 'low' | 'medium' | 'high';
  reminderFrequency: string;
  timestamp: Date;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
  } | null;
  userId: string;
}

interface NewItemData {
  imageUri: string;
  name: string;
  priority: 'low' | 'medium' | 'high';
  reminderFrequency: string;
  location: {
    latitude: number;
    longitude: number;
    address?: string;
  } | null;
}

const { width } = Dimensions.get('window');

// Google Maps API Key
const GOOGLE_MAPS_API_KEY = 'AIzaSyCwPeHey2Vk0aPlX7KE6zzqDYHpjX4spMM';

interface ChatMessage {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
  imageUri?: string;
}

export default function HomeScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('ai-chat');
  const [items, setItems] = useState<Item[]>([]);
  const [showAddItemForm, setShowAddItemForm] = useState(false);
  const [newItemData, setNewItemData] = useState<NewItemData | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [showChatInput, setShowChatInput] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [pendingItemImage, setPendingItemImage] = useState<string | null>(null);

  // AI Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const inputRef = useRef<TextInput>(null);

  // Animation Refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const voiceButtonAnim = useRef(new Animated.Value(1)).current;
  const plusButtonAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();

    // Request permissions
    requestPermissions();
  }, []);

  const speakResponse = async (text: string) => {
    try {
      const savedVoice = await AsyncStorage.getItem('selectedVoice');
      const options: Speech.SpeechOptions = {};
      if (savedVoice) {
        options.voice = savedVoice;
      }
      Speech.speak(text, options);
    } catch (error) {
      console.error('Speech error:', error);
      Speech.speak(text);
    }
  };

  useEffect(() => {
    // Set initial welcome message immediately
    const timer = setTimeout(() => {
      if (chatMessages.length === 0) {
        const welcomeText = "Hi! I'm your Find-It assistant. You can ask me about your items, or tap the microphone to talk to me. You can also add new items by showing them to me!";
        setChatMessages([
          {
            id: 'welcome',
            text: welcomeText,
            isUser: false,
            timestamp: new Date(),
          }
        ]);
        // Speak the welcome message
        speakResponse(welcomeText);
      }
    }, 5000);

    return () => clearTimeout(timer);
  }, []);

  // Local storage only - no Firestore sync
  // Items are stored in React state and will reset on app restart
  // To enable Firestore sync, see FIRESTORE_QUICK_SETUP.md

  useEffect(() => {
    if (isRecording) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isRecording]);

  // Animate voice button visibility
  useEffect(() => {
    Animated.parallel([
      Animated.timing(voiceButtonAnim, {
        toValue: showChatInput ? 0 : 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(plusButtonAnim, {
        toValue: showChatInput ? 0 : 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, [showChatInput]);

  const requestPermissions = async () => {
    // Request camera permission
    const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
    if (cameraStatus !== 'granted') {
      Alert.alert('Permission Required', 'Camera permission is required to add items.');
    }

    // Request location permission
    const { status: locationStatus } = await Location.requestForegroundPermissionsAsync();
    if (locationStatus !== 'granted') {
      Alert.alert('Permission Required', 'Location permission is required to track item locations.');
    }

    // Request microphone permission
    const { status: audioStatus } = await Audio.requestPermissionsAsync();
    if (audioStatus !== 'granted') {
      Alert.alert('Permission Required', 'Microphone permission is required for voice assistant.');
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/splash');
    } catch (error: any) {
      console.error('Logout error:', error.message);
    }
  };

  const handleProfilePress = () => {
    router.push('/profile');
  };

  const getCurrentDate = () => {
    const date = new Date();
    const day = date.getDate();
    const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
    const month = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    return { day, weekday, month };
  };

  const handleAddItemPress = async () => {
    try {
      // Launch camera
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        // Get current location
        let locationData = null;
        try {
          const location = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });

          const address = await Location.reverseGeocodeAsync({
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
          });

          const addressStr = address[0]
            ? [address[0].street, address[0].city, address[0].region, address[0].country]
              .filter(Boolean)
              .join(', ')
            : 'Address not available';

          locationData = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            address: addressStr,
          };

          console.log('Location data:', locationData);
        } catch (error) {
          console.log('Location error:', error);
          Alert.alert('Location Error', 'Could not get your current location. Item will be saved without location.');
        }

        setNewItemData({
          imageUri: result.assets[0].uri,
          name: '',
          priority: 'medium',
          reminderFrequency: 'daily',
          location: locationData,
        });
        setShowAddItemForm(true);
      }
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert('Error', 'Failed to open camera. Please try again.');
    }
  };

  const handleSaveItem = () => {
    if (!newItemData || !user) return;

    if (!newItemData.name.trim()) {
      Alert.alert('Error', 'Please enter an item name');
      return;
    }

    // Save locally (no Firestore)
    const newItem: Item = {
      id: Date.now().toString(),
      name: newItemData.name.trim(),
      imageUri: newItemData.imageUri,
      priority: newItemData.priority,
      reminderFrequency: newItemData.reminderFrequency,
      timestamp: new Date(),
      location: newItemData.location,
      userId: user.uid,
    };

    // Add to local state
    setItems([newItem, ...items]);

    // Reset form
    setNewItemData(null);
    setShowAddItemForm(false);
    Alert.alert('Success', 'Item added successfully!');
  };

  const handleCancelAddItem = () => {
    setNewItemData(null);
    setShowAddItemForm(false);
  };

  const handleTrackItem = (itemId: string) => {
    Alert.alert('Track Item', 'Track functionality coming soon!');
  };

  const handleLogItem = (itemId: string) => {
    Alert.alert('Log Item', 'Log functionality coming soon!');
  };

  const toggleRecording = () => {
    setIsRecording(!isRecording);
  };

  const { day, weekday, month } = getCurrentDate();

  const renderItemsTab = () => {
    if (showAddItemForm && newItemData) {
      return (
        <ScrollView style={styles.formContainer}>
          {/* Item Image */}
          <View style={styles.imagePreviewContainer}>
            <Image source={{ uri: newItemData.imageUri }} style={styles.imagePreview} resizeMode="cover" />
          </View>

          {/* Item Name */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Item Name</Text>
            <TextInput
              style={styles.formInput}
              placeholder="Enter item name"
              placeholderTextColor="#999"
              value={newItemData.name}
              onChangeText={(text) => setNewItemData({ ...newItemData, name: text })}
            />
          </View>

          {/* Priority */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Priority</Text>
            <View style={styles.priorityContainer}>
              {(['low', 'medium', 'high'] as const).map((priority) => (
                <TouchableOpacity
                  key={priority}
                  style={[
                    styles.priorityButton,
                    newItemData.priority === priority && styles.priorityButtonActive,
                  ]}
                  onPress={() => setNewItemData({ ...newItemData, priority })}
                >
                  <Text
                    style={[
                      styles.priorityButtonText,
                      newItemData.priority === priority && styles.priorityButtonTextActive,
                    ]}
                  >
                    {priority.charAt(0).toUpperCase() + priority.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Reminder Frequency */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Reminder Frequency</Text>
            <View style={styles.reminderContainer}>
              {['hourly', 'daily', 'weekly'].map((frequency) => (
                <TouchableOpacity
                  key={frequency}
                  style={[
                    styles.reminderButton,
                    newItemData.reminderFrequency === frequency && styles.reminderButtonActive,
                  ]}
                  onPress={() => setNewItemData({ ...newItemData, reminderFrequency: frequency })}
                >
                  <Text
                    style={[
                      styles.reminderButtonText,
                      newItemData.reminderFrequency === frequency && styles.reminderButtonTextActive,
                    ]}
                  >
                    {frequency.charAt(0).toUpperCase() + frequency.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Timestamp */}
          <View style={styles.formGroup}>
            <Text style={styles.formLabel}>Timestamp</Text>
            <Text style={styles.timestampText}>{new Date().toLocaleString()}</Text>
          </View>

          {/* Location */}
          {newItemData.location ? (
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Location</Text>
              <View style={styles.locationContainer}>
                <Image
                  source={{
                    uri: `https://maps.googleapis.com/maps/api/staticmap?center=${newItemData.location.latitude},${newItemData.location.longitude}&zoom=15&size=600x300&maptype=roadmap&markers=color:red%7C${newItemData.location.latitude},${newItemData.location.longitude}&key=${GOOGLE_MAPS_API_KEY}`,
                  }}
                  style={styles.mapPreview}
                  resizeMode="cover"
                />
                {newItemData.location.address && (
                  <Text style={styles.addressText}>{newItemData.location.address}</Text>
                )}
              </View>
            </View>
          ) : (
            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>Location</Text>
              <Text style={styles.addressText}>Location not available</Text>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.formActions}>
            <TouchableOpacity style={styles.cancelButton} onPress={handleCancelAddItem}>
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveButton} onPress={handleSaveItem}>
              <Text style={styles.saveButtonText}>Add Item</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      );
    }

    return (
      <View style={styles.itemsContainer}>
        {items.length === 0 ? (
          <View style={styles.emptyStateContainer}>
            <View style={styles.emptyCard}>
              <Ionicons name="cube-outline" size={48} color="#999" />
              <Text style={styles.emptyTitle}>No Items Yet</Text>
              <Text style={styles.emptySubtitle}>
                Add your first item to start tracking your belongings
              </Text>
              <TouchableOpacity style={styles.addItemButton} onPress={handleAddItemPress}>
                <Text style={styles.addItemButtonText}>Add Item</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <ScrollView style={styles.itemsList} contentContainerStyle={styles.itemsListContent}>
            <Text style={styles.itemsTitle}>Items</Text>
            <View style={styles.itemsGrid}>
              {items.map((item) => {
                const handleLongPressItem = (item: Item) => {
                  Alert.alert(
                    'Manage Item',
                    `What would you like to do with "${item.name}"?`,
                    [
                      {
                        text: 'Cancel',
                        style: 'cancel',
                      },
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: () => {
                          setItems(prev => prev.filter(i => i.id !== item.id));
                          Alert.alert('Deleted', `"${item.name}" has been removed.`);
                        },
                      },
                    ]
                  );
                };

                return (
                  <TouchableOpacity
                    key={item.id}
                    style={styles.itemCard}
                    onLongPress={() => handleLongPressItem(item)}
                    activeOpacity={0.7}
                  >
                    <Image source={{ uri: item.imageUri }} style={styles.itemImage} resizeMode="cover" />
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={1}>{item.name}</Text>
                      <View style={styles.itemMeta}>
                        <Ionicons name="location-outline" size={14} color="#666" />
                        <Text style={styles.itemMetaText} numberOfLines={1}>
                          {item.location?.address || 'Unknown location'}
                        </Text>
                      </View>
                      <View style={styles.itemMeta}>
                        <Ionicons name="time-outline" size={14} color="#666" />
                        <Text style={styles.itemMetaText}>
                          {item.priority === 'high' ? 'High Priority' :
                            item.priority === 'medium' ? '30m Check' : '1h Check'}
                        </Text>
                      </View>
                    </View>
                    <View style={[styles.priorityIndicator, {
                      backgroundColor: item.priority === 'high' ? '#ff3b30' :
                        item.priority === 'medium' ? '#ffcc00' : '#34c759'
                    }]} />
                  </TouchableOpacity>
                );
              })}
            </View>
          </ScrollView>
        )}

        {/* Floating Add Button (shown when items exist) */}
        {items.length > 0 && (
          <TouchableOpacity style={styles.floatingAddButton} onPress={handleAddItemPress}>
            <Ionicons name="add" size={27} color="#fff" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  const renderAIChatTab = () => {
    const handleImagePick = async () => {
      Alert.alert(
        'Add Image',
        'Choose an option',
        [
          {
            text: 'Camera',
            onPress: async () => {
              try {
                const result = await ImagePicker.launchCameraAsync({
                  mediaTypes: ['images'],
                  allowsEditing: true,
                  aspect: [4, 3],
                  quality: 0.5,
                });
                if (!result.canceled && result.assets[0]) {
                  setSelectedImage(result.assets[0].uri);
                  setShowChatInput(true);
                  setTimeout(() => inputRef.current?.focus(), 500);
                }
              } catch (error) {
                console.error('Camera error:', error);
              }
            },
          },
          {
            text: 'Gallery',
            onPress: async () => {
              try {
                const result = await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ['images'],
                  allowsEditing: true,
                  aspect: [4, 3],
                  quality: 0.5,
                });
                if (!result.canceled && result.assets[0]) {
                  setSelectedImage(result.assets[0].uri);
                  setShowChatInput(true);
                  setTimeout(() => inputRef.current?.focus(), 500);
                }
              } catch (error) {
                console.error('Gallery error:', error);
              }
            },
          },
          {
            text: 'Cancel',
            style: 'cancel',
          },
        ]
      );
    };

    const handleSendMessage = async () => {
      if (!inputText.trim() && !selectedImage) return;

      const userText = inputText.trim();
      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        text: userText || 'Sent an image',
        isUser: true,
        timestamp: new Date(),
        imageUri: selectedImage || undefined,
      };

      setChatMessages(prev => [...prev, userMessage]);
      setInputText('');
      // If there's an image, save it as pending for potential item addition later in the flow
      if (selectedImage) {
        setPendingItemImage(selectedImage);
      }

      Keyboard.dismiss();
      setIsProcessing(true);

      try {
        // Convert image to base64 if exists
        let imageBase64 = undefined;
        if (selectedImage) {
          imageBase64 = await FileSystem.readAsStringAsync(selectedImage, {
            encoding: 'base64',
          });
        }

        const response = await generateResponse(userText, items, chatMessages, undefined, imageBase64);

        // Check for ADD_ITEM action
        let finalText = response;
        const addItemMatch = response.match(/\[ADD_ITEM: (.*?)\]/);

        if (addItemMatch) {
          try {
            const itemData = JSON.parse(addItemMatch[1]);
            finalText = response.replace(addItemMatch[0], '').trim();

            // Use pending image if available (from start of conversation), otherwise current selected image
            const imageToUse = pendingItemImage || selectedImage || 'https://via.placeholder.com/150';

            // Add the item
            const newItem: Item = {
              id: Date.now().toString(),
              name: itemData.name,
              imageUri: imageToUse,
              priority: itemData.priority || 'medium',
              reminderFrequency: itemData.reminderFrequency || 'daily',
              timestamp: new Date(),
              location: itemData.locationName ? {
                latitude: 0, // Default/Unknown
                longitude: 0,
                address: itemData.locationName
              } : null,
              userId: user?.uid || 'anonymous',
            };

            setItems(prev => [newItem, ...prev]);
            Alert.alert('Item Added', `Added ${newItem.name} at ${itemData.locationName || 'unknown location'} to your list!`);
            setPendingItemImage(null); // Clear pending image after use
          } catch (e) {
            console.error('Failed to parse ADD_ITEM action', e);
          }
        }

        const aiMessage: ChatMessage = {
          id: (Date.now() + 1).toString(),
          text: finalText,
          isUser: false,
          timestamp: new Date(),
        };
        setChatMessages(prev => [...prev, aiMessage]);

        // Speak response
        speakResponse(finalText);

        setSelectedImage(null);
      } catch (error) {
        console.error('Chat error:', error);
        Alert.alert('Error', 'Failed to get response');
      } finally {
        setIsProcessing(false);
      }
    };

    const startRecording = async () => {
      try {
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });

        const { recording } = await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY
        );

        setRecording(recording);
        setIsRecording(true);
        setVoiceTranscript('Listening...');
      } catch (err) {
        console.error('Failed to start recording', err);
        Alert.alert('Error', 'Failed to start recording');
      }
    };

    const stopRecording = async () => {
      if (!recording) return;

      setIsRecording(false);
      setVoiceTranscript('Processing...');
      setIsProcessing(true);

      try {
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();

        if (uri) {
          // Convert to base64
          const base64Audio = await FileSystem.readAsStringAsync(uri, {
            encoding: 'base64',
          });

          // Send to Gemini
          const response = await generateResponse('', items, chatMessages, base64Audio);

          let userText = "🎤 Voice Message";
          let aiText = response;
          let action = null;

          // Try to parse JSON response for audio
          try {
            // Clean up potential markdown code blocks if Gemini wraps JSON in ```json ... ```
            const cleanResponse = response.replace(/```json\n?|\n?```/g, '').trim();
            const jsonResponse = JSON.parse(cleanResponse);

            if (jsonResponse.transcription) {
              userText = jsonResponse.transcription;
            }
            if (jsonResponse.response) {
              aiText = jsonResponse.response;
            }
            if (jsonResponse.action) {
              action = jsonResponse.action;
            }
          } catch (e) {
            console.log('Response was not JSON, falling back to raw text', e);
            // Fallback logic if needed, or just use raw response as aiText
          }

          // Handle ADD_ITEM action from JSON
          if (action && action.type === 'ADD_ITEM' && action.data) {
            const itemData = action.data;
            const newItem: Item = {
              id: Date.now().toString(),
              name: itemData.name,
              imageUri: 'https://via.placeholder.com/150', // No image for voice-only add yet
              priority: itemData.priority || 'medium',
              reminderFrequency: itemData.reminderFrequency || 'daily',
              timestamp: new Date(),
              location: itemData.locationName ? {
                latitude: 0,
                longitude: 0,
                address: itemData.locationName
              } : null,
              userId: user?.uid || 'anonymous',
            };
            setItems(prev => [newItem, ...prev]);
            Alert.alert('Item Added', `Added ${newItem.name} to your list!`);
          }

          // Add to chat
          const userMessage: ChatMessage = {
            id: Date.now().toString(),
            text: userText,
            isUser: true,
            timestamp: new Date(),
          };

          const aiMessage: ChatMessage = {
            id: (Date.now() + 1).toString(),
            text: aiText,
            isUser: false,
            timestamp: new Date(),
          };

          setChatMessages(prev => [...prev, userMessage, aiMessage]);

          // Speak response
          speakResponse(aiText);
        }
      } catch (error) {
        console.error('Recording processing error:', error);
        Alert.alert('Error', 'Failed to process voice command');
      } finally {
        setRecording(null);
        setVoiceTranscript('');
        setIsProcessing(false);
      }
    };

    const handleVoicePress = () => {
      if (isRecording) {
        stopRecording();
      } else {
        startRecording();
      }
    };

    const handlePlusPress = () => {
      setShowChatInput(true);
    };

    const handleCloseInput = () => {
      setShowChatInput(false);
      setInputText('');
      setSelectedImage(null);
    };

    return (
      <KeyboardAvoidingView
        style={styles.aiChatContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 95 : 0}
      >
        {/* Chat Messages */}
        <ScrollView
          style={styles.chatMessagesContainer}
          contentContainerStyle={[styles.chatMessagesContent, { paddingTop: 0 }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header inside ScrollView so it scrolls away */}
          <View style={styles.persistentHeader}>
            <Text style={styles.chatEmptyTitle}>Voice Assistant</Text>
            <Text style={styles.chatEmptySubtitle}>
              Tap the microphone to ask about your items
            </Text>
          </View>

          {voiceTranscript ? (
            <View style={styles.transcriptContainer}>
              <Text style={styles.voiceTranscriptText}>{voiceTranscript}</Text>
            </View>
          ) : (
            <>
              {chatMessages.map((message) => (
                <Animated.View
                  key={message.id}
                  style={[
                    styles.messageBubble,
                    message.isUser ? styles.userMessage : styles.aiMessage,
                  ]}
                >
                  {message.imageUri && (
                    <Image
                      source={{ uri: message.imageUri }}
                      style={{ width: 200, height: 150, borderRadius: 10, marginBottom: 8 }}
                      resizeMode="cover"
                    />
                  )}
                  <Text
                    style={[
                      styles.messageText,
                      message.isUser ? styles.userMessageText : styles.aiMessageText,
                    ]}
                  >
                    {message.text}
                  </Text>
                </Animated.View>
              ))}
              {isProcessing && (
                <View style={[styles.messageBubble, styles.aiMessage, styles.typingIndicatorBubble]}>
                  <ActivityIndicator size="small" color="#666" />
                  <Text style={styles.typingText}>Thinking...</Text>
                </View>
              )}
            </>
          )}
        </ScrollView>

        {/* Bottom Action Buttons */}
        <View style={styles.bottomActionButtons}>
          {/* Plus Button - Left side */}
          <Animated.View
            style={[
              styles.plusButtonWrapper,
              {
                opacity: plusButtonAnim,
                transform: [{ scale: plusButtonAnim }]
              }
            ]}
          >
            <TouchableOpacity
              style={styles.floatingPlusButton}
              onPress={handlePlusPress}
            >
              <Ionicons name="add" size={28} color="#fff" />
            </TouchableOpacity>
          </Animated.View>

          {/* Voice Button - Center */}
          <Animated.View
            style={[
              styles.voiceButtonWrapper,
              {
                opacity: voiceButtonAnim,
                transform: [
                  { scale: voiceButtonAnim },
                  { scale: isRecording ? pulseAnim : 1 }
                ]
              }
            ]}
          >
            <TouchableOpacity
              style={[
                styles.voiceButton,
                isRecording && styles.voiceButtonActive,
                isProcessing && styles.voiceButtonDisabled
              ]}
              onPress={handleVoicePress}
              disabled={isProcessing}
            >
              <Ionicons
                name={isProcessing ? "ellipsis-horizontal" : (isRecording ? "stop-circle" : "mic")}
                size={28}
                color={isProcessing ? "#999" : "#000"}
              />
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* Input Area - Only show when plus button is pressed */}
        {showChatInput && (
          <Animated.View
            style={[
              styles.chatInputContainer,
              {
                opacity: voiceButtonAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0]
                })
              }
            ]}
          >
            <View style={styles.chatInputWrapper}>
              <TouchableOpacity style={styles.chatIconButton} onPress={handleCloseInput}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>

              <TouchableOpacity style={styles.chatIconButton} onPress={handleImagePick}>
                <Ionicons name="camera-outline" size={24} color="#000" />
              </TouchableOpacity>

              {selectedImage && (
                <View style={styles.selectedImagePreview}>
                  <Image source={{ uri: selectedImage }} style={{ width: 40, height: 40, borderRadius: 4 }} />
                </View>
              )}

              <TextInput
                ref={inputRef}
                style={styles.chatInput}
                placeholder={selectedImage ? "Add a caption..." : "Type a message..."}
                placeholderTextColor="#999"
                value={inputText}
                onChangeText={setInputText}
                onSubmitEditing={handleSendMessage}
                returnKeyType="send"
                multiline
                maxLength={500}
              />

              <TouchableOpacity
                style={styles.chatSendButton}
                onPress={handleSendMessage}
                disabled={!inputText.trim() && !selectedImage}
              >
                <Ionicons
                  name="send"
                  size={20}
                  color="#fff"
                />
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}


      </KeyboardAvoidingView>
    );
  };

  const renderTrackTab = () => {
    return (
      <View style={styles.trackContainer}>
        {items.length === 0 ? (
          <View style={styles.emptyStateContainer}>
            <View style={styles.emptyCard}>
              <Ionicons name="navigate-outline" size={48} color="#999" />
              <Text style={styles.emptyTitle}>No Items to Track</Text>
              <Text style={styles.emptySubtitle}>
                Add items first to start tracking them
              </Text>
            </View>
          </View>
        ) : (
          <ScrollView style={styles.trackList} contentContainerStyle={styles.trackListContent}>
            <Text style={styles.trackTitle}>Track Items</Text>
            {items.map((item) => (
              <View key={item.id} style={styles.trackCard}>
                <Image source={{ uri: item.imageUri }} style={styles.trackItemImage} resizeMode="cover" />
                <View style={styles.trackItemInfo}>
                  <Text style={styles.trackItemName}>{item.name}</Text>
                  <Text style={styles.trackItemLocation}>
                    {item.location?.address || 'Location not available'}
                  </Text>
                  <View style={styles.trackActions}>
                    <TouchableOpacity
                      style={styles.trackActionButton}
                      onPress={() => handleTrackItem(item.id)}
                    >
                      <Ionicons name="navigate" size={16} color="#fff" />
                      <Text style={styles.trackActionText}>Track</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.logActionButton}
                      onPress={() => handleLogItem(item.id)}
                    >
                      <Ionicons name="create" size={16} color="#000" />
                      <Text style={styles.logActionText}>Log</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.dateContainer}>
          <Text style={styles.dateDay}>{day}</Text>
          <View>
            <Text style={styles.dateWeekday}>{weekday}</Text>
            <Text style={styles.dateMonth}>{month}</Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <TouchableOpacity style={styles.qrButton}>
            <Ionicons name="qr-code-outline" size={24} color="#000" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.avatar} onPress={handleProfilePress}>
            <Ionicons name="person" size={24} color="#666" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Content */}
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {activeTab === 'ai-chat' && renderAIChatTab()}
        {activeTab === 'items' && renderItemsTab()}
        {activeTab === 'track' && renderTrackTab()}
      </Animated.View>

      {/* Floating Bottom Navigation */}
      <View style={styles.navContainer}>
        <View style={styles.bottomNav}>
          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('ai-chat')}
          >
            <View style={[styles.navIconContainer, activeTab === 'ai-chat' && styles.navIconActive]}>
              <Ionicons
                name={activeTab === 'ai-chat' ? 'mic' : 'mic-outline'}
                size={24}
                color={activeTab === 'ai-chat' ? '#fff' : '#000'}
              />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('items')}
          >
            <View style={[styles.navIconContainer, activeTab === 'items' && styles.navIconActive]}>
              <Ionicons
                name={activeTab === 'items' ? 'grid' : 'grid-outline'}
                size={24}
                color={activeTab === 'items' ? '#fff' : '#000'}
              />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.navItem}
            onPress={() => setActiveTab('track')}
          >
            <View style={[styles.navIconContainer, activeTab === 'track' && styles.navIconActive]}>
              <Ionicons
                name={activeTab === 'track' ? 'navigate' : 'navigate-outline'}
                size={24}
                color={activeTab === 'track' ? '#fff' : '#000'}
              />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 0,
    paddingBottom: 0,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateDay: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#000',
  },
  dateWeekday: {
    fontSize: 16,
    color: '#666',
  },
  dateMonth: {
    fontSize: 16,
    color: '#666',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  qrButton: {
    padding: 4,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    marginBottom: 100,
  },
  navContainer: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  bottomNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#ffffff',
    borderRadius: 50,
    paddingVertical: 12,
    paddingHorizontal: 32,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    width: width * 0.75,
    maxWidth: 350,
    gap: 24,
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  navIconContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  navIconActive: {
    backgroundColor: '#000',
  },
  itemsContainer: {
    flex: 1,
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
    width: '100%',
    maxWidth: 400,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
  },
  addItemButton: {
    backgroundColor: '#000',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 32,
  },
  addItemButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  itemsList: {
    flex: 1,
  },
  itemsListContent: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  itemsTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 20,
  },
  itemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  itemCard: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  itemImage: {
    width: '100%',
    height: 120,
    backgroundColor: '#f5f5f5',
  },
  itemInfo: {
    padding: 12,
  },
  itemName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 8,
  },
  itemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  priorityLow: {
    backgroundColor: '#E8F5E9',
  },
  priorityMedium: {
    backgroundColor: '#FFF3E0',
  },
  priorityHigh: {
    backgroundColor: '#FFEBEE',
  },
  priorityBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#666',
  },
  floatingAddButton: {
    position: 'absolute',
    bottom: 20,
    right: 24,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  formContainer: {
    flex: 1,
    paddingHorizontal: 24,
  },
  imagePreviewContainer: {
    marginBottom: 24,
    borderRadius: 12,
    overflow: 'hidden',
  },
  imagePreview: {
    width: '100%',
    height: 250,
    backgroundColor: '#f5f5f5',
  },
  formGroup: {
    marginBottom: 24,
  },
  formLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
    marginBottom: 12,
  },
  formInput: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 16,
    color: '#000',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  priorityContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  priorityButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  priorityButtonActive: {
    backgroundColor: '#000',
    borderColor: '#000',
  },
  priorityButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  priorityButtonTextActive: {
    color: '#fff',
  },
  reminderContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  reminderButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
    alignItems: 'center',
  },
  reminderButtonActive: {
    backgroundColor: '#000',
    borderColor: '#000',
  },
  reminderButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  reminderButtonTextActive: {
    color: '#fff',
  },
  timestampText: {
    fontSize: 14,
    color: '#666',
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
  },
  locationContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  mapPreview: {
    width: '100%',
    height: 200,
    backgroundColor: '#f5f5f5',
  },
  addressText: {
    padding: 12,
    fontSize: 14,
    color: '#666',
    backgroundColor: '#f9f9f9',
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
    marginBottom: 40,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#f5f5f5',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#666',
  },
  saveButton: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    backgroundColor: '#000',
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  aiChatContainer: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  chatMessagesContainer: {
    flex: 1,
  },
  chatMessagesContent: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 20,
  },
  chatEmptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 100,
    paddingBottom: 200,
  },
  chatEmptyIcon: {
    marginBottom: 20,
  },
  chatEmptyTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 5, // Reduced to 5px
    textAlign: 'center',
  },
  chatEmptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 22,
  },
  voiceTranscriptText: {
    fontSize: 20,
    color: '#000',
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 28,
    fontWeight: '500',
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    marginBottom: 12,
  },
  userMessage: {
    alignSelf: 'flex-end',
    backgroundColor: '#000',
  },
  aiMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#f0f0f0',
  },
  messageText: {
    fontSize: 16,
    lineHeight: 22,
  },
  userMessageText: {
    color: '#fff',
  },
  aiMessageText: {
    color: '#000',
  },
  chatInputContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'ios' ? 20 : 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  chatInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f8f8',
    borderRadius: 25,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  chatIconButton: {
    padding: 4,
  },
  selectedImagePreview: {
    marginRight: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 4,
  },
  chatInput: {
    flex: 1,
    fontSize: 16,
    color: '#000',
    maxHeight: 100,
    paddingVertical: 4,
  },
  chatSendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomActionButtons: {
    position: 'absolute',
    bottom: 15,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  persistentHeader: {
    alignItems: 'center',
    marginBottom: 15, // Increased by 10px
    marginTop: 15, // "Reduce to 15px" (assuming it was larger or they want 15)
  },
  transcriptContainer: {
    padding: 20,
    alignItems: 'center',
  },
  typingIndicatorBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: 120,
  },
  typingText: {
    fontSize: 14,
    color: '#666',
  },
  plusButtonWrapper: {
    position: 'absolute',
    left: 30,
  },
  voiceButtonWrapper: {
    // Center position (default)
  },
  voiceButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 2,
    borderColor: '#f0f0f0',
  },
  voiceButtonActive: {
    backgroundColor: '#ffebee',
    borderColor: '#ff3b30',
  },
  voiceButtonDisabled: {
    backgroundColor: '#f5f5f5',
    borderColor: '#e0e0e0',
  },
  floatingPlusButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  trackContainer: {
    flex: 1,
  },
  trackList: {
    flex: 1,
  },
  trackListContent: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  trackTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#000',
    marginBottom: 20,
  },
  trackCard: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  trackItemImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
  },
  trackItemInfo: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'space-between',
  },
  trackItemName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#000',
    marginBottom: 4,
  },
  trackItemLocation: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
  },
  trackActions: {
    flexDirection: 'row',
    gap: 8,
  },
  trackActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#000',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
  },
  trackActionText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  logActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  logActionText: {
    color: '#000',
    fontSize: 14,
    fontWeight: '600',
  },
  priorityIndicator: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  itemMetaText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
    flex: 1,
  },
});
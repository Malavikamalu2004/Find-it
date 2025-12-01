// app/profile.tsx
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Modal, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';

export default function ProfileScreen() {
    const router = useRouter();
    const { user, logout } = useAuth();

    const [name, setName] = useState(user?.displayName || '');
    const [email, setEmail] = useState(user?.email || '');
    const [phone, setPhone] = useState(user?.phoneNumber || '');
    const [isEditing, setIsEditing] = useState(false);
    const [voices, setVoices] = useState<Speech.Voice[]>([]);
    const [selectedVoice, setSelectedVoice] = useState<string | null>(null);
    const [showVoiceModal, setShowVoiceModal] = useState(false);

    useEffect(() => {
        loadVoices();
    }, []);

    const loadVoices = async () => {
        try {
            const availableVoices = await Speech.getAvailableVoicesAsync();
            // Filter for English voices to keep list manageable
            const englishVoices = availableVoices.filter(v => v.language.includes('en'));
            setVoices(englishVoices);

            const savedVoice = await AsyncStorage.getItem('selectedVoice');
            if (savedVoice) {
                setSelectedVoice(savedVoice);
            } else if (englishVoices.length > 0) {
                // Default to first English voice if none saved
                // Or try to find a female voice as requested
                const femaleVoice = englishVoices.find(v => v.name.toLowerCase().includes('samantha') || v.name.toLowerCase().includes('female'));
                if (femaleVoice) {
                    setSelectedVoice(femaleVoice.identifier);
                    await AsyncStorage.setItem('selectedVoice', femaleVoice.identifier);
                } else {
                    setSelectedVoice(englishVoices[0].identifier);
                }
            }
        } catch (error) {
            console.error('Error loading voices:', error);
        }
    };

    const handleVoiceSelect = async (voiceIdentifier: string) => {
        setSelectedVoice(voiceIdentifier);
        await AsyncStorage.setItem('selectedVoice', voiceIdentifier);
        setShowVoiceModal(false);
        // Test the voice
        Speech.speak("Hello, I am your new voice assistant.", { voice: voiceIdentifier });
    };

    const handleSave = () => {
        // TODO: Implement profile update logic
        setIsEditing(false);
        Alert.alert('Success', 'Profile updated successfully!');
    };

    const handleLogout = async () => {
        Alert.alert(
            'Logout',
            'Are you sure you want to logout?',
            [
                {
                    text: 'Cancel',
                    style: 'cancel',
                },
                {
                    text: 'Logout',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await logout();
                            router.replace('/splash');
                        } catch (error: any) {
                            console.error('Logout error:', error.message);
                            Alert.alert('Error', 'Failed to logout. Please try again.');
                        }
                    },
                },
            ]
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />



            <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
                {/* Home Back Button */}
                <TouchableOpacity style={styles.homeBackButton} onPress={() => router.back()}>
                    <Ionicons name="chevron-back" size={24} color="#000" />
                    <Text style={styles.homeBackButtonText}>Home</Text>
                </TouchableOpacity>

                {/* Profile Avatar */}
                <View style={styles.avatarContainer}>
                    <View style={styles.avatar}>
                        <Ionicons name="person" size={48} color="#666" />
                    </View>
                    {isEditing && (
                        <TouchableOpacity style={styles.changePhotoButton}>
                            <Text style={styles.changePhotoText}>Change Photo</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Personal Details */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Personal Details</Text>

                    {/* Name */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Name</Text>
                        <TextInput
                            style={[styles.input, !isEditing && styles.inputDisabled]}
                            value={name}
                            onChangeText={setName}
                            placeholder="Enter your name"
                            placeholderTextColor="#999"
                            editable={isEditing}
                        />
                    </View>

                    {/* Email */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Email</Text>
                        <TextInput
                            style={[styles.input, styles.inputDisabled]}
                            value={email}
                            placeholder="Enter your email"
                            placeholderTextColor="#999"
                            editable={false}
                            keyboardType="email-address"
                        />
                        <Text style={styles.helperText}>Email cannot be changed</Text>
                    </View>

                    {/* Phone */}
                    <View style={styles.formGroup}>
                        <Text style={styles.label}>Phone Number</Text>
                        <TextInput
                            style={[styles.input, styles.inputDisabled]}
                            value={phone}
                            placeholder="Enter your phone number"
                            placeholderTextColor="#999"
                            editable={false}
                            keyboardType="phone-pad"
                        />
                        <Text style={styles.helperText}>Phone number cannot be changed</Text>
                    </View>

                    {/* Edit Actions */}
                    <View style={styles.editActionsContainer}>
                        {isEditing ? (
                            <>
                                <TouchableOpacity
                                    style={styles.cancelButton}
                                    onPress={() => setIsEditing(false)}
                                >
                                    <Text style={styles.cancelButtonText}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.saveButton}
                                    onPress={handleSave}
                                >
                                    <Text style={styles.saveButtonText}>Save</Text>
                                </TouchableOpacity>
                            </>
                        ) : (
                            <TouchableOpacity
                                style={styles.editButton}
                                onPress={() => setIsEditing(true)}
                            >
                                <Text style={styles.editButtonText}>Edit Profile</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {/* Account Settings */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Account Settings</Text>

                    <TouchableOpacity style={styles.settingItem} onPress={() => setShowVoiceModal(true)}>
                        <View style={styles.settingItemLeft}>
                            <Ionicons name="mic-outline" size={24} color="#000" />
                            <View>
                                <Text style={styles.settingItemText}>Assistant Voice</Text>
                                <Text style={styles.settingItemSubtext}>
                                    {voices.find(v => v.identifier === selectedVoice)?.name || 'Default'}
                                </Text>
                            </View>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color="#999" />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.settingItem}>
                        <View style={styles.settingItemLeft}>
                            <Ionicons name="notifications-outline" size={24} color="#000" />
                            <Text style={styles.settingItemText}>Notifications</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color="#999" />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.settingItem}>
                        <View style={styles.settingItemLeft}>
                            <Ionicons name="lock-closed-outline" size={24} color="#000" />
                            <Text style={styles.settingItemText}>Privacy</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color="#999" />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.settingItem}>
                        <View style={styles.settingItemLeft}>
                            <Ionicons name="help-circle-outline" size={24} color="#000" />
                            <Text style={styles.settingItemText}>Help & Support</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={24} color="#999" />
                    </TouchableOpacity>
                </View>

                {/* Voice Selection Modal */}
                <Modal
                    visible={showVoiceModal}
                    animationType="slide"
                    presentationStyle="pageSheet"
                >
                    <View style={styles.modalContainer}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Select Voice</Text>
                            <TouchableOpacity onPress={() => setShowVoiceModal(false)}>
                                <Text style={styles.modalCloseText}>Done</Text>
                            </TouchableOpacity>
                        </View>
                        <FlatList
                            data={voices}
                            keyExtractor={(item) => item.identifier}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={[
                                        styles.voiceItem,
                                        selectedVoice === item.identifier && styles.voiceItemSelected
                                    ]}
                                    onPress={() => handleVoiceSelect(item.identifier)}
                                >
                                    <Text style={[
                                        styles.voiceItemText,
                                        selectedVoice === item.identifier && styles.voiceItemTextSelected
                                    ]}>
                                        {item.name} ({item.language})
                                    </Text>
                                    {selectedVoice === item.identifier && (
                                        <Ionicons name="checkmark" size={24} color="#000" />
                                    )}
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                </Modal>

                {/* Logout Button */}
                <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                    <Ionicons name="log-out-outline" size={24} color="#ff3b30" />
                    <Text style={styles.logoutButtonText}>Logout</Text>
                </TouchableOpacity>

                {/* App Version */}
                <Text style={styles.versionText}>Version 1.0.0</Text>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#ffffff',
    },
    backButtonContainer: {
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 8,
    },
    backButton: {
        padding: 4,
        width: 40,
    },
    homeBackButton: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20, // 20px above the circle image
        alignSelf: 'flex-start',
    },
    homeBackButtonText: {
        fontSize: 18,
        color: '#000',
        marginLeft: 4,
    },
    content: {
        flex: 1,
    },
    contentContainer: {
        paddingHorizontal: 24,
        paddingBottom: 40,
    },
    avatarContainer: {
        alignItems: 'center',
        marginTop: 0, // Reduced from 16
        marginBottom: 24,
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#f0f0f0',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    avatarActions: {
        alignItems: 'center',
        gap: 8,
    },
    changePhotoButton: {
        marginTop: 8,
        paddingVertical: 6,
        paddingHorizontal: 12,
    },
    changePhotoText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#20B2AA',
    },
    editActionsContainer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        gap: 12,
        marginTop: 8,
    },
    editButton: {
        paddingVertical: 10,
        paddingHorizontal: 24,
        backgroundColor: '#000',
        borderRadius: 20,
    },
    editButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
    cancelButton: {
        paddingVertical: 10,
        paddingHorizontal: 20,
    },
    cancelButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#666',
    },
    saveButton: {
        paddingVertical: 10,
        paddingHorizontal: 24,
        backgroundColor: '#000',
        borderRadius: 20,
    },
    saveButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
    section: {
        marginBottom: 32,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#000',
        marginBottom: 16,
    },
    formGroup: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#000',
        marginBottom: 8,
    },
    input: {
        backgroundColor: '#f5f5f5',
        borderRadius: 8,
        paddingHorizontal: 16,
        paddingVertical: 14,
        fontSize: 16,
        color: '#000',
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    inputDisabled: {
        backgroundColor: '#fafafa',
        color: '#666',
    },
    helperText: {
        fontSize: 12,
        color: '#999',
        marginTop: 4,
    },
    settingItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    settingItemLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    settingItemText: {
        fontSize: 16,
        color: '#000',
    },
    settingItemSubtext: {
        fontSize: 12,
        color: '#666',
        marginTop: 2,
    },
    modalContainer: {
        flex: 1,
        backgroundColor: '#fff',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    modalCloseText: {
        fontSize: 16,
        color: '#007AFF',
        fontWeight: '600',
    },
    voiceItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    voiceItemSelected: {
        backgroundColor: '#f8f8f8',
    },
    voiceItemText: {
        fontSize: 16,
        color: '#333',
    },
    voiceItemTextSelected: {
        fontWeight: '600',
        color: '#000',
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        paddingVertical: 16,
        paddingHorizontal: 24,
        borderRadius: 12,
        backgroundColor: '#fff',
        borderWidth: 2,
        borderColor: '#ff3b30',
        marginTop: 20,
    },
    logoutButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ff3b30',
    },
    versionText: {
        fontSize: 12,
        color: '#999',
        textAlign: 'center',
        marginTop: 24,
    },
});

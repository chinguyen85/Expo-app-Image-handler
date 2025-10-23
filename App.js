import React, { useState, useEffect } from 'react';
import { View, ScrollView, Text, StyleSheet, Alert, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as SQLite from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';

// Initialize SQLite database
const db = SQLite.openDatabaseSync('image_proofs.db');

export default function App() {
    const [imageUri, setImageUri] = useState(null);
    const [latestProofUri, setLatestProofUri] = useState(null);
    const [loading, setLoading] = useState(false);

    // Database Setup and Data Retrieval
    useEffect(() => {
        const initDB = async () => {
            try {
                await db.execAsync(
                    `CREATE TABLE IF NOT EXISTS proofs (id INTEGER PRIMARY KEY AUTOINCREMENT, uri TEXT);`
                );
                // Load latest proof
                const result = await db.getFirstAsync(
                    'SELECT uri FROM proofs ORDER BY id DESC LIMIT 1'
                );
                if (result) {
                    setLatestProofUri(result.uri);
                }
            } catch (error) {
                console.error('Database initialization error:', error);
                Alert.alert('Error', 'Failed to initialize database system.');
            }
        };

        initDB();
    }, []);

    // Function to save the proof URI to the DB
    const saveProofToDB = async (uri) => {
        try {
            await db.execAsync(
            'INSERT INTO proofs (uri) VALUES (?)',
            [uri]
            );
            console.log('URI saved to SQLite:', uri);
            setLatestProofUri(uri);
        } catch (error) {
            console.error('DB Insert Error:', error);
            Alert.alert('Save Failed', 'Could not save proof locally.');
        }
    };

    // Handle Image Capture/Gallery Access
    const handleImagePick = async (source) => {
        let permission;
        setImageUri(null); // Clear previous selection
        
        try {
            console.log(`Attempting to open ${source}...`);
            if (source === 'camera') {
                // Get current camera permission status
                 permission = await ImagePicker.getCameraPermissionsAsync();
                
                if (permission.status !== 'granted') {
                    // Request camera permission if not granted
                    permission = await ImagePicker.requestCameraPermissionsAsync();
                }

                if (permission.status !== 'granted') {
                    Alert.alert('Permission Denied', `${source} access is required to proceed.`);
                    return;
                }

                console.log('Launching Camera...');
                let result = await ImagePicker.launchCameraAsync({
                    mediaTypes: ['images'],
                    allowsEditing: true,
                    aspect: [4, 3],
                    quality: 0.6,
                });

                if (!result.canceled && result.assets && result.assets.length > 0) {
                    const uri = result.assets[0].uri;
                    console.log('Image captured. Local URI:', uri);
                    setImageUri(uri); // Set the local URI when the cancellation is false & the new asset array has data
                } else {
                    console.log('Camera operation cancelled or failed:', JSON.stringify(result, null, 2));
                }
            } else if (source === 'gallery') {
                permission = await ImagePicker.getMediaLibraryPermissionsAsync();

                if (permission.status !== 'granted') {
                    permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
                }
                if (permission.status !== 'granted') {
                    Alert.alert('Permission Denied', 'Gallery access is required to pick a photo.');
                    return;
                }
                
                console.log('Launching Image Library...');
                let result = await ImagePicker.launchImageLibraryAsync({
                    mediaTypes: ['images'],
                    allowsEditing: true,
                    aspect: [4, 3],
                    quality: 0.6,
                });
                if (!result.canceled && result.assets && result.assets.length > 0) {
                    const uri = result.assets[0].uri;
                    console.log('Image uploaded. Local URI:', uri);
                    setImageUri(uri);
                } else {
                    console.log('Gallery operation cancelled or failed:', JSON.stringify(result, null, 2));
                }
            }
        } catch (error) {
            console.error(`${source} error:`, error);
            Alert.alert('Error', `Failed to open ${source}: ${error.message}`);
        }
    };
    
    // Handle Submission
    const handleSubmit = async () => {
        if (!imageUri) {
            return Alert.alert('Error', 'Please select a photo!');
        }
        setLoading(true);

        // Create the FormData object
        const formData = new FormData();
        const extension = imageUri.split('.').pop();
        const fileType = extension.toLowerCase();

        // Append the file with the required field name 'proofImage'
        formData.append('proofImage', {
            uri: imageUri,
            name: `proof_demo_${Date.now()}.${fileType}`,
            type: `image/${fileType}`, 
        });
        
        // Append text fields
        formData.append('taskId', 'demo-task-123');

        console.log('FormData Preparation Complete');
        console.log(`Prepared to send 1 file and 1 text field to the server.`);
        console.log(`Local Image URI: ${imageUri}`);

        // Save the local URI to SQLite
        try {
            console.log('Simulating upload...');
            // Set 2 second network delay
            await new Promise(resolve => setTimeout(resolve, 2000));
            saveProofToDB(imageUri); // Save the path (URI) to the DB
            Alert.alert('Success!', 'Proof uploaded and path saved locally!', [
                { text: 'OK' },
            ]);
            setImageUri(null); // Clear the temporary selection
        } catch (error) {
            console.error('Proof submission failed:', error)
            const errMessage = error.message || error.toString() || 'Could not submit proof.';
            Alert.alert('Submission Failed', errMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView style={styles.scrollContainer}>
            <Text style={styles.title}>Proof Submission</Text>
            
            {/* Image Buttons */}
            <View style={styles.photoUploadContainer}>
                <TouchableOpacity style={styles.uploadButton}
                    onPress={() => handleImagePick('camera')}
                    disabled={loading}
                >
                    <Ionicons name="camera-outline" size={20} color={styles.uploadButtonText.color} />
                    <Text style={styles.uploadButtonText}>Take Photo</Text>
                </TouchableOpacity>
                <View style={styles.separatorContainer}>
                    <Text style={styles.separatorText}>OR</Text>
                </View>
                <TouchableOpacity style={styles.uploadButton}
                    onPress={() => handleImagePick('gallery')}
                    disabled={loading}
                >
                    <Ionicons name="images-outline" size={20} color={styles.uploadButtonText.color} />
                    <Text style={styles.uploadButtonText}>Gallery Upload</Text>
                </TouchableOpacity>
            </View>

            {/* Image Preview */}
            <Text style={styles.labelText}>Image Preview</Text>
            <View style={styles.imageContainer}>
                {imageUri ? (
                    <Image source={{ uri: imageUri }} style={styles.imagePreview} />
                ) : (
                    <View style={styles.imagePlaceholder}>
                        <Ionicons name="image-outline" size={40} color={styles.placeholderText.color} />
                        <Text style={styles.placeholderText}>
                            {latestProofUri ? 'Select a new photo' : 'No photo selected'}
                        </Text>
                    </View>
                )}
            </View>

            {/* Submit Button */}
            <TouchableOpacity style={[styles.button, (loading || !imageUri) && styles.buttonDisabled]}
                onPress={handleSubmit}
                disabled={loading || !imageUri}
            >
                {loading ? (
                    <ActivityIndicator color='#fff' />
                ) : (
                    <Text style={styles.buttonText}>Submit</Text>
                )}
            </TouchableOpacity>

            {/* Latest Saved Proof Viewer */}
            <Text style={[styles.labelText, { marginTop: 40 }]}>
                Latest Saved Proof
            </Text>
            <View style={styles.imageContainer}>
                {latestProofUri ? (
                    <Image source={{ uri: latestProofUri }} style={styles.imagePreview} />
                ) : (
                    <View style={styles.imagePlaceholder}>
                        <Text style={styles.placeholderText}>Nothing saved yet</Text>
                    </View>
                )}
            </View>
        </ScrollView>
    )
}

const styles = StyleSheet.create({
    scrollContainer: {
        flexGrow: 1,
        paddingHorizontal: 20,
        paddingTop: 80,
        paddingBottom: 40,
        backgroundColor: '#fff',
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 30,
        textAlign: 'center',
        color: '#333',
    },
    labelText: {
        fontSize: 16,
        marginBottom: 8,
        color: '#333',
        fontWeight: '600',
    },
    photoUploadContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 20,
    },
    uploadButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
        marginHorizontal: 0,
        borderRadius: 8,
        backgroundColor: '#E6E6E6',
    },
    uploadButtonText: {
        color: '#333',
        fontSize: 14,
        fontWeight: '500',
        marginLeft: 8,
    },
    imageContainer: {
        marginBottom: 20,
        borderRadius: 8,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: '#ddd',
        height: 250,
    },
    imagePreview: {
        width: '100%',
        height: '100%',
        resizeMode: 'cover',
    },
    imagePlaceholder: {
        width: '100%',
        height: '100%',
        backgroundColor: '#f9f9f9',
        justifyContent: 'center',
        alignItems: 'center',
    },
    placeholderText: {
        color: '#999',
        marginTop: 5,
        fontSize: 14,
    },
    button: {
        backgroundColor: '#fa8d7aff',
        padding: 16,
        borderRadius: 8,
        alignItems: 'center',
        marginBottom: 10,
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    buttonDisabled: {
        backgroundColor: '#999',
    },
    separatorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: 15,
        marginHorizontal: 15,
    },
    separatorText: {
        width: 30,
        textAlign: 'center',
        color: '#999',
        fontSize: 16,
        fontWeight: 'bold',
    },
});
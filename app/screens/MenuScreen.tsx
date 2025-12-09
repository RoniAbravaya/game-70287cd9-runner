```typescript
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  Alert,
  Dimensions,
  StatusBar,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AdMobBanner, AdMobInterstitial, setTestDeviceIDAsync } from 'expo-ads-admob';
import * as InAppPurchases from 'expo-in-app-purchases';

interface MenuScreenProps {
  onStartGame: (level: number) => void;
  onShowStore: () => void;
}

interface GameData {
  coins: number;
  lives: number;
  highScore: number;
  unlockedLevels: number;
}

const { width, height } = Dimensions.get('window');

const MenuScreen: React.FC<MenuScreenProps> = ({ onStartGame, onShowStore }) => {
  const [gameData, setGameData] = useState<GameData>({
    coins: 0,
    lives: 5,
    highScore: 0,
    unlockedLevels: 1,
  });

  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    initializeGame();
    setupAds();
    setupInAppPurchases();
  }, []);

  /**
   * Initialize game data from AsyncStorage
   */
  const initializeGame = async (): Promise<void> => {
    try {
      const savedData = await AsyncStorage.getItem('gameData');
      if (savedData) {
        const parsedData: GameData = JSON.parse(savedData);
        setGameData(parsedData);
      } else {
        // First time playing - save initial data
        await AsyncStorage.setItem('gameData', JSON.stringify(gameData));
      }
    } catch (error) {
      console.error('Error loading game data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Setup AdMob ads
   */
  const setupAds = async (): Promise<void> => {
    try {
      // Set test device for development
      await setTestDeviceIDAsync('EMULATOR');
      
      // Prepare interstitial ad
      await AdMobInterstitial.setAdUnitID('ca-app-pub-3940256099942544/1033173712'); // Test ID
      await AdMobInterstitial.requestAdAsync({ servePersonalizedAds: true });
    } catch (error) {
      console.error('Error setting up ads:', error);
    }
  };

  /**
   * Setup in-app purchases
   */
  const setupInAppPurchases = async (): Promise<void> => {
    try {
      await InAppPurchases.connectAsync();
    } catch (error) {
      console.error('Error setting up in-app purchases:', error);
    }
  };

  /**
   * Handle level selection
   */
  const handleLevelSelect = (level: number): void => {
    if (level <= gameData.unlockedLevels) {
      onStartGame(level);
    } else {
      Alert.alert(
        'Level Locked',
        `Complete level ${level - 1} to unlock this level!`,
        [{ text: 'OK' }]
      );
    }
  };

  /**
   * Handle store button press
   */
  const handleStorePress = (): void => {
    onShowStore();
  };

  /**
   * Render level selection buttons
   */
  const renderLevelButtons = (): JSX.Element[] => {
    const levels = [1, 2, 3];
    return levels.map((level) => (
      <TouchableOpacity
        key={level}
        style={[
          styles.levelButton,
          level > gameData.unlockedLevels && styles.lockedButton
        ]}
        onPress={() => handleLevelSelect(level)}
        disabled={level > gameData.unlockedLevels}
      >
        <LinearGradient
          colors={level <= gameData.unlockedLevels ? ['#4c669f', '#3b5998', '#192f6a'] : ['#666', '#444', '#222']}
          style={styles.levelButtonGradient}
        >
          <Text style={[
            styles.levelButtonText,
            level > gameData.unlockedLevels && styles.lockedButtonText
          ]}>
            {level <= gameData.unlockedLevels ? `LEVEL ${level}` : '🔒'}
          </Text>
        </LinearGradient>
      </TouchableOpacity>
    ));
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <ImageBackground
      source={{ uri: 'https://images.unsplash.com/photo-1446776877081-d282a0f896e2?w=800' }}
      style={styles.container}
    >
      <StatusBar barStyle="light-content" backgroundColor="#000" />
      
      <LinearGradient
        colors={['rgba(0,0,0,0.7)', 'rgba(0,0,50,0.8)', 'rgba(0,0,0,0.9)']}
        style={styles.overlay}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>COSMIC RUNNER</Text>
          <Text style={styles.subtitle}>Navigate the Stars</Text>
        </View>

        {/* Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>⭐ {gameData.coins}</Text>
            <Text style={styles.statLabel}>Coins</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>❤️ {gameData.lives}</Text>
            <Text style={styles.statLabel}>Lives</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>🏆 {gameData.highScore}</Text>
            <Text style={styles.statLabel}>High Score</Text>
          </View>
        </View>

        {/* Level Selection */}
        <View style={styles.levelsContainer}>
          <Text style={styles.sectionTitle}>SELECT LEVEL</Text>
          <View style={styles.levelButtonsContainer}>
            {renderLevelButtons()}
          </View>
        </View>

        {/* Store Button */}
        <TouchableOpacity style={styles.storeButton} onPress={handleStorePress}>
          <LinearGradient
            colors={['#ff6b6b', '#ee5a24', '#c44569']}
            style={styles.storeButtonGradient}
          >
            <Text style={styles.storeButtonText}>🛒 STORE</Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* AdMob Banner */}
        <View style={styles.adContainer}>
          <AdMobBanner
            bannerSize="fullBanner"
            adUnitID="ca-app-pub-3940256099942544/6300978111" // Test banner ID
            servePersonalizedAds={true}
            onDidFailToReceiveAdWithError={(error) => console.log('Banner ad error:', error)}
          />
        </View>
      </LinearGradient>
    </ImageBackground>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    paddingHorizontal: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  loadingText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  header: {
    alignItems: 'center',
    marginTop: 60,
    marginBottom: 40,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    textShadowColor: '#000',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#ccc',
    marginTop: 5,
    textAlign: 'center',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 40,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 15,
    padding: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  statLabel: {
    fontSize: 12,
    color: '#ccc',
    marginTop: 5,
  },
  levelsContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
    marginBottom: 30,
  },
  levelButtonsContainer: {
    alignItems: 'center',
  },
  levelButton: {
    width: width * 0.8,
    height: 60,
    marginBottom: 15,
    borderRadius: 30,
    overflow: 'hidden',
  },
  levelButtonGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  lockedButton: {
    opacity: 0.6,
  },
  lockedButtonText: {
    fontSize: 24,
  },
  storeButton: {
    width: width * 0.6,
    height: 50,
    alignSelf: 'center',
    marginBottom: 20,
    borderRadius: 25,
    overflow: 'hidden',
  },
  storeButtonGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  storeButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  adContainer: {
    alignItems: 'center',
    marginBottom: 10,
  },
});

export default MenuScreen;
```
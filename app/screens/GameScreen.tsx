```typescript
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  Alert,
  AppState,
  AppStateStatus,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AdMobInterstitial } from 'expo-ads-admob';
import GameEngine from '../components/GameEngine/GameEngine';
import { useGameState } from '../hooks/useGameState';
import { LEVELS } from '../config/levels';

interface GameScreenProps {
  level: number;
  onGameOver: (score: number, coins: number, completed: boolean) => void;
  onBackToMenu: () => void;
}

const { width, height } = Dimensions.get('window');

const GameScreen: React.FC<GameScreenProps> = ({ level, onGameOver, onBackToMenu }) => {
  const [isPaused, setIsPaused] = useState(false);
  const [showPauseMenu, setShowPauseMenu] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const appState = useRef(AppState.currentState);
  const gameEngineRef = useRef<any>(null);

  const {
    score,
    coins,
    lives,
    gameOver,
    levelComplete,
    resetGame,
    updateScore,
    updateCoins,
    loseLife,
    completeLevel,
  } = useGameState();

  useEffect(() => {
    // Handle app state changes for auto-pause
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        // App came to foreground - resume if it was running
        if (gameStarted && !gameOver && !levelComplete) {
          // Don't auto-resume, let player choose
          setShowPauseMenu(true);
          setIsPaused(true);
        }
      } else if (nextAppState.match(/inactive|background/)) {
        // App went to background - auto pause
        if (gameStarted && !gameOver && !levelComplete && !isPaused) {
          handlePause();
        }
      }
      appState.current = nextAppState;
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    
    return () => {
      subscription?.remove();
    };
  }, [gameStarted, gameOver, levelComplete, isPaused]);

  useEffect(() => {
    // Handle game over
    if (gameOver || levelComplete) {
      handleGameEnd();
    }
  }, [gameOver, levelComplete]);

  /**
   * Start the game
   */
  const handleStartGame = useCallback((): void => {
    setGameStarted(true);
    setIsPaused(false);
    setShowPauseMenu(false);
    resetGame();
  }, [resetGame]);

  /**
   * Pause the game
   */
  const handlePause = useCallback((): void => {
    setIsPaused(true);
    setShowPauseMenu(true);
    if (gameEngineRef.current) {
      gameEngineRef.current.pause();
    }
  }, []);

  /**
   * Resume the game
   */
  const handleResume = useCallback((): void => {
    setIsPaused(false);
    setShowPauseMenu(false);
    if (gameEngineRef.current) {
      gameEngineRef.current.resume();
    }
  }, []);

  /**
   * Restart the current level
   */
  const handleRestart = useCallback((): void => {
    resetGame();
    setGameStarted(true);
    setIsPaused(false);
    setShowPauseMenu(false);
  }, [resetGame]);

  /**
   * Handle game end (game over or level complete)
   */
  const handleGameEnd = useCallback(async (): Promise<void> => {
    try {
      // Save high score
      const savedData = await AsyncStorage.getItem('gameData');
      if (savedData) {
        const gameData = JSON.parse(savedData);
        if (score > gameData.highScore) {
          gameData.highScore = score;
        }
        
        // Add coins and update lives
        gameData.coins += coins;
        if (gameOver && lives <= 0) {
          // Lost all lives, but don't go below 0
          gameData.lives = Math.max(0, gameData.lives - 1);
        } else if (levelComplete) {
          // Completed level, unlock next level
          gameData.unlockedLevels = Math.max(gameData.unlockedLevels, level + 1);
          // Bonus coins for level completion
          gameData.coins += level * 10;
        }
        
        await AsyncStorage.setItem('gameData', JSON.stringify(gameData));
      }

      // Show interstitial ad (not too aggressive - only on level complete or every few game overs)
      if (levelComplete || (gameOver && Math.random() < 0.3)) {
        try {
          const isReady = await AdMobInterstitial.getIsReadyAsync();
          if (isReady) {
            await AdMobInterstitial.showAdAsync();
            // Prepare next ad
            await AdMobInterstitial.requestAdAsync({ servePersonalizedAds: true });
          }
        } catch (adError) {
          console.log('Interstitial ad error:', adError);
        }
      }

      // Delay before calling onGameOver to allow for ad display
      setTimeout(() => {
        onGameOver(score, coins, levelComplete);
      }, 1000);
      
    } catch (error) {
      console.error('Error handling game end:', error);
      onGameOver(score, coins, levelComplete);
    }
  }, [score, coins, lives, gameOver, levelComplete, level, onGameOver]);

  /**
   * Handle collision with obstacle
   */
  const handleCollision = useCallback((): void => {
    loseLife();
    // Add visual feedback here (screen shake, particle effects, etc.)
  }, [loseLife]);

  /**
   * Handle coin collection
   */
  const handleCoinCollect = useCallback((): void => {
    updateCoins(1);
    updateScore(10);
  }, [updateCoins, updateScore]);

  /**
   * Handle reaching level end
   */
  const handleLevelEnd = useCallback((): void => {
    completeLevel();
  }, [completeLevel]);

  /**
   * Render pause menu overlay
   */
  const renderPauseMenu = (): JSX.Element | null => {
    if (!showPauseMenu) return null;

    return (
      <View style={styles.pauseOverlay}>
        <View style={styles.pauseMenu}>
          <Text style={styles.pauseTitle}>GAME PAUSED</Text>
          
          <TouchableOpacity style={styles.menuButton} onPress={handleResume}>
            <Text style={styles.menuButtonText}>RESUME</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.menuButton} onPress={handleRestart}>
            <Text style={styles.menuButtonText}>RESTART</Text>
          </TouchableOpacity>
          
          <TouchableOpacity style={[styles.menuButton, styles.exitButton]} onPress={onBackToMenu}>
            <Text style={styles.menuButtonText}>EXIT TO MENU</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  /**
   * Render game UI (score, lives, etc.)
   */
  const renderGameUI = (): JSX.Element => (
    <View style={styles.gameUI}>
      <View style={styles.topUI}>
        <View style={styles.statsRow}>
          <Text style={styles.statText}>Score: {score}</Text>
          <Text style={styles.statText}>Coins: {coins}</Text>
          <Text style={styles.statText}>Lives: {lives}</Text>
        </View>
        
        <TouchableOpacity style={styles.pauseButton} onPress={handlePause}>
          <Text style={styles.pauseButtonText}>⏸️</Text>
        </TouchableOpacity>
      </View>
      
      <View style={styles.levelIndicator}>
        <Text style={styles.levelText}>LEVEL {level}</Text>
      </View>
    </View>
  );

  /**
   * Render start screen
   */
  const renderStartScreen = (): JSX.Element => (
    <View style={styles.startOverlay}>
      <View style={styles.startMenu}>
        <Text style={styles.startTitle}>LEVEL {level}</Text>
        <Text style={styles.startSubtitle}>{LEVELS[level - 1]?.name || 'Unknown Level'}</Text>
        <Text style={styles.startDescription}>
          Tap to jump and avoid obstacles!{'\n'}
          Collect coins for bonus points!
        </Text>
        
        <TouchableOpacity style={styles.startButton} onPress={handleStartGame}>
          <Text style={styles.startButtonText}>START GAME</Text>
        </TouchableOpacity>
        
        <TouchableOpacity style={styles.backButton} onPress={onBackToMenu}>
          <Text style={styles.backButtonText}>← BACK TO MENU</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar style="light" backgroundColor="#000" />
      
      {/* Game Engine */}
      <GameEngine
        ref={gameEngineRef}
        level={level}
        isPaused={isPaused}
        onCollision={handleCollision}
        onCoinCollect={handleCoinCollect}
        onLevelEnd={handleLevelEnd}
        onScoreUpdate={updateScore}
      />
      
      {/* Game UI */}
      {gameStarted && renderGameUI()}
      
      {/* Start Screen */}
      {!gameStarted && renderStartScreen()}
      
      {/* Pause Menu */}
      {renderPauseMenu()}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  gameUI: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
  },
  topUI: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 15,
  },
  statText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  pauseButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pauseButtonText: {
    fontSize: 18,
  },
  levelIndicator: {
    alignItems: 'center',
  },
  levelText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  startOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 200,
  },
  startMenu: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    maxWidth: width * 0.8,
  },
  startTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 10,
  },
  startSubtitle: {
    fontSize: 18,
    color: '#ccc',
    marginBottom: 20,
  },
  startDescription: {
    fontSize: 14,
    color: '#aaa',
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 20,
  },
  startButton: {
    backgroundColor: '#4CAF50',
    paddingHorizontal: 40,
    paddingVertical: 15,
    borderRadius: 25,
    marginBottom: 15,
  },
  startButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  backButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backButtonText: {
    color: '#ccc',
    fontSize: 14,
  },
  pauseOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 300,
  },
  pauseMenu: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 20,
    padding: 30,
    alignItems: 'center',
    minWidth: width * 0.6,
  },
  pauseTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 30,
  },
  menuButton: {
    backgroundColor: '#2196F3',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 20,
    marginBottom: 15,
    minWidth: 150,
    alignItems: 'center',
  },
  exitButton: {
    backgroundColor: '#f44336',
  },
  menuButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});

export default GameScreen;
```
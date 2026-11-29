import { useState } from 'react';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

const DANEGRAM_URL = 'https://danegram.pages.dev/';

export default function HomeScreen() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  return (
    <SafeAreaView style={styles.safe}>
      {error ? (
        <View style={styles.error}>
          <Text style={styles.brand}>DANEGRAM</Text>
          <Text style={styles.message}>DANEGRAM could not load. Check your internet connection and try again.</Text>
          <Text style={styles.retry} onPress={() => { setError(false); setLoading(true); }}>Try again</Text>
        </View>
      ) : (
        <WebView
          source={{ uri: DANEGRAM_URL }}
          style={styles.web}
          originWhitelist={['*']}
          javaScriptEnabled
          domStorageEnabled
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          pullToRefreshEnabled
          startInLoadingState
          onLoadStart={() => { setLoading(true); setError(false); }}
          onLoadEnd={() => setLoading(false)}
          onError={() => { setLoading(false); setError(true); }}
          renderLoading={() => (
            <View style={styles.loading}>
              <Text style={styles.brand}>DANEGRAM</Text>
              <ActivityIndicator size="large" color="#12bdf4" />
              <Text style={styles.loadingText}>Connecting with your world…</Text>
            </View>
          )}
          setSupportMultipleWindows={false}
          allowsBackForwardNavigationGestures
        />
      )}
      {loading && !error ? (
        <View pointerEvents="none" style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#12bdf4" />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#06152f' },
  web: { flex: 1, backgroundColor: '#ffffff' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, backgroundColor: '#06152f' },
  loadingOverlay: { position: 'absolute', top: 12, right: 12, backgroundColor: 'rgba(6,21,47,0.75)', borderRadius: 24, padding: 8 },
  brand: { color: '#ffffff', fontSize: 28, fontWeight: '900', letterSpacing: 1.5 },
  loadingText: { color: '#d8f5ff', fontSize: 14 },
  error: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 20, backgroundColor: '#06152f' },
  message: { color: '#ffffff', textAlign: 'center', fontSize: 16, lineHeight: 24 },
  retry: { color: '#ffffff', backgroundColor: '#087fe5', overflow: 'hidden', paddingHorizontal: 28, paddingVertical: 14, borderRadius: 12, fontWeight: '800' }
});

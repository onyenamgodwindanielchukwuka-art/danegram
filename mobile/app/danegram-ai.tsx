import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import { supabase } from '../src/lib/supabase';

type Message = { id: string; role: 'user' | 'assistant'; content: string };

const aiEnabled = Constants.expoConfig?.extra?.danegramAiEnabled === true;

export default function DanegramAIScreen() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([
    { id: 'welcome', role: 'assistant', content: 'Hello! I’m Danegram AI. I’m being connected to DANEGRAM services. You can explore this assistant screen, but live AI replies will be available when the secure assistant service is deployed.' }
  ]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send() {
    const prompt = draft.trim();
    if (!prompt || busy) return;
    if (!aiEnabled) {
      setError('DANEGRAM AI is being prepared. Live answers will be enabled after API billing and server-side protections are configured. You can preview this screen now; no paid AI request will be sent.');
      return;
    }
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setError('Please sign in again to use Danegram AI.'); return; }
    const userMessage: Message = { id: 'u-' + Date.now(), role: 'user', content: prompt };
    setMessages(current => [...current, userMessage]);
    setDraft('');
    setError('');
    setBusy(true);
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('danegram-ai', { body: { message: prompt } });
      if (invokeError) throw invokeError;
      if (data?.error) throw new Error(String(data.error));
      const answer = typeof data?.reply === 'string' ? data.reply : typeof data?.message === 'string' ? data.message : '';
      if (!answer) throw new Error('The Danegram AI service returned no reply.');
      setMessages(current => [...current, { id: 'a-' + Date.now(), role: 'assistant', content: answer }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Danegram AI is not available yet. Please try again later.');
    } finally {
      setBusy(false);
    }
  }

  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>‹ Back</Text></Pressable>
      <View style={styles.brandWrap}><Text style={styles.brand}>DANEGRAM AI</Text><Text style={styles.sub}>Your assistant across DANEGRAM</Text></View>
      <View style={{ width: 42 }} />
    </View>
    {!aiEnabled && <View style={styles.notice}><Text style={styles.noticeTitle}>Preview mode — live AI is paused</Text><Text style={styles.noticeText}>The chat interface is ready for testing. No paid AI requests will be sent until DANEGRAM enables this feature.</Text></View>}
    <ScrollView contentContainerStyle={styles.messages}>
      {messages.map(item => <View key={item.id} style={[styles.bubble, item.role === 'user' ? styles.userBubble : styles.aiBubble]}>
        <Text style={styles.role}>{item.role === 'user' ? 'YOU' : 'DANEGRAM AI'}</Text>
        <Text style={styles.message}>{item.content}</Text>
      </View>)}
      {busy && <View style={styles.typing}><ActivityIndicator color="#3157d5" /><Text style={styles.sub}>Danegram AI is thinking…</Text></View>}
      {!!error && <Text style={styles.error}>{error}</Text>}
    </ScrollView>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.composer}>
        <TextInput value={draft} onChangeText={setDraft} placeholder="Ask Danegram AI anything…" placeholderTextColor="#8992a5" multiline style={styles.input} editable={!busy} />
        <Pressable style={[styles.send, (!draft.trim() || busy) && styles.disabled]} onPress={send} disabled={!draft.trim() || busy}>
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:'#f4f6fb'},
  header:{minHeight:68,backgroundColor:'#fff',paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#e7eaf2'},
  back:{color:'#2449c7',fontWeight:'800',fontSize:15,width:42},
  brandWrap:{alignItems:'center'},
  brand:{color:'#2449c7',fontWeight:'900',fontSize:18,letterSpacing:.4},
  sub:{color:'#7b8498',fontSize:11,marginTop:3},
  notice:{margin:12,marginBottom:0,padding:13,borderRadius:12,backgroundColor:'#fff7df',borderWidth:1,borderColor:'#f1d78b'},
  noticeTitle:{color:'#72510b',fontWeight:'900',fontSize:13},
  noticeText:{color:'#72510b',fontSize:12,lineHeight:18,marginTop:4},
  messages:{padding:16,gap:12,flexGrow:1},
  bubble:{maxWidth:'88%',padding:14,borderRadius:17,gap:6},
  aiBubble:{alignSelf:'flex-start',backgroundColor:'#fff',borderBottomLeftRadius:5},
  userBubble:{alignSelf:'flex-end',backgroundColor:'#2449c7',borderBottomRightRadius:5},
  role:{fontSize:10,fontWeight:'900',color:'#7b8498',letterSpacing:.6},
  message:{fontSize:15,lineHeight:22,color:'#17213b'},
  typing:{flexDirection:'row',alignItems:'center',gap:9,padding:10},
  composer:{backgroundColor:'#fff',padding:12,flexDirection:'row',alignItems:'flex-end',gap:9,borderTopWidth:1,borderTopColor:'#e7eaf2'},
  input:{flex:1,maxHeight:110,minHeight:44,borderWidth:1,borderColor:'#dfe4ee',borderRadius:14,paddingHorizontal:13,paddingVertical:11,color:'#17213b',backgroundColor:'#fafbfe'},
  send:{backgroundColor:'#2449c7',paddingHorizontal:17,paddingVertical:14,borderRadius:13},
  sendText:{color:'#fff',fontWeight:'800'},
  disabled:{opacity:.45},
  error:{color:'#a23a28',backgroundColor:'#fff1ef',padding:12,borderRadius:10,lineHeight:19}
});

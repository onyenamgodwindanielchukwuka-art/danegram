import { useCallback,useEffect,useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { ActivityIndicator,Alert,AppState,FlatList,Pressable,RefreshControl,SafeAreaView,StyleSheet,Text,TextInput,View } from 'react-native';
import { useLocalSearchParams,useRouter } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { createClientMessageId, enqueueTextMessage, markPendingTextAttempt, readConversationSnapshot, readPendingTextMessages, removePendingTextMessage, saveConversationSnapshot } from '../../src/lib/offline';
type Message={id:string;sender_id:string;content:string|null;media_url:string|null;media_type:string|null;created_at:string|null;deleted_for_everyone_at?:string|null};
export default function ChatScreen(){
 const {id}=useLocalSearchParams<{id:string}>();const router=useRouter();
 const [rows,setRows]=useState<Message[]>([]);const [userId,setUserId]=useState('');const [loading,setLoading]=useState(true);const [refreshing,setRefreshing]=useState(false);const [error,setError]=useState('');const [offlineCopy,setOfflineCopy]=useState(false);const [draft,setDraft]=useState('');const [sending,setSending]=useState(false);const [pendingCount,setPendingCount]=useState(0);
 const load=useCallback(async()=>{
  setError('');const {data:auth}=await supabase.auth.getUser();if(!auth.user){setError('Please sign in again.');setLoading(false);setRefreshing(false);return;}setUserId(auth.user.id);
  const {data,error:qErr}=await supabase.from('messages').select('id,sender_id,content,media_url,media_type,created_at,deleted_for_everyone_at').eq('conversation_id',id).order('created_at',{ascending:true}).limit(100);
  if(qErr){
   try{
    const cached=await readConversationSnapshot(auth.user.id,id);
    if(cached.length){setRows(cached.map(m=>({...m,media_url:null})) as Message[]);setOfflineCopy(true);setError('Offline copy · saved messages only. Attachments and live receipts need internet.');}
    else {setError('Messages unavailable: '+qErr.message);setRows([]);}
   }catch(cacheError){setError('Messages unavailable: '+qErr.message);setRows([]);}
  }else{
   const fresh=(data||[]) as Message[];setRows(fresh);setOfflineCopy(false);
   void saveConversationSnapshot(auth.user.id,id,fresh.map(m=>({id:m.id,conversation_id:id,sender_id:m.sender_id,content:m.content,media_type:m.media_type,created_at:m.created_at,deleted_for_everyone_at:m.deleted_for_everyone_at}))).catch(cacheError=>console.warn('DANEGRAM offline message cache:',cacheError));
  }
  const queued=await readPendingTextMessages(auth.user.id).catch(()=>[]);
  const forThisChat=queued.filter(item=>item.conversationId===id);
  setPendingCount(queued.length);
  if(forThisChat.length){
   setRows(current=>{
    const ids=new Set(current.map(message=>message.id));
    const additions=forThisChat.filter(item=>!ids.has(item.clientMessageId)).map(item=>({id:item.clientMessageId,sender_id:item.senderId,content:item.content,media_url:null,media_type:null,created_at:item.createdAt}));
    return [...current,...additions].sort((a,b)=>String(a.created_at||'').localeCompare(String(b.created_at||'')));
   });
  }
  setLoading(false);setRefreshing(false);
 },[id]);
 useEffect(()=>{load();},[load]);
 const syncPending=useCallback(async()=>{
  if(!userId)return;
  const connectivity=await NetInfo.fetch();
  if(!connectivity.isConnected||connectivity.isInternetReachable===false)return;
  const pending=await readPendingTextMessages(userId).catch(()=>[]);
  setPendingCount(pending.length);
  for(const item of pending){
   const {error:sendError}=await supabase.from('messages').upsert({
    conversation_id:item.conversationId,
    sender_id:item.senderId,
    content:item.content,
    created_at:item.createdAt,
    client_message_id:item.clientMessageId
   },{onConflict:'sender_id,client_message_id',ignoreDuplicates:true});
   if(sendError){await markPendingTextAttempt(item.clientMessageId,sendError.message);continue;}
   await removePendingTextMessage(userId,item.clientMessageId);
  }
  const remaining=await readPendingTextMessages(userId).catch(()=>[]);
  setPendingCount(remaining.length);
  if(remaining.length===0)load();
 },[userId,load]);
 const sendText=useCallback(async()=>{
  const content=draft.trim();if(!content||!userId||sending)return;
  setSending(true);
  const item={clientMessageId:createClientMessageId(),accountId:userId,conversationId:id,senderId:userId,content,createdAt:new Date().toISOString()};
  try{
   await enqueueTextMessage(item);setDraft('');
   setRows(current=>[...current,{id:item.clientMessageId,sender_id:userId,content,media_url:null,media_type:null,created_at:item.createdAt}]);
   setPendingCount(count=>count+1);
   await syncPending();
  }catch(error){Alert.alert('Message not saved',error instanceof Error?error.message:'Please try again.');}
  finally{setSending(false);}
 },[draft,userId,sending,id,syncPending]);
 useEffect(()=>{if(userId)syncPending();},[userId,syncPending]);
 useEffect(()=>{
  const appStateSub=AppState.addEventListener('change',state=>{if(state==='active')syncPending();});
  const netInfoUnsubscribe=NetInfo.addEventListener(state=>{
   if(state.isConnected&&state.isInternetReachable!==false)syncPending();
  });
  return ()=>{appStateSub.remove();netInfoUnsubscribe();};
 },[syncPending]);

 const act=(m:Message)=>{
  const own=m.sender_id===userId;
  const options=[{text:'Delete for me',onPress:async()=>{
   const {error}=await supabase.rpc('danegram_hide_message_for_self',{p_message_id:m.id});
   if(error)Alert.alert('Could not delete',error.message);else load();
  }}];
  if(own&&!m.deleted_for_everyone_at)options.push({text:'Delete for everyone',style:'destructive',onPress:async()=>{
   const {data,error}=await supabase.functions.invoke('danegram-delete-chat-media',{body:{kind:'message',id:m.id}});
   if(error)Alert.alert('Could not delete',error.message);
   else if(data?.error)Alert.alert('Could not delete',data.error);
   else {if(data?.storageDeleted===false)Alert.alert('Message deleted','The message was removed, but its attachment needs administrator cleanup.');load();}
  }} as any);
  options.push({text:'Cancel',style:'cancel'} as any);
  Alert.alert('Message options','Choose how to delete this message.',options as any);
 };
 const render=({item:m}:{item:Message})=>{
  const own=m.sender_id===userId;const deleted=!!m.deleted_for_everyone_at;
  return <Pressable onLongPress={()=>!deleted&&act(m)} delayLongPress={350} style={[styles.bubble,own?styles.mine:styles.theirs]}>
   <Text style={[styles.body,deleted&&styles.deleted]}>{deleted?'This message was deleted':m.content||(m.media_type==='audio'||m.media_type==='voice'?'🎤 Voice message':m.media_type==='video'?'🎬 Video':m.media_url?'📎 Attachment':'')}</Text>
   {!!m.media_url&&!deleted&&<Text style={styles.media}>Attachment · open in DANEGRAM web</Text>}
   <Text style={styles.time}>{m.created_at?new Date(m.created_at).toLocaleTimeString():''} · Hold to delete</Text>
  </Pressable>;
 };
 return <SafeAreaView style={styles.safe}><View style={styles.header}><Pressable onPress={()=>router.back()}><Text style={styles.link}>‹ Back</Text></Pressable><Text style={styles.title}>{offlineCopy?'Conversation · Offline':'Conversation'}</Text><Pressable onPress={()=>{setRefreshing(true);load();}}><Text style={styles.link}>Refresh</Text></Pressable></View>
 {loading?<View style={styles.center}><ActivityIndicator size="large" color="#2449c7"/></View>:<><FlatList data={rows} keyExtractor={m=>m.id} renderItem={render} contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{setRefreshing(true);load();}}/>} ListEmptyComponent={<Text style={styles.empty}>{error||'No messages yet.'}</Text>}/>{pendingCount>0&&<Text style={styles.pending}>{pendingCount} message{pendingCount===1?'':'s'} waiting to sync · Open DANEGRAM when connected</Text>}<View style={styles.composer}><TextInput value={draft} onChangeText={setDraft} placeholder="Write a message…" multiline style={styles.input} editable={!sending}/><Pressable onPress={sendText} disabled={!draft.trim()||sending} style={[styles.send,(!draft.trim()||sending)&&styles.sendDisabled]}><Text style={styles.sendText}>{sending?'…':'Send'}</Text></Pressable></View></>}
 </SafeAreaView>;
}
const styles=StyleSheet.create({safe:{flex:1,backgroundColor:'#f4f6fb'},header:{height:58,paddingHorizontal:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#fff'},link:{color:'#2449c7',fontWeight:'700'},title:{fontSize:18,fontWeight:'900',color:'#17213b'},list:{padding:14,gap:9,flexGrow:1},bubble:{maxWidth:'84%',padding:12,borderRadius:15,gap:5},mine:{alignSelf:'flex-end',backgroundColor:'#dfe7ff'},theirs:{alignSelf:'flex-start',backgroundColor:'#fff'},body:{color:'#1e2941',fontSize:15},deleted:{color:'#858da0',fontStyle:'italic'},media:{color:'#3157c7',fontSize:12},time:{fontSize:10,color:'#7f899d',textAlign:'right'},empty:{textAlign:'center',color:'#778096',marginTop:50},center:{flex:1,alignItems:'center',justifyContent:'center'},composer:{flexDirection:'row',alignItems:'flex-end',gap:9,padding:12,backgroundColor:'#fff',borderTopWidth:1,borderTopColor:'#e7eaf1'},input:{flex:1,minHeight:42,maxHeight:110,borderRadius:18,backgroundColor:'#f1f3f8',paddingHorizontal:14,paddingVertical:10,color:'#1e2941'},send:{backgroundColor:'#2449c7',borderRadius:18,paddingHorizontal:18,paddingVertical:12},sendDisabled:{opacity:0.45},sendText:{color:'#fff',fontWeight:'800'},pending:{fontSize:11,color:'#8a6417',textAlign:'center',paddingVertical:6,backgroundColor:'#fff7df'}});

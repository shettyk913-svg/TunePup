import type { Song } from '../types';
async function request<T>(url:string, init?:RequestInit):Promise<T>{
 const res=await fetch(url,init); const data=await res.json().catch(()=>({error:'Unexpected server response'}));
 if(!res.ok) throw new Error(data.error||'Request failed'); return data as T;
}
export type ChatTurn={role:'user'|'model';text:string};
export type ChatResponse={reply:string;action:'none'|'identify'|'search'|'history'|'favourites';searchQuery:string;songs:Song[]};
export const searchSongs=(q:string)=>request<{songs:Song[]}>(`/api/search?q=${encodeURIComponent(q)}`);
export const discoverSongs=()=>request<{songs:Song[]}>('/api/discover');
export const recognize=(blob:Blob,filename='recording.webm')=>{const f=new FormData(); f.append('audio',blob,filename); return request<{song:Song|null;message?:string}>('/api/recognize',{method:'POST',body:f});};
export const sendChat=(message:string,history:ChatTurn[],appContext:{currentPage:string;favouritesCount:number;historyCount:number})=>request<ChatResponse>('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message,history,appContext})});

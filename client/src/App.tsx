import {useEffect,useMemo,useState} from 'react';
import {Headphones,Home,Mic,Search,Heart,History,Sun,Moon,Menu,X,Music2,Shuffle,ArrowRight,Trash2} from 'lucide-react';
import {motion,AnimatePresence} from 'framer-motion';
import type {Song} from './types'; import {discoverSongs,searchSongs} from './services/api';
import {useStored} from './hooks/useStorage'; import DogMascot from './components/DogMascot'; import SongResultCard from './components/SongResultCard'; import MicrophoneRecognition from './components/MicrophoneRecognition'; import ChatWidget from './components/ChatWidget';

type Page='Home'|'Listen'|'Search'|'Favourites'|'History';
export default function App(){
 const [page,setPage]=useState<Page>('Home'),[dark,setDark]=useStored('tp-theme',true),[favs,setFavs]=useStored<Song[]>('tp-favs',[]),[history,setHistory]=useStored<Song[]>('tp-history',[]);
 const [query,setQuery]=useState(''),[results,setResults]=useState<Song[]>([]),[discover,setDiscover]=useState<Song[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[menu,setMenu]=useState(false),[language,setLanguage]=useState('All'),[mood,setMood]=useState('All');
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';},[dark]);
 useEffect(()=>{discoverSongs().then(r=>setDiscover(r.songs)).catch(()=>setDiscover([]))},[]);
 const addHistory=(s:Song)=>setHistory(old=>[s,...old.filter(x=>x.id!==s.id)].slice(0,30));
 const toggleFav=(s:Song)=>setFavs(old=>old.some(x=>x.id===s.id)?old.filter(x=>x.id!==s.id):[s,...old]);
 const confirm=(s:Song)=>{addHistory(s);setPage('History')};
 const runSearch=async(q=query)=>{if(!q.trim())return;setLoading(true);setError('');setPage('Search');try{const r=await searchSongs(q);setResults(r.songs);if(!r.songs.length)setError('No matches yet. Try a song title, artist or a lyric you remember.')}catch(e){setError(e instanceof Error?e.message:'Search failed. Is the server running?')}finally{setLoading(false)}};
 const nav:Page[]=['Home','Listen','Search','Favourites','History'];
 const icons=[Home,Mic,Search,Heart,History];
 const visible=useMemo(()=>discover.filter(s=>(language==='All'||s.language===language)),[discover,language]);
 const cards=(songs:Song[])=> <div className="song-grid">{songs.map(s=><SongResultCard key={s.id} song={s} favourite={favs.some(f=>f.id===s.id)} onFavourite={()=>toggleFav(s)} onConfirm={()=>confirm(s)}/>)}</div>;
 const go=(p:Page)=>{setPage(p);setMenu(false)};
 return <div className="app-shell">
 <header className="header"><button className="brand" onClick={()=>go('Home')}><span className="brand-dog"><DogMascot small/></span><span>Tune<span className="brand-accent">Pup</span></span></button>
 <nav className="desktop-nav">{nav.map((n,i)=>{const I=icons[i];return <button key={n} className={page===n?'nav-link active':'nav-link'} onClick={()=>go(n)}><I size={16}/>{n}</button>})}</nav>
 <div className="header-actions"><button className="theme-btn" onClick={()=>setDark(!dark)} aria-label="Toggle theme">{dark?<Sun size={18}/>:<Moon size={18}/>}</button><button className="mobile-menu" onClick={()=>setMenu(!menu)} aria-label="Toggle navigation">{menu?<X/>:<Menu/>}</button></div>
 </header>
 {menu&&<nav className="mobile-nav">{nav.map((n,i)=>{const I=icons[i];return <button key={n} onClick={()=>go(n)}><I size={17}/>{n}</button>})}</nav>}
 <main className="main">
 <AnimatePresence mode="wait"><motion.div key={page} initial={{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={{opacity:0,y:-8}} transition={{duration:.2}}>
 {page==='Home'&&<><section className="hero"><div className="hero-copy"><span className="eyebrow">YOUR LITTLE MUSIC DETECTIVE</span><h1>Hey! Let’s find<br/><span>that song.</span></h1><p>Play it, hum it, or type what you remember.</p><div className="hero-actions"><button className="primary-btn" onClick={()=>go('Listen')}><Mic size={17}/> Listen with microphone</button><button className="secondary-btn" onClick={()=>go('Search')}><Search size={17}/> Search by typing</button></div></div><div className="hero-art"><div className="vinyl"><div className="vinyl-center"><Headphones size={27}/></div></div><DogMascot/></div></section>
 <section className="section"><div className="section-heading"><div><span className="eyebrow">PICK UP WHERE YOU LEFT OFF</span><h2>Recently identified</h2></div><button className="text-btn" onClick={()=>go('History')}>View history <ArrowRight size={15}/></button></div>{history.length?cards(history.slice(0,4)):<div className="empty-strip"><Music2/><span>Your identified songs will show up here.</span></div>}</section>
 <section className="section"><div className="section-heading"><div><span className="eyebrow">A LITTLE INSPIRATION</span><h2>Discover something good</h2></div><button className="text-btn" onClick={()=>{setQuery('popular songs');runSearch('popular songs')}}><Shuffle size={15}/> Explore</button></div>{discover.length?cards(discover.slice(0,4)):<div className="empty-strip">Start the server to load discovery songs.</div>}</section>
 <section className="browse section"><h2>Browse by language</h2><div className="chip-row">{['Hindi','English','Tamil','Kannada','Telugu'].map(x=><button className="browse-chip" key={x} onClick={()=>{setLanguage(x);go('Search');setQuery(x+' songs');runSearch(x+' songs')}}>{x}<ArrowRight size={14}/></button>)}</div><h2 className="mood-heading">Find a mood</h2><div className="chip-row">{['Feel-good','Heartbreak','Chill','Workout','Romantic'].map(x=><button className="browse-chip" key={x} onClick={()=>{setQuery(x+' songs');runSearch(x+' songs')}}>{x}<ArrowRight size={14}/></button>)}</div></section></>}
 {page==='Listen'&&<MicrophoneRecognition onFound={s=>{addHistory(s);setResults([s])}}/>}
 {page==='Search'&&<section className="search-page"><span className="eyebrow">SEARCH YOUR MEMORY</span><h1>What do you remember?</h1><p className="muted">A lyric, an artist, a scene from the video — anything helps.</p>
 <form className="search-form" onSubmit={e=>{e.preventDefault();runSearch()}}><Search size={20}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Try “Hindi song with tum hi ho…”" aria-label="Search songs"/><button className="primary-btn" disabled={loading}>Search</button></form>
 <div className="filters"><span>Try:</span>{['Hindi','English','Tamil','romantic','90s hits'].map(x=><button key={x} onClick={()=>{setQuery(x);runSearch(x)}}>{x}</button>)}</div>
 <div className="section-heading result-heading"><h2>{loading?'Finding songs…':results.length?'Your matches':'Popular searches'}</h2></div>
 {loading?<div className="empty-strip">Searching the music catalogue…</div>:error?<div className="empty-strip">{error}<button className="text-btn" onClick={()=>setQuery('Hindi romantic songs')}>Try a suggestion</button></div>:results.length?cards(results):<div className="song-grid">{discover.slice(0,4).map(s=><SongResultCard key={s.id} song={s} favourite={favs.some(f=>f.id===s.id)} onFavourite={()=>toggleFav(s)} onConfirm={()=>confirm(s)}/>)}</div>}
 {query.length>2&&query.split(' ').length<3&&<p className="hint">Do you remember the language or any lyrics? Try adding one more clue.</p>}
 </section>}
 {page==='Favourites'&&<section className="library-page"><span className="eyebrow">YOUR COLLECTION</span><h1>Favourite songs</h1><p className="muted">The tracks you want to come back to.</p>{favs.length? <>{cards(favs)}<button className="text-btn clear-btn" onClick={()=>setFavs([])}><Trash2 size={15}/> Clear favourites</button></>:<div className="empty-strip"><Heart/>No favourites yet. Tap the heart on a song to save it.</div>}</section>}
 {page==='History'&&<section className="library-page"><span className="eyebrow">RECENTLY FOUND</span><h1>Your listening history</h1><p className="muted">Songs you’ve identified or confirmed.</p>{history.length? <>{cards(history)}<button className="text-btn clear-btn" onClick={()=>setHistory([])}><Trash2 size={15}/> Clear history</button></>:<div className="empty-strip"><History/>Nothing here yet. Find a song and it’ll appear here.</div>}</section>}
 </motion.div></AnimatePresence>
 </main><footer><div className="footer-brand"><Headphones size={17}/> TunePup</div><span>Made for the songs stuck in your head.</span><span className="footer-status"><i/> Music discovery, made simple</span></footer>
 <ChatWidget currentPage={page} favourites={favs} history={history} onNavigate={go} onSearch={q=>{setQuery(q);return runSearch(q);}} onToggleFavourite={toggleFav} onConfirmSong={addHistory}/>
 </div>
}

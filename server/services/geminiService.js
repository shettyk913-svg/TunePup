
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export async function findSongsWithGemini(query) {
  if (!ai) {
    const error = new Error(
      "Gemini is not configured. Add GEMINI_API_KEY to server/.env."
    );
    error.status = 503;
    throw error;
  }

  const prompt = `
You are TunePup, a music discovery search engine.

Find song suggestions matching this user query:
"${query}"

The query may contain:
- Song lyrics or remembered words
- Artist or song title
- Language
- Mood or genre
- Music video descriptions
- Era or decade

Return valid JSON only, in this format:

{
  "songs": [
    {
      "title": "Song title",
      "artist": "Artist name",
      "album": "",
      "year": "",
      "language": "",
      "reason": "Why this song matches"
    }
  ]
}

Rules:
1. Return up to 8 relevant song suggestions.
2. Prefer real, well-known songs.
3. Never invent song titles or artists.
4. If album or year is uncertain, leave it empty.
5. Do not invent album artwork or preview URLs.
6. If the query is too vague, return an empty songs array.
7. Match the language and lyrics carefully.
`;

  const response = await ai.models.generateContent({
   model: "gemini-3.5-flash-lite",
    contents: prompt,
    config: {
      responseMimeType: "application/json"
    }
  });

  const raw = response.text;

  if (!raw) {
    throw new Error("Gemini returned an empty response.");
  }

  let parsed;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Gemini returned an invalid response. Please retry.");
  }

  if (!Array.isArray(parsed.songs)) {
    throw new Error("Unexpected Gemini search response.");
  }

  return parsed.songs.slice(0, 8).map((song, index) => ({
    id: `gemini-${Date.now()}-${index}`,
    title: String(song.title || "Unknown title"),
    artist: String(song.artist || "Unknown artist"),
    album: String(song.album || ""),
    year: String(song.year || ""),
    artwork: "",
    duration: null,
    previewUrl: null,
    spotifyUrl: "",
    youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${song.title || ""} ${song.artist || ""}`
    )}`,
    language: String(song.language || ""),
    source: "live",
    sourceLabel: "Gemini suggestion",
    reason: String(song.reason || "")
  }));
}

export async function chatWithAssistant({
  message,
  history = [],
  appContext = {}
}) {
  if (!ai) {
    const error = new Error(
      "AI assistant is not configured. Add GEMINI_API_KEY to server/.env."
    );
    error.status = 503;
    throw error;
  }

  const cleanMessage = String(message || "").trim().slice(0, 800);
  if (!cleanMessage) {
    const error = new Error("Please enter a message.");
    error.status = 400;
    throw error;
  }

  const safeHistory = Array.isArray(history)
    ? history
        .slice(-10)
        .map(item => ({
          role: item?.role === "user" ? "user" : "model",
          text: String(item?.text || "").trim().slice(0, 600)
        }))
        .filter(item => item.text)
    : [];

  const favCount = Number(appContext?.favouritesCount) || 0;
  const historyCount = Number(appContext?.historyCount) || 0;
  const currentPage = String(appContext?.currentPage || "Home").slice(0, 30);

  const systemInstruction = `
You are TuneTrace Assistant (inside TunePup), a friendly, concise music assistant focused on songs, artists, lyrics, genres, and TuneTrace's features.

App features you can guide users to or trigger:
1. Identify a song (Listen page): record/listen to nearby audio via microphone for up to 12 seconds to identify a playing track.
2. Search by lyrics / memory (Search page): search by remembered lyrics, artist, song title, mood, language, or music video description.
3. Favourites: user's saved favourite songs (currently ${favCount} saved).
4. History: user's recently identified or confirmed songs (currently ${historyCount} in history).
Current page: ${currentPage}.

Respond ONLY with valid JSON matching this exact schema:
{
  "reply": "Friendly, helpful, concise response (1-3 short sentences).",
  "action": "none" | "identify" | "search" | "history" | "favourites",
  "searchQuery": "optional search query string if searching for songs or lyrics, else empty string",
  "songs": [
    {
      "title": "Exact song title",
      "artist": "Artist name",
      "album": "",
      "year": "",
      "language": ""
    }
  ]
}

Rules:
- Keep "reply" warm, natural, and concise (fit cleanly in a compact chat bubble).
- If the user asks about songs, lyrics, recommendations, or "what song goes like...", include up to 4 real, well-known matching songs in "songs" (never invent titles or artists).
- If the user explicitly asks to open/go to identify/listen, search, history, or favourites, set "action" accordingly; otherwise set "action" to "none".
- If the user asks something off-topic (not music or TuneTrace), politely steer back to music, songs, artists, or TuneTrace features.
- Never invent artwork URLs.
`;

  const contents = [
    ...safeHistory.map(turn => ({
      role: turn.role,
      parts: [{ text: turn.text }]
    })),
    {
      role: "user",
      parts: [{ text: cleanMessage }]
    }
  ];

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents,
    config: {
      systemInstruction,
      responseMimeType: "application/json"
    }
  });

  const raw = response.text;
  if (!raw) {
    throw new Error("Empty response from AI assistant.");
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      reply: raw.slice(0, 600),
      action: "none",
      searchQuery: "",
      songs: []
    };
  }

  const validActions = new Set(["none", "identify", "search", "history", "favourites"]);
  const action = validActions.has(parsed.action) ? parsed.action : "none";
  const songs = Array.isArray(parsed.songs)
    ? parsed.songs.slice(0, 4).map((song, index) => ({
        id: `chat-${Date.now()}-${index}`,
        title: String(song?.title || "Unknown title"),
        artist: String(song?.artist || "Unknown artist"),
        album: String(song?.album || ""),
        year: String(song?.year || ""),
        artwork: "",
        duration: null,
        previewUrl: null,
        spotifyUrl: "",
        youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(
          `${song?.title || ""} ${song?.artist || ""}`
        )}`,
        language: String(song?.language || ""),
        source: "live",
        sourceLabel: "TuneTrace AI"
      }))
    : [];

  return {
    reply: String(parsed.reply || "How can I help you with music today?"),
    action,
    searchQuery: String(parsed.searchQuery || "").slice(0, 180),
    songs
  };
}


import axios from "axios";
import { findSongsWithGemini } from "./geminiService.js";

const LRCLIB_URL = "https://lrclib.net/api/search";
const ITUNES_URL = "https://itunes.apple.com/search";

function formatLrclibSong(song) {
  return {
    id: `lrclib-${song.id}`,
    title: song.trackName || song.name || "Unknown title",
    artist: song.artistName || "Unknown artist",
    album: song.albumName || "",
    year: "",
    artwork: "",
    duration: song.duration || null,
    previewUrl: null,
    spotifyUrl: "",
    youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(
      `${song.trackName || song.name || ""} ${song.artistName || ""}`
    )}`,
    language: "",
    source: "live",
    sourceLabel: "LRCLIB catalogue match",
    reason: "Found in the LRCLIB database."
  };
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

async function addAlbumArtwork(song) {
  // Keep existing artwork if already available.
  if (song.artwork) return song;

  try {
    const { data } = await axios.get(ITUNES_URL, {
      params: {
        term: `${song.title} ${song.artist}`,
        entity: "song",
        country: "in",
        limit: 8
      },
      timeout: 10000
    });

    const results = data.results || [];
    const wantedTitle = normalize(song.title);
    const wantedArtist = normalize(song.artist);

    // Prefer a result matching both title and artist.
    const bestMatch = results
      .map(item => {
        const resultTitle = normalize(item.trackName);
        const resultArtist = normalize(item.artistName);

        let score = 0;

        if (resultTitle === wantedTitle) score += 10;
        else if (
          resultTitle.includes(wantedTitle) ||
          wantedTitle.includes(resultTitle)
        ) score += 4;

        if (resultArtist === wantedArtist) score += 8;
        else if (
          resultArtist.includes(wantedArtist) ||
          wantedArtist.includes(resultArtist)
        ) score += 3;

        return { item, score };
      })
      .sort((a, b) => b.score - a.score)
      .find(result => result.score >= 10);

    if (!bestMatch) {
      console.log("No exact artwork match:", song.title);
      return song;
    }

    let artwork = bestMatch.item.artworkUrl100 || "";

    // Request a larger album cover.
    artwork = artwork.replace(
      /100x100bb/g,
      "600x600bb"
    );

    return {
      ...song,
      artwork,
      album: song.album || bestMatch.item.collectionName || "",
      year: song.year || (
        bestMatch.item.releaseDate
          ? bestMatch.item.releaseDate.substring(0, 4)
          : ""
      )
    };
  } catch (error) {
    console.warn(
      "Artwork lookup failed:",
      song.title,
      error.message
    );

    return song;
  }
}

export async function addArtworkToSongs(songs) {
  return Promise.all(
    songs.map(song => addAlbumArtwork(song))
  );
}

export async function searchSongs(query) {
  const cleanQuery = String(query || "").trim();

  if (!cleanQuery) return [];

  if (cleanQuery.length > 180) {
    throw new Error("Search query is too long.");
  }

  // First: search LRCLIB.
  try {
    const { data } = await axios.get(LRCLIB_URL, {
      params: { q: cleanQuery },
      headers: {
        "User-Agent": "TunePup/1.0 (Music Discovery App)"
      },
      timeout: 15000
    });

    if (Array.isArray(data) && data.length > 0) {
      const songs = data
        .slice(0, 8)
        .map(formatLrclibSong);

      return await addArtworkToSongs(songs);
    }
  } catch (error) {
    console.warn("LRCLIB search unavailable:", error.message);
  }

  // Second: Gemini suggestions.
  const suggestions = await findSongsWithGemini(cleanQuery);

  const songs = suggestions.slice(0, 8).map(song => ({
    ...song,
    sourceLabel: "AI suggested match",
    reason: song.reason || "Possible match based on your search."
  }));

  return await addArtworkToSongs(songs);
}

export async function discoverSongs() {
  const songs = await findSongsWithGemini(
    "Recommend 8 popular and diverse songs across Hindi, English, Tamil, Kannada and Telugu music."
  );

  return await addArtworkToSongs(songs);
}

export async function getSong(id) {
  return null;
}

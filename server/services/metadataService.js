import axios from 'axios';
let cachedToken = null;
let tokenExpiry = 0;

export async function spotifyToken() {
  const id = process.env.SPOTIFY_CLIENT_ID, secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;
  const basic = Buffer.from(`${id}:${secret}`).toString('base64');
  const { data } = await axios.post('https://accounts.spotify.com/api/token',
    new URLSearchParams({ grant_type: 'client_credentials' }).toString(),
    { headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' } });
  cachedToken = data.access_token; tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken;
}
export function normalizeSpotify(item) {
  return {
    id: item.id, title: item.name, artist: item.artists?.map(a => a.name).join(', ') || '',
    album: item.album?.name || '', year: item.album?.release_date?.slice(0, 4) || '',
    artwork: item.album?.images?.[0]?.url || '', duration: item.duration_ms || null,
    previewUrl: item.preview_url || null, spotifyUrl: item.external_urls?.spotify || '',
    youtubeUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(item.name + ' ' + (item.artists?.[0]?.name || ''))}`,
    language: '', source: 'live'
  };
}

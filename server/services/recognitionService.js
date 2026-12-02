
import axios from "axios";
import crypto from "node:crypto";
import FormData from "form-data";

export async function recognizeAudio(file) {
  const host = process.env.ACRCLOUD_HOST;
  const accessKey = process.env.ACRCLOUD_ACCESS_KEY;
  const accessSecret = process.env.ACRCLOUD_ACCESS_SECRET;

  if (!host || !accessKey || !accessSecret) {
    throw new Error(
      "ACRCloud is not configured. Check ACRCLOUD_HOST, ACRCLOUD_ACCESS_KEY and ACRCLOUD_ACCESS_SECRET in server/.env."
    );
  }

  if (!file?.buffer || file.buffer.length === 0) {
    throw new Error("No audio recording was received.");
  }

  if (file.buffer.length > 5 * 1024 * 1024) {
    throw new Error("Recording is too large for recognition.");
  }

  const endpoint = "/v1/identify";
  const method = "POST";
  const dataType = "audio";
  const signatureVersion = "1";
  const timestamp = String(Math.floor(Date.now() / 1000));

  const stringToSign = [
    method,
    endpoint,
    accessKey,
    dataType,
    signatureVersion,
    timestamp
  ].join("\n");

  const signature = crypto
    .createHmac("sha1", accessSecret)
    .update(stringToSign)
    .digest("base64");

  const form = new FormData();

  form.append("sample", file.buffer, {
    filename: "recording.webm",
    contentType: file.mimetype || "audio/webm"
  });

  form.append("sample_bytes", String(file.buffer.length));
  form.append("access_key", accessKey);
  form.append("data_type", dataType);
  form.append("signature_version", signatureVersion);
  form.append("signature", signature);
  form.append("timestamp", timestamp);

  try {
    const cleanHost = host
      .replace(/^https?:\/\//, "")
      .replace(/\/+$/, "");

    const response = await axios.post(
      `https://${cleanHost}${endpoint}`,
      form,
      {
        headers: form.getHeaders(),
        timeout: 30000,
        maxBodyLength: 6 * 1024 * 1024
      }
    );

    const data = response.data;

    console.log(
      "ACRCLOUD RESPONSE:",
      JSON.stringify(data, null, 2)
    );

    if (data.status?.code !== 0) {
      return {
        song: null,
        message:
          data.status?.msg ||
          "ACRCloud could not identify this song. Try recording again."
      };
    }

    const music = data.metadata?.music?.[0];

    if (!music) {
      return {
        song: null,
        message: "No song match was returned. Try another recording."
      };
    }

    const artist =
      music.artists?.map(item => item.name).filter(Boolean).join(", ") ||
      "Unknown artist";

    const album = music.album?.name || "";

    const youtubeUrl =
      `https://www.youtube.com/results?search_query=${encodeURIComponent(
        `${music.title} ${artist}`
      )}`;

    return {
      song: {
        id: `acrcloud-${music.acrid || Date.now()}`,
        title: music.title || "Unknown title",
        artist,
        album,
        year: music.release_date
          ? music.release_date.substring(0, 4)
          : "",
        artwork: music.external_metadata?.spotify?.album?.images?.[0]?.url || "",
        duration: music.duration_ms
          ? Math.round(music.duration_ms / 1000)
          : null,
        previewUrl: null,
        spotifyUrl: "",
        youtubeUrl,
        language: "",
        source: "live",
        sourceLabel: "Identified by ACRCloud"
      }
    };
  } catch (error) {
    console.error(
      "ACRCloud recognition error:",
      error.response?.data || error.message
    );

    throw new Error(
      error.response?.data?.status?.msg ||
      error.message ||
      "ACRCloud recognition failed."
    );
  }
}

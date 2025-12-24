import React, { useState, useRef } from "react";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:5000";

export default function Recorder({ onTranscript }) {
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [audioURL, setAudioURL] = useState(null);
  const [status, setStatus] = useState("idle");
  const [transcript, setTranscript] = useState("");
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);

  async function startRecording() {
    setStatus("requesting");
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
    const mr = new MediaRecorder(stream);
    mediaRecorderRef.current = mr;
    chunksRef.current = [];
    mr.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      const url = URL.createObjectURL(blob);
      setAudioURL(url);
    };
    mr.start();
    setRecording(true);
    setStatus("recording");
  }

  function pauseRecording() {
    if (!mediaRecorderRef.current) return;
    mediaRecorderRef.current.pause();
    setPaused(true);
    setStatus("paused");
  }

  function resumeRecording() {
    if (!mediaRecorderRef.current) return;
    mediaRecorderRef.current.resume();
    setPaused(false);
    setStatus("recording");
  }

  function stopRecording() {
    if (!mediaRecorderRef.current) return;
    mediaRecorderRef.current.stop();
    streamRef.current && streamRef.current.getTracks().forEach((t) => t.stop());
    setRecording(false);
    setStatus("stopped");
  }

  async function uploadRecording() {
    setStatus("uploading");
    const blob = new Blob(chunksRef.current, { type: "audio/webm" });
    try {
      const fd = new FormData();
      fd.append("audio", blob, "meeting.webm");
      const resp = await fetch(`${SERVER_URL}/api/transcribe`, {
        method: "POST",
        body: fd,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Upload failed");
      setTranscript(data.transcript || "");
      setStatus("done");
      if (onTranscript) onTranscript(data.transcript);
    } catch (err) {
      console.error(err);
      setStatus("error");
    }
  }

  return (
    <div className="recorder">
      <div className="controls">
        {!recording && (
          <button className="btn primary" onClick={startRecording}>
            Start
          </button>
        )}
        {recording && !paused && (
          <button className="btn" onClick={pauseRecording}>
            Pause
          </button>
        )}
        {recording && paused && (
          <button className="btn" onClick={resumeRecording}>
            Resume
          </button>
        )}
        {recording && (
          <button className="btn danger" onClick={stopRecording}>
            Stop
          </button>
        )}
        <button
          className="btn"
          onClick={uploadRecording}
          disabled={status === "uploading" || chunksRef.current.length === 0}
        >
          Upload & Transcribe
        </button>
      </div>

      {audioURL && (
        <div className="preview">
          <audio controls src={audioURL}></audio>
        </div>
      )}

      <div className="status">Status: {status}</div>

      {transcript && (
        <div className="transcript">
          <h3>Transcript</h3>
          <pre>{transcript}</pre>
        </div>
      )}
    </div>
  );
}

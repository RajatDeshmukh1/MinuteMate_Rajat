import { useState } from "react";
import "./App.css";
import Recorder from "./components/Recorder";

const SERVER_URL = import.meta.env.VITE_SERVER_URL || "http://localhost:5000";

function App() {
  const [transcript, setTranscript] = useState("");
  const [googleStatus, setGoogleStatus] = useState("idle");
  const [googleLink, setGoogleLink] = useState("");

  async function exportToGoogle() {
    if (!transcript) return;
    setGoogleStatus("sending");
    try {
      const resp = await fetch(`${SERVER_URL}/api/google-docs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Meeting - ${new Date().toLocaleString()}`,
          content: transcript,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || "Export failed");
      setGoogleLink(data.webViewLink || "");
      setGoogleStatus("done");
    } catch (err) {
      console.error(err);
      setGoogleStatus("error");
    }
  }

  return (
    <div className="app-root">
      <header className="app-header">
        <h1>Ultimez — MinuteMate</h1>
        <p className="subtitle">
          Record meetings, transcribe with AssemblyAI, export to Google Docs
        </p>
      </header>

      <main className="app-main">
        <section className="panel">
          <h2>Recorder</h2>
          <Recorder onTranscript={(t) => setTranscript(t)} />
        </section>

        <section className="panel">
          <h2>Transcript</h2>
          {transcript ? (
            <div>
              <pre className="transcript-box">{transcript}</pre>
              <div className="actions">
                <button
                  className="btn primary"
                  onClick={() => navigator.clipboard.writeText(transcript)}
                >
                  Copy to clipboard
                </button>
                <a
                  className="btn"
                  href={`data:text/plain;charset=utf-8,${encodeURIComponent(
                    transcript
                  )}`}
                  download={`meeting-transcript.txt`}
                >
                  Download
                </a>
                <button
                  className="btn"
                  onClick={exportToGoogle}
                  disabled={googleStatus === "sending"}
                >
                  {googleStatus === "sending"
                    ? "Exporting…"
                    : "Export to Google Docs"}
                </button>
              </div>
              {googleStatus === "done" && googleLink && (
                <p className="muted">
                  Exported:{" "}
                  <a href={googleLink} target="_blank" rel="noreferrer">
                    Open Google Doc
                  </a>
                </p>
              )}
              {googleStatus === "error" && (
                <p className="muted">
                  Export failed. Check server logs and service account setup.
                </p>
              )}
            </div>
          ) : (
            <p className="muted">
              No transcript yet. Record and upload to see results.
            </p>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;

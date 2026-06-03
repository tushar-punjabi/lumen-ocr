"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { createWorker } from "tesseract.js";

type Stage = "idle" | "uploading" | "processing" | "done" | "error";

interface OcrResult {
  text: string;
  confidence: number;
  wordCount: number;
  charCount: number;
  lineCount: number;
}

export default function Home() {
  const [stage, setStage] = useState<Stage>("idle");
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [result, setResult] = useState<OcrResult | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Awaited<ReturnType<typeof createWorker>> | null>(null);

  const processFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setStage("error");
      return;
    }

    setFileName(file.name);
    setStage("uploading");
    setProgress(0);
    setResult(null);

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(file);

    try {
      setStage("processing");

      const worker = await createWorker("eng", 1, {
        logger: (m) => {
          if (m.status === "recognizing text") {
            setProgress(Math.round(m.progress * 100));
            setProgressLabel("Recognizing text...");
          } else if (m.status === "loading tesseract core") {
            setProgressLabel("Loading OCR engine...");
            setProgress(10);
          } else if (m.status === "initializing tesseract") {
            setProgressLabel("Initializing...");
            setProgress(20);
          } else if (m.status === "loading language traineddata") {
            setProgressLabel("Loading language model...");
            setProgress(35);
          } else if (m.status === "initializing api") {
            setProgressLabel("Starting analysis...");
            setProgress(50);
          }
        },
      });

      workerRef.current = worker;
      const { data } = await worker.recognize(file);
      await worker.terminate();

      const lines = data.text.split("\n").filter((l) => l.trim().length > 0);
      const words = data.text.split(/\s+/).filter(Boolean);

      setResult({
        text: data.text.trim(),
        confidence: Math.round(data.confidence),
        wordCount: words.length,
        charCount: data.text.trim().length,
        lineCount: lines.length,
      });
      setStage("done");
    } catch {
      setStage("error");
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = () => setIsDragging(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const reset = () => {
    setStage("idle");
    setResult(null);
    setPreview(null);
    setProgress(0);
    setFileName("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const copyText = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadText = () => {
    if (!result) return;
    const blob = new Blob([result.text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName.replace(/\.[^.]+$/, "") + "_extracted.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main style={{ position: "relative", zIndex: 1, minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <header style={{
        borderBottom: "1px solid var(--border)",
        padding: "0 40px",
        height: "64px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        backdropFilter: "blur(12px)",
        background: "rgba(10,10,11,0.8)",
        position: "sticky",
        top: 0,
        zIndex: 100,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={{
            width: "28px", height: "28px",
            background: "var(--accent)",
            borderRadius: "6px",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M3 7V5a2 2 0 012-2h2M17 3h2a2 2 0 012 2v2M21 17v2a2 2 0 01-2 2h-2M7 21H5a2 2 0 01-2-2v-2" stroke="#0a0a0b" strokeWidth="2.5" strokeLinecap="round"/>
              <path d="M8 12h8M8 16h5" stroke="#0a0a0b" strokeWidth="2" strokeLinecap="round"/>
            </svg>
          </div>
          <span style={{ fontFamily: "'DM Serif Display', serif", fontSize: "18px", color: "var(--text)", letterSpacing: "-0.3px" }}>
            Lumen
          </span>
          <span style={{
            fontSize: "10px", fontWeight: 500, color: "var(--text-muted)",
            border: "1px solid var(--border)", borderRadius: "4px",
            padding: "1px 6px", letterSpacing: "0.08em", textTransform: "uppercase",
            fontFamily: "'DM Mono', monospace"
          }}>OCR</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
          <span style={{ fontSize: "12px", color: "var(--text-muted)", fontFamily: "'DM Mono', monospace" }}>
            Tesseract v5 · Client-side
          </span>
          {stage === "done" && (
            <button onClick={reset} style={{
              fontSize: "12px", color: "var(--accent)", background: "var(--accent-dim)",
              border: "1px solid rgba(232,213,163,0.2)", borderRadius: "6px",
              padding: "6px 14px", cursor: "pointer", fontFamily: "'Outfit', sans-serif",
              fontWeight: 500, transition: "all 0.15s ease",
            }}
            onMouseEnter={e => (e.currentTarget.style.background = "rgba(232,213,163,0.18)")}
            onMouseLeave={e => (e.currentTarget.style.background = "var(--accent-dim)")}
            >
              New scan
            </button>
          )}
        </div>
      </header>

      {/* Hero section */}
      <section style={{ padding: "72px 40px 48px", maxWidth: "900px", margin: "0 auto", width: "100%" }}>
        <div className="fade-up-1" style={{ marginBottom: "8px" }}>
          <span style={{
            fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase",
            color: "var(--accent)", fontFamily: "'DM Mono', monospace", fontWeight: 500
          }}>
            ◆ Optical Character Recognition
          </span>
        </div>
        <h1 className="fade-up-2" style={{
          fontFamily: "'DM Serif Display', serif",
          fontSize: "clamp(36px, 5vw, 56px)",
          lineHeight: 1.1,
          letterSpacing: "-1.5px",
          color: "var(--text)",
          marginBottom: "16px",
        }}>
          Extract text from<br />
          <span className="shimmer-text">any image, instantly.</span>
        </h1>
        <p className="fade-up-3" style={{
          fontSize: "16px", color: "var(--text-muted)", lineHeight: 1.6,
          maxWidth: "480px", fontWeight: 300,
        }}>
          Drop a screenshot, scan, or photo. Lumen reads it and returns clean, ordered text — all processed locally in your browser.
        </p>
      </section>

      {/* Main content */}
      <section style={{ padding: "0 40px 80px", maxWidth: "900px", margin: "0 auto", width: "100%", flex: 1 }}>

        {/* Upload zone */}
        {(stage === "idle" || stage === "error") && (
          <div className="fade-up-4">
            <div
              ref={dropRef}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileRef.current?.click()}
              style={{
                border: `1.5px dashed ${isDragging ? "rgba(232,213,163,0.5)" : stage === "error" ? "rgba(248,113,113,0.4)" : "var(--border-hover)"}`,
                borderRadius: "16px",
                padding: "72px 40px",
                textAlign: "center",
                cursor: "pointer",
                background: isDragging
                  ? "rgba(232,213,163,0.04)"
                  : stage === "error"
                  ? "rgba(248,113,113,0.03)"
                  : "var(--surface)",
                transition: "all 0.2s ease",
                position: "relative",
                overflow: "hidden",
                animation: isDragging ? "pulse-border 1s ease infinite" : "none",
              }}
              onMouseEnter={e => {
                if (stage !== "error") e.currentTarget.style.background = "rgba(232,213,163,0.03)";
              }}
              onMouseLeave={e => {
                if (stage !== "error") e.currentTarget.style.background = "var(--surface)";
              }}
            >
              {/* Corner decorations */}
              {["top-left", "top-right", "bottom-left", "bottom-right"].map((pos) => (
                <div key={pos} style={{
                  position: "absolute",
                  width: "16px", height: "16px",
                  ...(pos.includes("top") ? { top: "16px" } : { bottom: "16px" }),
                  ...(pos.includes("left") ? { left: "16px" } : { right: "16px" }),
                  borderTop: pos.includes("top") ? `1.5px solid var(--accent)` : "none",
                  borderBottom: pos.includes("bottom") ? `1.5px solid var(--accent)` : "none",
                  borderLeft: pos.includes("left") ? `1.5px solid var(--accent)` : "none",
                  borderRight: pos.includes("right") ? `1.5px solid var(--accent)` : "none",
                  opacity: 0.4,
                }} />
              ))}

              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "16px" }}>
                <div style={{
                  width: "56px", height: "56px",
                  background: stage === "error" ? "rgba(248,113,113,0.1)" : "var(--accent-dim)",
                  borderRadius: "14px",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  border: `1px solid ${stage === "error" ? "rgba(248,113,113,0.2)" : "rgba(232,213,163,0.15)"}`,
                }}>
                  {stage === "error" ? (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="9" stroke="#f87171" strokeWidth="1.5"/>
                      <path d="M12 8v5M12 16v.5" stroke="#f87171" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                  ) : (
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                      <path d="M4 16l4-4 4 4 4-6 4 6" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M12 3v12M8 7l4-4 4 4" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  )}
                </div>

                <div>
                  <p style={{ fontSize: "16px", fontWeight: 500, color: stage === "error" ? "var(--red)" : "var(--text)", marginBottom: "6px" }}>
                    {stage === "error" ? "Unsupported file type" : "Drop your image here"}
                  </p>
                  <p style={{ fontSize: "13px", color: "var(--text-muted)", fontWeight: 300 }}>
                    {stage === "error"
                      ? "Please upload a PNG, JPG, WEBP, or TIFF file"
                      : "PNG, JPG, WEBP, TIFF, BMP — or click to browse"}
                  </p>
                </div>

                <div style={{
                  display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center", marginTop: "4px"
                }}>
                  {["Screenshots", "Scanned docs", "Photos", "Receipts", "Handwriting"].map((tag) => (
                    <span key={tag} style={{
                      fontSize: "11px", color: "var(--text-muted)",
                      background: "var(--surface-2)", border: "1px solid var(--border)",
                      borderRadius: "20px", padding: "3px 10px",
                      fontFamily: "'DM Mono', monospace",
                    }}>{tag}</span>
                  ))}
                </div>
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                style={{ display: "none" }}
              />
            </div>

            {/* Privacy note */}
            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "16px", justifyContent: "center" }}>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L3 7v6c0 5.25 3.75 10.15 9 11.25C17.25 23.15 21 18.25 21 13V7L12 2z" stroke="var(--green)" strokeWidth="1.5" fill="none"/>
              </svg>
              <span style={{ fontSize: "12px", color: "var(--text-muted)", fontFamily: "'DM Mono', monospace" }}>
                100% private · no uploads · processed in your browser
              </span>
            </div>
          </div>
        )}

        {/* Processing state */}
        {(stage === "uploading" || stage === "processing") && preview && (
          <div className="fade-up" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", alignItems: "start" }}>
            {/* Image preview */}
            <div style={{
              background: "var(--surface)", borderRadius: "12px",
              border: "1px solid var(--border)", overflow: "hidden",
              position: "relative",
            }}>
              <div style={{
                padding: "12px 16px", borderBottom: "1px solid var(--border)",
                display: "flex", alignItems: "center", gap: "8px",
              }}>
                <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--accent)", opacity: 0.6 }} />
                <span style={{ fontSize: "12px", color: "var(--text-muted)", fontFamily: "'DM Mono', monospace", flex: 1 }}>
                  {fileName}
                </span>
              </div>
              <div style={{ position: "relative", aspectRatio: "4/3", overflow: "hidden" }}>
                <img src={preview} alt="preview" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                {/* Scan line animation */}
                <div style={{
                  position: "absolute", inset: 0,
                  background: "linear-gradient(to bottom, transparent 0%, rgba(232,213,163,0.15) 50%, transparent 100%)",
                  height: "30%",
                  animation: "scan 2.5s linear infinite",
                }} />
                <div style={{
                  position: "absolute", inset: 0,
                  background: "rgba(10,10,11,0.3)",
                }} />
              </div>
            </div>

            {/* Progress panel */}
            <div style={{
              background: "var(--surface)", borderRadius: "12px",
              border: "1px solid var(--border)", padding: "28px",
              display: "flex", flexDirection: "column", gap: "24px",
            }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "20px" }}>
                  <div style={{
                    width: "32px", height: "32px",
                    border: "2px solid var(--accent)",
                    borderTopColor: "transparent",
                    borderRadius: "50%",
                    animation: "spin 0.8s linear infinite",
                  }} />
                  <div>
                    <p style={{ fontSize: "14px", fontWeight: 500, color: "var(--text)" }}>Analyzing image</p>
                    <p style={{ fontSize: "12px", color: "var(--text-muted)", fontFamily: "'DM Mono', monospace" }}>Tesseract v5 · English</p>
                  </div>
                </div>

                <div style={{ marginBottom: "8px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}>
                    <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>{progressLabel || "Initializing..."}</span>
                    <span style={{ fontSize: "12px", color: "var(--accent)", fontFamily: "'DM Mono', monospace", fontWeight: 500 }}>{progress}%</span>
                  </div>
                  <div style={{ height: "3px", background: "var(--surface-2)", borderRadius: "2px", overflow: "hidden" }}>
                    <div style={{
                      height: "100%",
                      width: `${progress}%`,
                      background: "linear-gradient(90deg, var(--accent), rgba(232,213,163,0.6))",
                      borderRadius: "2px",
                      transition: "width 0.3s ease",
                    }} />
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {[
                  { label: "Engine", value: "Tesseract.js v5" },
                  { label: "Language", value: "English (eng)" },
                  { label: "Mode", value: "Client-side WASM" },
                  { label: "Privacy", value: "No data sent" },
                ].map(({ label, value }) => (
                  <div key={label} style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>{label}</span>
                    <span style={{ fontSize: "12px", color: "var(--text)", fontFamily: "'DM Mono', monospace" }}>{value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Results */}
        {stage === "done" && result && preview && (
          <div className="fade-up" style={{ display: "flex", flexDirection: "column", gap: "20px" }}>

            {/* Stats row */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px" }}>
              {[
                { label: "Confidence", value: `${result.confidence}%`, color: result.confidence > 80 ? "var(--green)" : result.confidence > 60 ? "var(--accent)" : "var(--red)" },
                { label: "Words", value: result.wordCount.toLocaleString(), color: "var(--text)" },
                { label: "Characters", value: result.charCount.toLocaleString(), color: "var(--text)" },
                { label: "Lines", value: result.lineCount.toLocaleString(), color: "var(--text)" },
              ].map(({ label, value, color }) => (
                <div key={label} style={{
                  background: "var(--surface)", border: "1px solid var(--border)",
                  borderRadius: "10px", padding: "16px",
                  display: "flex", flexDirection: "column", gap: "4px",
                }}>
                  <span style={{ fontSize: "10px", color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.1em", fontFamily: "'DM Mono', monospace" }}>{label}</span>
                  <span style={{ fontSize: "24px", fontFamily: "'DM Serif Display', serif", color, letterSpacing: "-0.5px" }}>{value}</span>
                </div>
              ))}
            </div>

            {/* Image + Text split */}
            <div style={{ display: "grid", gridTemplateColumns: "300px 1fr", gap: "16px", alignItems: "start" }}>
              {/* Source image */}
              <div style={{
                background: "var(--surface)", borderRadius: "12px",
                border: "1px solid var(--border)", overflow: "hidden",
              }}>
                <div style={{
                  padding: "10px 14px", borderBottom: "1px solid var(--border)",
                  display: "flex", alignItems: "center", gap: "8px",
                }}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                    <rect x="3" y="3" width="18" height="18" rx="2" stroke="var(--text-muted)" strokeWidth="1.5"/>
                    <circle cx="8.5" cy="8.5" r="1.5" fill="var(--text-muted)"/>
                    <path d="M21 15l-5-5L5 21" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "'DM Mono', monospace" }}>Source</span>
                  <span style={{ fontSize: "11px", color: "var(--text-subtle)", fontFamily: "'DM Mono', monospace", flex: 1, textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {fileName}
                  </span>
                </div>
                <img src={preview} alt="source" style={{ width: "100%", display: "block" }} />
                <div style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: "6px" }}>
                  <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--green)" }} />
                  <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "'DM Mono', monospace" }}>
                    Scan complete
                  </span>
                </div>
              </div>

              {/* Extracted text */}
              <div style={{
                background: "var(--surface)", borderRadius: "12px",
                border: "1px solid var(--border)", overflow: "hidden",
                display: "flex", flexDirection: "column",
              }}>
                {/* Toolbar */}
                <div style={{
                  padding: "10px 14px", borderBottom: "1px solid var(--border)",
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                      <path d="M4 6h16M4 10h16M4 14h10" stroke="var(--text-muted)" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                    <span style={{ fontSize: "11px", color: "var(--text-muted)", fontFamily: "'DM Mono', monospace" }}>Extracted Text</span>
                  </div>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button onClick={copyText} style={{
                      fontSize: "11px", color: copied ? "var(--green)" : "var(--text-muted)",
                      background: copied ? "var(--green-dim)" : "var(--surface-2)",
                      border: `1px solid ${copied ? "rgba(74,222,128,0.2)" : "var(--border)"}`,
                      borderRadius: "6px", padding: "5px 10px",
                      cursor: "pointer", fontFamily: "'DM Mono', monospace",
                      display: "flex", alignItems: "center", gap: "5px",
                      transition: "all 0.15s ease",
                    }}>
                      {copied ? (
                        <><svg width="10" height="10" viewBox="0 0 24 24" fill="none"><path d="M5 13l4 4L19 7" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/></svg> Copied</>
                      ) : (
                        <><svg width="10" height="10" viewBox="0 0 24 24" fill="none"><rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke="currentColor" strokeWidth="1.5"/></svg> Copy</>
                      )}
                    </button>
                    <button onClick={downloadText} style={{
                      fontSize: "11px", color: "var(--accent)",
                      background: "var(--accent-dim)",
                      border: "1px solid rgba(232,213,163,0.15)",
                      borderRadius: "6px", padding: "5px 10px",
                      cursor: "pointer", fontFamily: "'DM Mono', monospace",
                      display: "flex", alignItems: "center", gap: "5px",
                      transition: "all 0.15s ease",
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = "rgba(232,213,163,0.18)"}
                    onMouseLeave={e => e.currentTarget.style.background = "var(--accent-dim)"}
                    >
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none">
                        <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 3v12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                      .txt
                    </button>
                  </div>
                </div>

                {/* Text output */}
                <div style={{
                  padding: "20px",
                  fontFamily: "'DM Mono', monospace",
                  fontSize: "13px",
                  lineHeight: 1.8,
                  color: "var(--text)",
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  overflowY: "auto",
                  maxHeight: "480px",
                  background: "var(--surface)",
                }}>
                  {result.text || (
                    <span style={{ color: "var(--text-muted)", fontStyle: "italic" }}>
                      No readable text detected in this image.
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom CTA */}
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "16px 20px",
              background: "var(--surface)", borderRadius: "10px",
              border: "1px solid var(--border)",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--green)" }} />
                <span style={{ fontSize: "13px", color: "var(--text-muted)" }}>
                  Extraction complete · {result.confidence >= 80 ? "High quality result" : result.confidence >= 60 ? "Moderate confidence" : "Low confidence — try a clearer image"}
                </span>
              </div>
              <button onClick={reset} style={{
                fontSize: "13px", color: "var(--text)", background: "var(--surface-2)",
                border: "1px solid var(--border-hover)", borderRadius: "8px",
                padding: "8px 16px", cursor: "pointer", fontFamily: "'Outfit', sans-serif",
                fontWeight: 500, transition: "all 0.15s ease",
              }}
              onMouseEnter={e => e.currentTarget.style.borderColor = "var(--accent)"}
              onMouseLeave={e => e.currentTarget.style.borderColor = "var(--border-hover)"}
              >
                Scan another →
              </button>
            </div>
          </div>
        )}

      </section>

      {/* Footer */}
      <footer style={{
        borderTop: "1px solid var(--border)",
        padding: "20px 40px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: "auto",
      }}>
        <span style={{ fontSize: "12px", color: "var(--text-subtle)", fontFamily: "'DM Mono', monospace" }}>
          © 2025 Lumen OCR
        </span>
        <div style={{ display: "flex", gap: "24px" }}>
          {["Tesseract.js", "Next.js 14", "Vercel"].map((tech) => (
            <span key={tech} style={{ fontSize: "11px", color: "var(--text-subtle)", fontFamily: "'DM Mono', monospace" }}>{tech}</span>
          ))}
        </div>
      </footer>
    </main>
  );
}

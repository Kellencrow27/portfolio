import { useState, useRef, useCallback, useEffect } from "react";

const CATEGORIES = ["All", "Writing", "Design", "Marketing", "Sales", "Other"];
const PDFJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

// ── Load PDF.js once ──
let pdfJsLoaded = false;
let pdfJsLoadPromise = null;
function loadPdfJs() {
  if (pdfJsLoaded) return Promise.resolve();
  if (pdfJsLoadPromise) return pdfJsLoadPromise;
  pdfJsLoadPromise = new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = PDFJS_URL;
    s.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      pdfJsLoaded = true;
      resolve();
    };
    document.head.appendChild(s);
  });
  return pdfJsLoadPromise;
}

// ══════════════════════════════════════════════
//  FLIPBOOK COMPONENT
// ══════════════════════════════════════════════
function FlipBook({ book, onClose }) {
  const [pages, setPages] = useState([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [flipping, setFlipping] = useState(false);
  const [flipDir, setFlipDir] = useState("next");
  const [loading, setLoading] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const canvasRefs = useRef({});

  // Render a single PDF page to a canvas data URL
  const renderPage = useCallback(async (pdfDoc, pageNum, scale = 1.4) => {
    const page = await pdfDoc.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext("2d");
    await page.render({ canvasContext: ctx, viewport }).promise;
    return canvas.toDataURL("image/jpeg", 0.92);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setPages([]);
      await loadPdfJs();
      const arrayBuffer = await book.file.arrayBuffer();
      const pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const total = pdfDoc.numPages;
      const rendered = [];
      for (let i = 1; i <= total; i++) {
        if (cancelled) return;
        const dataUrl = await renderPage(pdfDoc, i);
        rendered.push(dataUrl);
        setLoadProgress(Math.round((i / total) * 100));
        // Stream pages as they render
        setPages([...rendered]);
      }
      if (!cancelled) setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [book]);

  const totalPages = pages.length;

  const goNext = () => {
    if (flipping || currentPage >= totalPages - 1) return;
    setFlipDir("next");
    setFlipping(true);
    setTimeout(() => { setCurrentPage(p => p + 1); setFlipping(false); }, 420);
  };

  const goPrev = () => {
    if (flipping || currentPage <= 0) return;
    setFlipDir("prev");
    setFlipping(true);
    setTimeout(() => { setCurrentPage(p => p - 1); setFlipping(false); }, 420);
  };

  const handleKey = useCallback((e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") goNext();
    if (e.key === "ArrowLeft" || e.key === "ArrowUp") goPrev();
    if (e.key === "Escape") onClose();
  }, [currentPage, flipping, totalPages]);

  useEffect(() => {
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [handleKey]);

  const prevPage = pages[currentPage - 1];
  const currPage = pages[currentPage];
  const nextPage = pages[currentPage + 1];

  return (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(4,3,2,0.97)", zIndex: 300,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
    }}>
      {/* Close */}
      <button onClick={onClose} style={{
        position: "absolute", top: 24, right: 28,
        background: "none", border: "1px solid #2a2820", color: "#7a7060",
        width: 40, height: 40, borderRadius: "50%", cursor: "pointer", fontSize: 18, zIndex: 10,
      }}>×</button>

      {/* Title */}
      <div style={{ position: "absolute", top: 28, left: 0, right: 0, textAlign: "center", fontSize: 10, letterSpacing: 5, textTransform: "uppercase", color: "#4a4540" }}>
        {book.name}
      </div>

      {loading && pages.length === 0 ? (
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 10, letterSpacing: 4, textTransform: "uppercase", color: "#4a4540", marginBottom: 20 }}>Rendering pages…</div>
          <div style={{ width: 240, height: 2, background: "#1a1a18", borderRadius: 2 }}>
            <div style={{ width: `${loadProgress}%`, height: "100%", background: "#c8a96e", transition: "width 0.3s ease", borderRadius: 2 }} />
          </div>
          <div style={{ fontSize: 10, color: "#3a3530", marginTop: 10 }}>{loadProgress}%</div>
        </div>
      ) : (
        <>
          {/* Book stage */}
          <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", gap: 0 }}>

            {/* Left nav arrow */}
            <button onClick={goPrev} disabled={currentPage === 0 || flipping} style={{
              position: "absolute", left: -72, background: "none", border: "none",
              color: currentPage === 0 ? "#1f1f1d" : "#c8a96e", fontSize: 28,
              cursor: currentPage === 0 ? "default" : "pointer", zIndex: 5,
              transition: "color 0.15s", padding: "12px 16px",
            }}>‹</button>

            {/* The book itself */}
            <div style={{
              position: "relative",
              width: "min(520px, 75vw)",
              perspective: "1200px",
            }}>
              {/* Book shadow */}
              <div style={{
                position: "absolute", bottom: -18, left: "5%", right: "5%", height: 24,
                background: "rgba(0,0,0,0.6)", filter: "blur(12px)", borderRadius: "50%",
              }} />

              {/* Page stack illusion (back pages) */}
              {[3, 2, 1].map(offset => (
                <div key={offset} style={{
                  position: "absolute", inset: 0,
                  background: "#f5f0e8",
                  transform: `translateX(${offset * 2}px) translateY(${-offset}px)`,
                  boxShadow: "2px 2px 8px rgba(0,0,0,0.4)",
                  zIndex: offset,
                }} />
              ))}

              {/* Current page */}
              <div style={{
                position: "relative", zIndex: 10,
                transformOrigin: flipDir === "next" ? "left center" : "right center",
                transform: flipping
                  ? (flipDir === "next"
                    ? "rotateY(-15deg) scale(0.97)"
                    : "rotateY(15deg) scale(0.97)")
                  : "rotateY(0deg) scale(1)",
                transition: flipping ? "transform 0.42s cubic-bezier(0.4,0,0.2,1)" : "transform 0.1s ease",
                boxShadow: "6px 6px 30px rgba(0,0,0,0.7), -2px 0 8px rgba(0,0,0,0.3)",
              }}>
                {currPage ? (
                  <img src={currPage} alt={`Page ${currentPage + 1}`} style={{ width: "100%", display: "block", userSelect: "none" }} draggable={false} />
                ) : (
                  <div style={{ aspectRatio: "3/4", background: "#1a1814", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <div style={{ fontSize: 9, letterSpacing: 3, color: "#3a3530", textTransform: "uppercase" }}>Loading…</div>
                  </div>
                )}
                {/* Spine shadow on right edge */}
                <div style={{ position: "absolute", top: 0, right: 0, width: 20, height: "100%", background: "linear-gradient(to right, transparent, rgba(0,0,0,0.15))", pointerEvents: "none" }} />
                {/* Page curl bottom-right */}
                <div style={{
                  position: "absolute", bottom: 0, right: 0, width: 32, height: 32,
                  background: "linear-gradient(135deg, transparent 50%, rgba(0,0,0,0.18) 50%)",
                  pointerEvents: "none",
                }} />
              </div>
            </div>

            {/* Right nav arrow */}
            <button onClick={goNext} disabled={currentPage >= totalPages - 1 || flipping} style={{
              position: "absolute", right: -72, background: "none", border: "none",
              color: currentPage >= totalPages - 1 ? "#1f1f1d" : "#c8a96e", fontSize: 28,
              cursor: currentPage >= totalPages - 1 ? "default" : "pointer", zIndex: 5,
              transition: "color 0.15s", padding: "12px 16px",
            }}>›</button>
          </div>

          {/* Controls */}
          <div style={{ marginTop: 32, display: "flex", alignItems: "center", gap: 20 }}>
            {/* Page indicator dots (max 12) */}
            <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
              {totalPages <= 12 ? (
                pages.map((_, i) => (
                  <button key={i} onClick={() => { if (!flipping) { setFlipDir(i > currentPage ? "next" : "prev"); setFlipping(true); setTimeout(() => { setCurrentPage(i); setFlipping(false); }, 420); } }} style={{
                    width: i === currentPage ? 18 : 6,
                    height: 6, borderRadius: 3, border: "none",
                    background: i === currentPage ? "#c8a96e" : "#2a2820",
                    cursor: "pointer", transition: "all 0.2s ease", padding: 0,
                  }} />
                ))
              ) : (
                <div style={{ fontSize: 11, letterSpacing: 2, color: "#4a4540" }}>
                  Page <span style={{ color: "#c8a96e" }}>{currentPage + 1}</span> of {totalPages}
                  {loading && <span style={{ color: "#3a3530", marginLeft: 8 }}>· rendering…</span>}
                </div>
              )}
            </div>
          </div>

          {/* Keyboard hint */}
          <div style={{ marginTop: 16, fontSize: 9, letterSpacing: 2, color: "#2a2520", textTransform: "uppercase" }}>
            Arrow keys to navigate · Esc to close
          </div>
        </>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════
//  MAIN PORTFOLIO
// ══════════════════════════════════════════════
export default function Portfolio() {
  const [items, setItems] = useState([]);
  const [books, setBooks] = useState([]);
  const [videos, setVideos] = useState([]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [draggingOver, setDraggingOver] = useState(false);
  const [bookDragging, setBookDragging] = useState(false);
  const [videoDragging, setVideoDragging] = useState(false);
  const [lightbox, setLightbox] = useState(null);
  const [editModal, setEditModal] = useState(null);
  const [activeBook, setActiveBook] = useState(null);
  const [activeVideo, setActiveVideo] = useState(null);
  const [editingVideo, setEditingVideo] = useState(null);
  const [editingHeader, setEditingHeader] = useState(false);
  const [editingBio, setEditingBio] = useState(false);
  const [editingMetrics, setEditingMetrics] = useState(false);
  const [editingSkills, setEditingSkills] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const fileInputRef = useRef();
  const bookInputRef = useRef();
  const videoInputRef = useRef();

  const [header, setHeader] = useState({
    name: "Kellen Crow",
    title: "Marketing Director",
    tagline: "Sales · Marketing · Brand Strategy · Creative Direction",
  });
  const [bio, setBio] = useState(
    "I build brands people remember and sales systems that convert. With a background spanning creative direction, content strategy, and hands-on sales, I bridge the gap between compelling storytelling and measurable revenue outcomes. I don't just market — I build the infrastructure that makes marketing compound over time."
  );
  const [metrics, setMetrics] = useState([
    { label: "Years Experience", value: "5+" },
    { label: "Industries Served", value: "8" },
    { label: "Avg. Lead Growth", value: "3×" },
    { label: "Campaigns Launched", value: "40+" },
  ]);
  const [skills, setSkills] = useState([
    "Brand Strategy", "Content Marketing", "Copywriting", "Email Campaigns",
    "Social Media", "SEO / SEM", "Lead Generation", "Sales Enablement",
    "Adobe Creative Suite", "Campaign Analytics", "CRM Systems", "Market Research",
  ]);
  const [tempBio, setTempBio] = useState(bio);
  const [tempMetrics, setTempMetrics] = useState(metrics);
  const [tempSkills, setTempSkills] = useState(skills.join(", "));

  const handleFiles = useCallback((files) => {
    const newItems = Array.from(files).map((file) => {
      const id = Date.now() + Math.random();
      const url = URL.createObjectURL(file);
      const isImage = file.type.startsWith("image/");
      const isPDF = file.type === "application/pdf";
      return { id, name: file.name.replace(/\.[^.]+$/, ""), file, url, type: isImage ? "image" : isPDF ? "pdf" : "file", category: "Other", description: "", fileType: file.type };
    });
    setItems(prev => [...prev, ...newItems]);
  }, []);

  const handleBookFiles = useCallback((files) => {
    const newBooks = Array.from(files).filter(f => f.type === "application/pdf").map(file => ({
      id: Date.now() + Math.random(),
      name: file.name.replace(/\.[^.]+$/, ""),
      file,
      url: URL.createObjectURL(file),
      description: "",
    }));
    setBooks(prev => [...prev, ...newBooks]);
  }, []);

  const handleVideoFiles = useCallback((files) => {
    const newVideos = Array.from(files).filter(f => f.type.startsWith("video/")).map(file => ({
      id: Date.now() + Math.random(),
      name: file.name.replace(/\.[^.]+$/, ""),
      file,
      url: URL.createObjectURL(file),
      description: "",
      fileType: file.type,
    }));
    setVideos(prev => [...prev, ...newVideos]);
  }, []);

  const onDrop = useCallback((e) => { e.preventDefault(); setDraggingOver(false); handleFiles(e.dataTransfer.files); }, [handleFiles]);
  const onBookDrop = useCallback((e) => { e.preventDefault(); setBookDragging(false); handleBookFiles(e.dataTransfer.files); }, [handleBookFiles]);
  const onVideoDrop = useCallback((e) => { e.preventDefault(); setVideoDragging(false); handleVideoFiles(e.dataTransfer.files); }, [handleVideoFiles]);

  const filtered = activeCategory === "All" ? items : items.filter(i => i.category === activeCategory);
  const updateItem = (id, ch) => setItems(prev => prev.map(it => it.id === id ? { ...it, ...ch } : it));
  const removeItem = (id) => { setItems(prev => prev.filter(it => it.id !== id)); if (lightbox?.id === id) setLightbox(null); };
  const removeBook = (id) => { setBooks(prev => prev.filter(b => b.id !== id)); if (activeBook?.id === id) setActiveBook(null); };
  const removeVideo = (id) => { setVideos(prev => prev.filter(v => v.id !== id)); if (activeVideo?.id === id) setActiveVideo(null); };
  const updateVideo = (id, ch) => setVideos(prev => prev.map(v => v.id === id ? { ...v, ...ch } : v));

  const copyEmail = () => { navigator.clipboard.writeText("kncrow27@gmail.com"); setCopiedEmail(true); setTimeout(() => setCopiedEmail(false), 2000); };

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a", fontFamily: "'Georgia', 'Times New Roman', serif", color: "#e8e0d4", position: "relative" }}>

      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0, opacity: 0.35, backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.05'/%3E%3C/svg%3E")` }} />
      <div style={{ height: 2, background: "linear-gradient(90deg, transparent, #c8a96e 30%, #c8a96e 70%, transparent)", position: "relative", zIndex: 1 }} />

      {/* HEADER */}
      <header style={{ padding: "56px 64px 44px", position: "relative", zIndex: 1, borderBottom: "1px solid #1a1a18", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 20 }}>
        {editingHeader ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1, maxWidth: 480 }}>
            <input autoFocus value={header.name} onChange={e => setHeader(h => ({ ...h, name: e.target.value }))} style={IS} placeholder="Your Name" />
            <input value={header.title} onChange={e => setHeader(h => ({ ...h, title: e.target.value }))} style={IS} placeholder="Job Title" />
            <input value={header.tagline} onChange={e => setHeader(h => ({ ...h, tagline: e.target.value }))} style={IS} placeholder="Specialty tagline" />
            <div style={{ display: "flex", gap: 8 }}><button onClick={() => setEditingHeader(false)} style={BS}>Save</button><button onClick={() => setEditingHeader(false)} style={{ ...BS, background: "none", color: "#4a4540" }}>Cancel</button></div>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: 10, letterSpacing: 7, color: "#c8a96e", textTransform: "uppercase", marginBottom: 10 }}>Portfolio</div>
            <h1 style={{ margin: 0, fontSize: "clamp(40px, 5vw, 72px)", fontWeight: 400, letterSpacing: -1.5, lineHeight: 1 }}>{header.name}</h1>
            <div style={{ margin: "10px 0 0", fontSize: 13, letterSpacing: 4, color: "#c8a96e", textTransform: "uppercase" }}>{header.title}</div>
            <div style={{ margin: "6px 0 0", fontSize: 11, letterSpacing: 2, color: "#4a4540", textTransform: "uppercase" }}>{header.tagline}</div>
          </div>
        )}
        {!editingHeader && <button onClick={() => setEditingHeader(true)} style={GBS}>Edit Info</button>}
      </header>

      {/* BIO */}
      <section style={{ padding: "44px 64px", borderBottom: "1px solid #1a1a18", position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 20, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 280 }}>
            <SL>About</SL>
            {editingBio ? (
              <><textarea value={tempBio} onChange={e => setTempBio(e.target.value)} style={{ ...IS, height: 120, resize: "vertical" }} /><div style={{ display: "flex", gap: 8 }}><button style={BS} onClick={() => { setBio(tempBio); setEditingBio(false); }}>Save</button><button style={{ ...BS, background: "none", color: "#4a4540" }} onClick={() => { setTempBio(bio); setEditingBio(false); }}>Cancel</button></div></>
            ) : (
              <p style={{ margin: 0, fontSize: 15, lineHeight: 1.85, color: "#b8b0a4", maxWidth: 700 }}>{bio}</p>
            )}
          </div>
          {!editingBio && <button onClick={() => { setTempBio(bio); setEditingBio(true); }} style={GBS}>Edit Bio</button>}
        </div>
      </section>

      {/* METRICS */}
      <section style={{ padding: "44px 64px", borderBottom: "1px solid #1a1a18", position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 28, flexWrap: "wrap", gap: 12 }}>
          <SL>By the Numbers</SL>
          {!editingMetrics && <button onClick={() => { setTempMetrics(metrics.map(m => ({ ...m }))); setEditingMetrics(true); }} style={GBS}>Edit</button>}
        </div>
        {editingMetrics ? (
          <div>
            {tempMetrics.map((m, i) => (
              <div key={i} style={{ display: "flex", gap: 8, marginBottom: 10, alignItems: "center" }}>
                <input value={m.value} onChange={e => setTempMetrics(prev => prev.map((x, j) => j === i ? { ...x, value: e.target.value } : x))} style={{ ...IS, width: 110, marginBottom: 0 }} />
                <input value={m.label} onChange={e => setTempMetrics(prev => prev.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} style={{ ...IS, flex: 1, marginBottom: 0 }} />
              </div>
            ))}
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}><button style={BS} onClick={() => { setMetrics(tempMetrics); setEditingMetrics(false); }}>Save</button><button style={{ ...BS, background: "none", color: "#4a4540" }} onClick={() => setEditingMetrics(false)}>Cancel</button></div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 2 }}>
            {metrics.map((m, i) => (
              <div key={i} style={{ background: "#0f0f0d", border: "1px solid #1a1a18", padding: "30px 24px", textAlign: "center" }}>
                <div style={{ fontSize: "clamp(30px, 4vw, 48px)", fontWeight: 400, color: "#c8a96e", letterSpacing: -1, lineHeight: 1 }}>{m.value}</div>
                <div style={{ fontSize: 9, letterSpacing: 3, textTransform: "uppercase", color: "#4a4540", marginTop: 10 }}>{m.label}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* SKILLS */}
      <section style={{ padding: "44px 64px", borderBottom: "1px solid #1a1a18", position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24, flexWrap: "wrap", gap: 12 }}>
          <SL>Expertise</SL>
          {!editingSkills && <button onClick={() => { setTempSkills(skills.join(", ")); setEditingSkills(true); }} style={GBS}>Edit</button>}
        </div>
        {editingSkills ? (
          <div>
            <div style={{ fontSize: 10, color: "#4a4540", marginBottom: 8 }}>Separate with commas</div>
            <textarea value={tempSkills} onChange={e => setTempSkills(e.target.value)} style={{ ...IS, height: 80 }} />
            <div style={{ display: "flex", gap: 8 }}><button style={BS} onClick={() => { setSkills(tempSkills.split(",").map(s => s.trim()).filter(Boolean)); setEditingSkills(false); }}>Save</button><button style={{ ...BS, background: "none", color: "#4a4540" }} onClick={() => setEditingSkills(false)}>Cancel</button></div>
          </div>
        ) : (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {skills.map((s, i) => <span key={i} style={{ fontSize: 10, letterSpacing: 2, textTransform: "uppercase", padding: "7px 14px", border: "1px solid #2a2820", color: "#6a6056", background: "#0f0f0d" }}>{s}</span>)}
          </div>
        )}
      </section>

      {/* ── FLIPBOOK SECTION ── */}
      <section style={{ padding: "44px 64px", borderBottom: "1px solid #1a1a18", position: "relative", zIndex: 1 }}>
        <SL>Document Showcase</SL>
        <p style={{ margin: "0 0 28px", fontSize: 13, color: "#4a4540", lineHeight: 1.7, maxWidth: 560 }}>
          Drop multi-page PDFs below — proposals, decks, reports, campaigns — and flip through them page by page.
        </p>

        {/* Book drop zone */}
        <div
          onDrop={onBookDrop}
          onDragOver={e => { e.preventDefault(); setBookDragging(true); }}
          onDragLeave={() => setBookDragging(false)}
          onClick={() => bookInputRef.current.click()}
          style={{
            border: `2px dashed ${bookDragging ? "#c8a96e" : "#222018"}`,
            padding: "32px", textAlign: "center", cursor: "pointer",
            background: bookDragging ? "rgba(200,169,110,0.04)" : "transparent",
            transition: "all 0.2s ease", marginBottom: 36,
          }}
        >
          <div style={{ fontSize: 22, marginBottom: 6, opacity: 0.3 }}>📖</div>
          <div style={{ fontSize: 11, letterSpacing: 3, textTransform: "uppercase", color: bookDragging ? "#c8a96e" : "#3a3530" }}>
            {bookDragging ? "Release to add PDF" : "Drag & drop PDFs · Click to browse"}
          </div>
          <div style={{ fontSize: 10, color: "#252220", marginTop: 4 }}>Multi-page PDFs only</div>
        </div>
        <input ref={bookInputRef} type="file" multiple accept="application/pdf" style={{ display: "none" }} onChange={e => handleBookFiles(e.target.files)} />

        {/* Book shelf */}
        {books.length > 0 && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 16 }}>
            {books.map(book => (
              <BookShelfItem key={book.id} book={book} onOpen={() => setActiveBook(book)} onRemove={() => removeBook(book.id)} />
            ))}
          </div>
        )}

        {books.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 0 20px", color: "#1f1f1d" }}>
            <div style={{ fontSize: 36, marginBottom: 10 }}>📚</div>
            <div style={{ fontSize: 10, letterSpacing: 4, textTransform: "uppercase" }}>Your documents will appear here</div>
          </div>
        )}
      </section>

      {/* ── VIDEO SHOWCASE ── */}
      <section style={{ padding: "44px 64px", borderBottom: "1px solid #1a1a18", position: "relative", zIndex: 1 }}>
        <SL>Video Showcase</SL>
        <p style={{ margin: "0 0 28px", fontSize: 13, color: "#4a4540", lineHeight: 1.7, maxWidth: 560 }}>
          Ads, brand videos, reels, presentations — drop your video files below to showcase them.
        </p>

        {/* Video drop zone */}
        <div
          onDrop={onVideoDrop}
          onDragOver={e => { e.preventDefault(); setVideoDragging(true); }}
          onDragLeave={() => setVideoDragging(false)}
          onClick={() => videoInputRef.current.click()}
          style={{
            border: `2px dashed ${videoDragging ? "#c8a96e" : "#222018"}`,
            padding: "32px", textAlign: "center", cursor: "pointer",
            background: videoDragging ? "rgba(200,169,110,0.04)" : "transparent",
            transition: "all 0.2s ease", marginBottom: 36,
          }}
        >
          <div style={{ fontSize: 22, marginBottom: 6, opacity: 0.3 }}>▶</div>
          <div style={{ fontSize: 11, letterSpacing: 3, textTransform: "uppercase", color: videoDragging ? "#c8a96e" : "#3a3530" }}>
            {videoDragging ? "Release to add video" : "Drag & drop videos · Click to browse"}
          </div>
          <div style={{ fontSize: 10, color: "#252220", marginTop: 4 }}>MP4, MOV, WebM and other video formats</div>
        </div>
        <input ref={videoInputRef} type="file" multiple accept="video/*" style={{ display: "none" }} onChange={e => handleVideoFiles(e.target.files)} />

        {videos.length === 0 ? (
          <div style={{ textAlign: "center", padding: "40px 0 20px", color: "#1f1f1d" }}>
            <div style={{ fontSize: 36, marginBottom: 10 }}>🎬</div>
            <div style={{ fontSize: 10, letterSpacing: 4, textTransform: "uppercase" }}>Your videos will appear here</div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 2 }}>
            {videos.map(video => (
              <VideoCard
                key={video.id}
                video={video}
                onPlay={() => setActiveVideo(video)}
                onEdit={() => setEditingVideo({ ...video })}
                onRemove={() => removeVideo(video.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* WORK SAMPLES */}
      <section style={{ padding: "44px 64px 0", position: "relative", zIndex: 1 }}>
        <SL>Work Samples</SL>
        <div
          onDrop={onDrop}
          onDragOver={e => { e.preventDefault(); setDraggingOver(true); }}
          onDragLeave={() => setDraggingOver(false)}
          onClick={() => fileInputRef.current.click()}
          style={{ border: `2px dashed ${draggingOver ? "#c8a96e" : "#222018"}`, padding: "36px", textAlign: "center", cursor: "pointer", background: draggingOver ? "rgba(200,169,110,0.04)" : "transparent", transition: "all 0.2s ease", marginBottom: 32 }}
        >
          <div style={{ fontSize: 24, marginBottom: 6, opacity: 0.35 }}>⊕</div>
          <div style={{ fontSize: 11, letterSpacing: 3, textTransform: "uppercase", color: draggingOver ? "#c8a96e" : "#3a3530" }}>{draggingOver ? "Release to add" : "Drag & drop · Click to browse"}</div>
          <div style={{ fontSize: 10, color: "#252220", marginTop: 5 }}>Images, PDFs, or any file type</div>
        </div>
        <input ref={fileInputRef} type="file" multiple style={{ display: "none" }} onChange={e => handleFiles(e.target.files)} />

        {items.length > 0 && (
          <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 28 }}>
            {CATEGORIES.map(cat => <button key={cat} onClick={() => setActiveCategory(cat)} style={{ background: activeCategory === cat ? "#c8a96e" : "none", border: `1px solid ${activeCategory === cat ? "#c8a96e" : "#2a2820"}`, color: activeCategory === cat ? "#0a0a0a" : "#4a4540", padding: "6px 18px", cursor: "pointer", fontSize: 9, letterSpacing: 2, textTransform: "uppercase", transition: "all 0.15s" }}>{cat}</button>)}
          </div>
        )}

        {items.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 0 80px", color: "#1f1f1d" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>◈</div>
            <div style={{ fontSize: 10, letterSpacing: 4, textTransform: "uppercase" }}>Drop your work samples above</div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 2, paddingBottom: 64 }}>
            {filtered.map(item => <PortfolioCard key={item.id} item={item} onOpen={() => setLightbox(item)} onEdit={() => setEditModal(item)} onRemove={() => removeItem(item.id)} />)}
          </div>
        )}
      </section>

      {/* CONTACT */}
      <footer style={{ position: "relative", zIndex: 1 }}>
        <div style={{ height: 2, background: "linear-gradient(90deg, transparent, #c8a96e 30%, #c8a96e 70%, transparent)" }} />
        <div style={{ padding: "56px 64px 64px" }}>
          <SL>Let's Connect</SL>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 2 }}>
            <a href="tel:2486603817" style={{ textDecoration: "none" }}><ContactCard icon="✆" label="Phone" value="(248) 660-3817" hoverable /></a>
            <div onClick={copyEmail} style={{ cursor: "pointer" }}><ContactCard icon="✉" label="Email" value={copiedEmail ? "Copied to clipboard!" : "kncrow27@gmail.com"} hoverable highlight={copiedEmail} /></div>
            <ContactCard icon="◎" label="Location" value="Michigan · Open to Remote" />
            <ContactCard icon="●" label="Status" value="Open to Opportunities" accent />
          </div>
          <div style={{ marginTop: 52, paddingTop: 28, borderTop: "1px solid #141412", fontSize: 9, letterSpacing: 3, color: "#222018", textTransform: "uppercase", textAlign: "center" }}>{header.name} · {header.title} · Portfolio</div>
        </div>
      </footer>

      {/* FLIPBOOK OVERLAY */}
      {activeBook && <FlipBook book={activeBook} onClose={() => setActiveBook(null)} />}

      {/* VIDEO PLAYER OVERLAY */}
      {activeVideo && (
        <div onClick={() => setActiveVideo(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.96)", zIndex: 200, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 40 }}>
          <div onClick={e => e.stopPropagation()} style={{ position: "relative", width: "min(900px, 90vw)" }}>
            <video
              src={activeVideo.url}
              controls
              autoPlay
              style={{ width: "100%", display: "block", outline: "none", background: "#000" }}
            />
            <div style={{ marginTop: 18, textAlign: "center" }}>
              <div style={{ fontSize: 16, color: "#e8e0d4", marginBottom: 5 }}>{activeVideo.name}</div>
              {activeVideo.description && <div style={{ fontSize: 12, color: "#7a7060", maxWidth: 600, margin: "0 auto", lineHeight: 1.6 }}>{activeVideo.description}</div>}
            </div>
            <button onClick={() => setActiveVideo(null)} style={{ position: "absolute", top: -20, right: -20, background: "#1a1a1a", border: "1px solid #2a2820", color: "#e8e0d4", width: 40, height: 40, cursor: "pointer", fontSize: 18, borderRadius: "50%" }}>×</button>
          </div>
        </div>
      )}

      {/* VIDEO EDIT MODAL */}
      {editingVideo && (
        <div onClick={() => setEditingVideo(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.88)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div onClick={e => e.stopPropagation()} style={{ background: "#0f0f0d", border: "1px solid #2a2820", padding: 40, width: 440 }}>
            <div style={{ fontSize: 9, letterSpacing: 4, textTransform: "uppercase", color: "#c8a96e", marginBottom: 24 }}>Edit Video</div>
            <label style={LS}>Title</label>
            <input style={IS} value={editingVideo.name} onChange={e => setEditingVideo(v => ({ ...v, name: e.target.value }))} />
            <label style={LS}>Description</label>
            <textarea style={{ ...IS, height: 90, resize: "vertical" }} value={editingVideo.description} onChange={e => setEditingVideo(v => ({ ...v, description: e.target.value }))} placeholder="Describe the video — campaign, concept, your role..." />
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button style={BS} onClick={() => { updateVideo(editingVideo.id, { name: editingVideo.name, description: editingVideo.description }); setEditingVideo(null); }}>Save</button>
              <button onClick={() => setEditingVideo(null)} style={{ ...BS, background: "none", color: "#4a4540" }}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX */}
      {lightbox && (
        <div onClick={() => setLightbox(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.93)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center", padding: 40 }}>
          <div onClick={e => e.stopPropagation()} style={{ maxWidth: "90vw", maxHeight: "90vh", position: "relative" }}>
            {lightbox.type === "image" && <img src={lightbox.url} alt={lightbox.name} style={{ maxWidth: "90vw", maxHeight: "80vh", objectFit: "contain", display: "block" }} />}
            {lightbox.type === "pdf" && <iframe src={lightbox.url} style={{ width: "80vw", height: "80vh", border: "none" }} title={lightbox.name} />}
            {lightbox.type === "file" && <div style={{ background: "#111", padding: 60, textAlign: "center" }}><div style={{ fontSize: 48, marginBottom: 16 }}>📄</div><div style={{ fontSize: 18, marginBottom: 12 }}>{lightbox.name}</div><a href={lightbox.url} download={lightbox.file?.name} style={{ color: "#c8a96e", fontSize: 10, letterSpacing: 3, textTransform: "uppercase" }}>Download</a></div>}
            <div style={{ marginTop: 16, textAlign: "center" }}><div style={{ fontSize: 17, color: "#e8e0d4", marginBottom: 4 }}>{lightbox.name}</div>{lightbox.description && <div style={{ fontSize: 12, color: "#7a7060", maxWidth: 580, margin: "0 auto" }}>{lightbox.description}</div>}</div>
            <button onClick={() => setLightbox(null)} style={{ position: "absolute", top: -20, right: -20, background: "#1a1a1a", border: "1px solid #2a2820", color: "#e8e0d4", width: 40, height: 40, cursor: "pointer", fontSize: 18, borderRadius: "50%" }}>×</button>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editModal && (
        <div onClick={() => setEditModal(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.88)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div onClick={e => e.stopPropagation()} style={{ background: "#0f0f0d", border: "1px solid #2a2820", padding: 40, width: 440 }}>
            <div style={{ fontSize: 9, letterSpacing: 4, textTransform: "uppercase", color: "#c8a96e", marginBottom: 24 }}>Edit Work Sample</div>
            <label style={LS}>Title</label><input style={IS} value={editModal.name} onChange={e => setEditModal(m => ({ ...m, name: e.target.value }))} />
            <label style={LS}>Description</label><textarea style={{ ...IS, height: 90, resize: "vertical" }} value={editModal.description} onChange={e => setEditModal(m => ({ ...m, description: e.target.value }))} placeholder="Describe the project, your role, and the result..." />
            <label style={LS}>Category</label>
            <select style={IS} value={editModal.category} onChange={e => setEditModal(m => ({ ...m, category: e.target.value }))}>{CATEGORIES.filter(c => c !== "All").map(c => <option key={c}>{c}</option>)}</select>
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}><button style={BS} onClick={() => { updateItem(editModal.id, { name: editModal.name, description: editModal.description, category: editModal.category }); setEditModal(null); }}>Save</button><button onClick={() => setEditModal(null)} style={{ ...BS, background: "none", color: "#4a4540" }}>Cancel</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Book shelf item ──
function BookShelfItem({ book, onOpen, onRemove }) {
  const [hov, setHov] = useState(false);
  const [thumb, setThumb] = useState(null);

  useEffect(() => {
    let cancelled = false;
    async function genThumb() {
      await loadPdfJs();
      const ab = await book.file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: ab }).promise;
      const page = await pdf.getPage(1);
      const vp = page.getViewport({ scale: 0.6 });
      const canvas = document.createElement("canvas");
      canvas.width = vp.width; canvas.height = vp.height;
      await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
      if (!cancelled) setThumb(canvas.toDataURL("image/jpeg", 0.8));
    }
    genThumb();
    return () => { cancelled = true; };
  }, [book]);

  return (
    <div onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
      style={{ position: "relative", cursor: "pointer", transition: "transform 0.2s ease", transform: hov ? "translateY(-4px)" : "translateY(0)" }}>

      {/* Book cover */}
      <div onClick={onOpen} style={{
        background: thumb ? "transparent" : "#1a1814",
        border: "1px solid #2a2820",
        aspectRatio: "3/4",
        overflow: "hidden",
        boxShadow: hov
          ? "4px 8px 24px rgba(0,0,0,0.8), -2px 0 6px rgba(0,0,0,0.4)"
          : "2px 4px 12px rgba(0,0,0,0.5)",
        transition: "box-shadow 0.2s ease",
        position: "relative",
      }}>
        {thumb
          ? <img src={thumb} alt={book.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}><div style={{ fontSize: 9, letterSpacing: 2, color: "#3a3530", textTransform: "uppercase" }}>Loading…</div></div>
        }
        {/* Spine */}
        <div style={{ position: "absolute", top: 0, left: 0, width: 8, height: "100%", background: "linear-gradient(to right, rgba(0,0,0,0.4), rgba(0,0,0,0.1))" }} />
        {/* Hover overlay */}
        <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0,0.65)", opacity: hov ? 1 : 0, transition: "opacity 0.2s", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ fontSize: 9, letterSpacing: 3, textTransform: "uppercase", color: "#c8a96e", border: "1px solid #c8a96e", padding: "6px 14px" }}>Open</div>
        </div>
      </div>

      {/* Title */}
      <div style={{ marginTop: 10, fontSize: 11, color: "#7a7060", textAlign: "center", lineHeight: 1.4, padding: "0 4px" }}>{book.name}</div>

      {/* Remove */}
      <button onClick={e => { e.stopPropagation(); onRemove(); }} style={{
        position: "absolute", top: 6, right: 6,
        background: "rgba(0,0,0,0.7)", border: "1px solid #2a2820", color: "#7a4040",
        width: 22, height: 22, borderRadius: "50%", cursor: "pointer", fontSize: 11,
        opacity: hov ? 1 : 0, transition: "opacity 0.15s", display: "flex", alignItems: "center", justifyContent: "center", padding: 0,
      }}>×</button>
    </div>
  );
}

function SL({ children }) {
  return <div style={{ fontSize: 9, letterSpacing: 6, color: "#c8a96e", textTransform: "uppercase", marginBottom: 24 }}>{children}</div>;
}

function ContactCard({ icon, label, value, hoverable, highlight, accent }) {
  const [hov, setHov] = useState(false);
  return (
    <div onMouseEnter={() => hoverable && setHov(true)} onMouseLeave={() => hoverable && setHov(false)}
      style={{ background: hov ? "#141412" : "#0f0f0d", border: `1px solid ${hov ? "#2a2820" : "#1a1a18"}`, padding: "28px", display: "flex", alignItems: "center", gap: 18, transition: "all 0.15s" }}>
      <div style={{ fontSize: 18, color: accent ? "#6a9e6a" : "#c8a96e", opacity: accent ? 1 : 0.65, minWidth: 26, textAlign: "center" }}>{icon}</div>
      <div>
        <div style={{ fontSize: 8, letterSpacing: 3, textTransform: "uppercase", color: "#3a3530", marginBottom: 6 }}>{label}</div>
        <div style={{ fontSize: 14, color: highlight ? "#c8a96e" : "#b8b0a4", fontFamily: "'Georgia', serif", transition: "color 0.15s" }}>{value}</div>
      </div>
    </div>
  );
}

function PortfolioCard({ item, onOpen, onEdit, onRemove }) {
  const [hovered, setHovered] = useState(false);
  return (
    <div onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      style={{ position: "relative", overflow: "hidden", aspectRatio: "4/3", background: "#0f0f0d", cursor: "pointer", transition: "transform 0.2s ease", transform: hovered ? "scale(1.01)" : "scale(1)" }}>
      {item.type === "image" && <img src={item.url} alt={item.name} onClick={onOpen} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
      {item.type === "pdf" && <div onClick={onOpen} style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 10, background: "#111" }}><div style={{ fontSize: 36, opacity: 0.15 }}>⬜</div><div style={{ fontSize: 9, letterSpacing: 3, color: "#3a3530", textTransform: "uppercase" }}>PDF</div></div>}
      {item.type === "file" && <div onClick={onOpen} style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 10, background: "#111" }}><div style={{ fontSize: 36, opacity: 0.15 }}>◻</div><div style={{ fontSize: 9, letterSpacing: 3, color: "#3a3530", textTransform: "uppercase" }}>{item.fileType?.split("/")[1]?.toUpperCase() || "File"}</div></div>}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.3) 50%, transparent 100%)", opacity: hovered ? 1 : 0, transition: "opacity 0.2s ease", display: "flex", flexDirection: "column", justifyContent: "flex-end", padding: 18 }}>
        <div style={{ fontSize: 13, color: "#e8e0d4", marginBottom: 3 }}>{item.name || "Untitled"}</div>
        {item.description && <div style={{ fontSize: 10, color: "#7a7060", marginBottom: 12, lineHeight: 1.6 }}>{item.description}</div>}
        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={e => { e.stopPropagation(); onOpen(); }} style={CBS("#c8a96e", "#0a0a0a")}>View</button>
          <button onClick={e => { e.stopPropagation(); onEdit(); }} style={CBS("#1a1a18", "#e8e0d4")}>Edit</button>
          <button onClick={e => { e.stopPropagation(); onRemove(); }} style={CBS("#1a1a18", "#7a4040")}>✕</button>
        </div>
      </div>
      {item.category && item.category !== "Other" && <div style={{ position: "absolute", top: 10, left: 10, fontSize: 8, letterSpacing: 2, textTransform: "uppercase", background: "rgba(0,0,0,0.8)", color: "#c8a96e", padding: "3px 7px", border: "1px solid rgba(200,169,110,0.2)" }}>{item.category}</div>}
    </div>
  );
}

// ── Video Card ──
function VideoCard({ video, onPlay, onEdit, onRemove }) {
  const [hov, setHov] = useState(false);
  const [thumb, setThumb] = useState(null);
  const thumbRef = useRef();

  useEffect(() => {
    const vid = document.createElement("video");
    vid.src = video.url;
    vid.crossOrigin = "anonymous";
    vid.muted = true;
    vid.currentTime = 1;
    vid.addEventListener("seeked", () => {
      const canvas = document.createElement("canvas");
      canvas.width = vid.videoWidth;
      canvas.height = vid.videoHeight;
      canvas.getContext("2d").drawImage(vid, 0, 0);
      setThumb(canvas.toDataURL("image/jpeg", 0.85));
    }, { once: true });
    vid.load();
  }, [video.url]);

  return (
    <div
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{ position: "relative", overflow: "hidden", aspectRatio: "16/9", background: "#0c0c0a", cursor: "pointer", transition: "transform 0.2s ease", transform: hov ? "scale(1.01)" : "scale(1)" }}
    >
      {/* Thumbnail */}
      {thumb
        ? <img src={thumb} alt={video.name} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
        : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#111" }}>
            <div style={{ fontSize: 9, letterSpacing: 3, color: "#3a3530", textTransform: "uppercase" }}>Video</div>
          </div>
      }

      {/* Play button overlay */}
      <div
        onClick={onPlay}
        style={{
          position: "absolute", inset: 0,
          background: hov ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.25)",
          transition: "background 0.2s ease",
          display: "flex", alignItems: "center", justifyContent: "center",
        }}
      >
        <div style={{
          width: 52, height: 52, borderRadius: "50%",
          border: `2px solid ${hov ? "#c8a96e" : "rgba(200,169,110,0.5)"}`,
          display: "flex", alignItems: "center", justifyContent: "center",
          transition: "all 0.2s ease",
          background: hov ? "rgba(200,169,110,0.12)" : "transparent",
        }}>
          <div style={{ fontSize: 18, color: hov ? "#c8a96e" : "rgba(200,169,110,0.6)", marginLeft: 4 }}>▶</div>
        </div>
      </div>

      {/* Bottom info bar on hover */}
      <div style={{
        position: "absolute", bottom: 0, left: 0, right: 0,
        background: "linear-gradient(to top, rgba(0,0,0,0.9), transparent)",
        padding: "20px 14px 12px",
        opacity: hov ? 1 : 0, transition: "opacity 0.2s ease",
      }}>
        <div style={{ fontSize: 12, color: "#e8e0d4", marginBottom: 3 }}>{video.name}</div>
        {video.description && <div style={{ fontSize: 10, color: "#7a7060", lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{video.description}</div>}
        <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
          <button onClick={e => { e.stopPropagation(); onEdit(); }} style={CBS("#1a1a18", "#e8e0d4")}>Edit</button>
          <button onClick={e => { e.stopPropagation(); onRemove(); }} style={CBS("#1a1a18", "#7a4040")}>✕</button>
        </div>
      </div>

      {/* Format badge */}
      <div style={{ position: "absolute", top: 10, right: 10, fontSize: 8, letterSpacing: 2, textTransform: "uppercase", background: "rgba(0,0,0,0.75)", color: "#4a4540", padding: "3px 7px", border: "1px solid #2a2820" }}>
        {video.fileType?.split("/")[1]?.toUpperCase() || "VIDEO"}
      </div>
    </div>
  );
}

const IS = { width: "100%", background: "#0a0a0a", border: "1px solid #2a2820", color: "#e8e0d4", padding: "10px 14px", fontSize: 14, marginBottom: 14, outline: "none", fontFamily: "inherit", boxSizing: "border-box" };
const LS = { display: "block", fontSize: 9, letterSpacing: 3, textTransform: "uppercase", color: "#4a4540", marginBottom: 6 };
const BS = { background: "#c8a96e", color: "#0a0a0a", border: "none", padding: "10px 24px", cursor: "pointer", fontSize: 10, letterSpacing: 2, textTransform: "uppercase", fontFamily: "inherit" };
const GBS = { background: "none", border: "1px solid #2a2820", color: "#4a4540", padding: "8px 16px", cursor: "pointer", fontSize: 9, letterSpacing: 2, textTransform: "uppercase", fontFamily: "inherit" };
const CBS = (bg, color) => ({ background: bg, color, border: "none", padding: "5px 12px", cursor: "pointer", fontSize: 9, letterSpacing: 2, textTransform: "uppercase", fontFamily: "inherit" });

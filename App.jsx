import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleHelp,
  Clipboard,
  Clock3,
  FileImage,
  Globe2,
  ImagePlus,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  Zap,
} from "lucide-react";
import countries from "i18n-iso-countries";
import enLocale from "i18n-iso-countries/langs/en.json";

countries.registerLocale(enLocale);

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = ["jpg", "jpeg", "png", "webp"];

function countryCode(country) {
  if (country.toLowerCase() === "kosovo") return "xk";
  const code = countries.getAlpha2Code(country, "en");
  return code ? code.toLowerCase() : null;
}

function App() {
  const fileInput = useRef(null);
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [backendState, setBackendState] = useState("checking");
  const [backendError, setBackendError] = useState("");

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    let active = true;
    async function checkBackend() {
      try {
        const response = await fetch(`${API_BASE}/api/health`);
        if (!response.ok) throw new Error("Backend unavailable");
        const data = await response.json();
        if (active) {
          const modelReady = data.model_ready ?? data.model_loaded;
          setBackendError(data.model_error || "");
          setBackendState(modelReady ? "ready" : data.model_error ? "unavailable" : "warming");
        }
      } catch {
        if (active) {
          setBackendError("");
          setBackendState("offline");
        }
      }
    }
    checkBackend();
    const interval = window.setInterval(checkBackend, 12000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    function pasteImage(event) {
      const imageItem = Array.from(event.clipboardData?.items || []).find((item) =>
        item.type.startsWith("image/"),
      );
      const pastedFile = imageItem?.getAsFile();
      if (pastedFile) {
        const extension = pastedFile.type.split("/")[1]?.replace("jpeg", "jpg") || "png";
        acceptFile(new File([pastedFile], `pasted-flag.${extension}`, { type: pastedFile.type }));
      }
    }
    window.addEventListener("paste", pasteImage);
    return () => window.removeEventListener("paste", pasteImage);
  }, []);

  function acceptFile(nextFile) {
    if (!nextFile) return;
    const extension = nextFile.name.split(".").pop()?.toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(extension)) {
      setError("Choose a JPG, JPEG, PNG, or WEBP image.");
      return;
    }
    if (nextFile.size > MAX_FILE_BYTES) {
      setError("This image is over 10 MB. Choose a smaller file.");
      return;
    }
    setFile(nextFile);
    setResult(null);
    setError("");
  }

  async function identifyFlag() {
    if (!file || loading) return;
    setLoading(true);
    setError("");
    setResult(null);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const response = await fetch(`${API_BASE}/api/predict`, {
        method: "POST",
        body: formData,
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = Array.isArray(payload.detail)
          ? payload.detail.map((issue) => issue.msg).filter(Boolean).join("; ")
          : payload.detail;
        throw new Error(detail || "The prediction request could not be completed.");
      }
      if (!payload.country || !Array.isArray(payload.predictions)) {
        throw new Error("The backend returned an unexpected prediction response.");
      }
      setResult(payload);
      setHistory((items) => [
        {
          id: `${Date.now()}-${file.name}`,
          country: payload.country,
          confidence: payload.confidence,
          image: countryCode(payload.country)
            ? `https://flagcdn.com/w80/${countryCode(payload.country)}.png`
            : "",
          time: new Date(),
        },
        ...items,
      ].slice(0, 4));
    } catch (requestError) {
      setError(
        requestError instanceof TypeError
          ? `Cannot reach the FlagGenius API at ${API_BASE}. Start the FastAPI server and try again.`
          : requestError.message || "Unable to reach the FlagGenius API.",
      );
    } finally {
      setLoading(false);
    }
  }

  function resetAnalysis() {
    setFile(null);
    setResult(null);
    setError("");
    if (fileInput.current) fileInput.current.value = "";
  }

  const backendLabel = {
    checking: "Connecting to model",
    ready: "AI model online",
    warming: "Model starting",
    unavailable: "Model unavailable",
    offline: "API offline",
  }[backendState];

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="FlagGenius home">
          <span className="brand-mark"><Globe2 size={20} strokeWidth={2.2} /></span>
          <span>flag<span className="brand-light">genius</span></span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-active" href="#home">Home</a>
          <a href="#identify">Identify Flag</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#about">About</a>
          <a href="#history">History</a>
        </nav>
        <div className={`service-status status-${backendState}`}>
          <span className="status-dot" />
          <span>{backendLabel}</span>
        </div>
      </header>

      <main>
        <section className="hero section-wrap" id="home">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> GLOBAL FLAG INTELLIGENCE</div>
            <h1>Discover any country&apos;s flag <span>with AI.</span></h1>
            <p className="hero-description">
              A closer look at the world, in one image. Drop in a flag and let our vision model find its country.
            </p>
            <div className="hero-actions">
              <a className="button button-primary" href="#identify">Get started <ArrowRight size={17} /></a>
              <a className="button button-quiet" href="#how-it-works">Explore features <ArrowUpRight size={16} /></a>
            </div>
            <div className="hero-proof">
              <div className="proof-icon"><ShieldCheck size={17} /></div>
              <span>Powered by openai/clip-vit-base-patch32</span>
              <span className="proof-divider" />
              <span>195+ country candidates</span>
            </div>
          </div>
          <div className="hero-art" aria-label="Earth seen from orbit">
            <div className="art-caption"><span className="caption-dot" /> WORLDWIDE RECOGNITION</div>
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="globe-shell">
              <img
                className="earth-image"
                src="https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?auto=format&fit=crop&w=1000&q=85"
                alt="Earth viewed from space"
              />
              <span className="globe-glow" />
            </div>
            <div className="orbit-node node-top"><span /></div>
            <div className="orbit-node node-bottom"><span /></div>
            <div className="art-label label-left"><span className="label-line" /> 195+ FLAGS</div>
            <div className="art-label label-right">ONE WORLD <span className="label-line" /></div>
            <div className="art-coordinate">38° 53&apos; N&nbsp;&nbsp; 77° 02&apos; W</div>
          </div>
          <a className="scroll-hint" href="#identify"><span>SCROLL TO EXPLORE</span><ArrowDown size={14} /></a>
        </section>

        <section className="analysis-section section-wrap" id="identify">
          <div className="section-heading">
            <div>
              <div className="eyebrow"><span className="eyebrow-line" /> THE FLAG SCANNER</div>
              <h2>Start with a flag.</h2>
              <p>Upload an image to identify the country and see the model&apos;s closest matches.</p>
            </div>
            <div className="format-note"><FileImage size={16} /><span>JPG · PNG · WEBP</span><i /> <span>Up to 10 MB</span></div>
          </div>

          <div className="scanner-grid">
            <div className="upload-panel panel">
              <div className="panel-topline"><span>01</span><span>IMAGE INPUT</span></div>
              <input
                ref={fileInput}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                hidden
                onChange={(event) => {
                  acceptFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              {file ? (
                <div className="preview-frame">
                  <img src={previewUrl} alt="Selected flag image preview" />
                  <div className="preview-scrim" />
                  <div className="preview-details">
                    <div className="preview-file"><FileImage size={16} /><span>{file.name}</span></div>
                    <span className="preview-size">{(file.size / (1024 * 1024)).toFixed(2)} MB</span>
                  </div>
                  <button className="icon-button remove-file" onClick={resetAnalysis} aria-label="Remove image" title="Remove image"><X size={17} /></button>
                </div>
              ) : (
                <div
                  className={`drop-zone ${dragging ? "drop-zone-active" : ""}`}
                  onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    acceptFile(event.dataTransfer.files?.[0]);
                  }}
                >
                  <div className="upload-emblem"><ImagePlus size={23} /></div>
                  <h3>Drop your flag image here</h3>
                  <p>or browse from your device</p>
                  <button type="button" className="button button-outline browse-button" onClick={() => fileInput.current?.click()}>
                    <Upload size={15} /> Choose image
                  </button>
                  <div className="paste-tip"><Clipboard size={13} /> Paste an image with <kbd>Ctrl</kbd> + <kbd>V</kbd></div>
                </div>
              )}
              {error && <div className="error-message" role="alert"><CircleHelp size={15} />{error}</div>}
              <div className="upload-footer">
                <span><ShieldCheck size={14} /> Images are processed securely</span>
                {file && <button className="text-action" onClick={() => fileInput.current?.click()}>Replace image <RefreshCw size={13} /></button>}
              </div>
              <button
                className={`button button-primary identify-button ${loading ? "is-loading" : ""}`}
                disabled={!file || loading || backendState !== "ready"}
                onClick={identifyFlag}
              >
                {loading ? <><LoaderCircle className="spin" size={17} /> Analyzing flag...</> : <><Sparkles size={16} /> Identify flag <ArrowRight size={16} /></>}
              </button>
              {backendState === "offline" && <p className="api-note">Start the FastAPI server to enable live recognition.</p>}
              {backendState === "warming" && <p className="api-note">AI model is loading. Please wait...</p>}
              {backendState === "ready" && <p className="api-note">AI model is ready. You can identify flags.</p>}
              {backendState === "unavailable" && <p className="api-note">{backendError || "Model initialization failed."}</p>}
            </div>

            <div className={`result-panel panel ${result ? "has-result" : ""}`} aria-live="polite">
              <div className="panel-topline"><span>02</span><span>RECOGNITION RESULT</span>{result && <span className="result-live"><Check size={12} /> COMPLETE</span>}</div>
              {loading ? (
                <div className="result-state loading-state">
                  <div className="analysis-rings"><span /><span /><span /><Sparkles size={22} /></div>
                  <h3>Reading the details</h3>
                  <p>Comparing colors, patterns, and symbols against country flags.</p>
                  <div className="loading-track"><span /></div>
                  <span className="loading-caption">RUNNING CLIP ZERO-SHOT CLASSIFICATION</span>
                </div>
              ) : result ? (
                <div className="result-content">
                  <div className="result-country-row">
                    <div className="country-flag-wrap">
                      {countryCode(result.country) ? <img src={`https://flagcdn.com/w160/${countryCode(result.country)}.png`} alt={`${result.country} flag`} /> : <Globe2 size={24} />}
                    </div>
                    <div className="country-name"><span>BEST MATCH</span><h3>{result.country}</h3></div>
                    <div className="confidence"><strong>{(result.confidence * 100).toFixed(2)}<small>%</small></strong><span>CONFIDENCE</span></div>
                  </div>
                  <div className="predictions-head"><span>ALTERNATIVE MATCHES</span><span>MODEL SCORE</span></div>
                  <div className="prediction-list">
                    {result.predictions.map((prediction, index) => (
                      <div className={`prediction-row ${index === 0 ? "prediction-best" : ""}`} key={`${prediction.rank}-${prediction.country}`}>
                        <span className="prediction-rank">{String(prediction.rank).padStart(2, "0")}</span>
                        <span className="prediction-name">{prediction.country}</span>
                        <div className="prediction-meter"><span style={{ width: `${Math.max(3, prediction.confidence * 100)}%` }} /></div>
                        <span className="prediction-score">{(prediction.confidence * 100).toFixed(2)}%</span>
                      </div>
                    ))}
                  </div>
                  <button className="button button-secondary analyze-another" onClick={resetAnalysis}><RefreshCw size={15} /> Analyze another flag</button>
                </div>
              ) : (
                <div className="result-state empty-state">
                  <div className="empty-visual"><div className="empty-globe"><Globe2 size={30} /></div><span className="empty-cross cross-a" /><span className="empty-cross cross-b" /><span className="empty-dot dot-a" /><span className="empty-dot dot-b" /></div>
                  <h3>Your result will appear here</h3>
                  <p>Upload a clear image of a national flag, then start the analysis.</p>
                  <div className="empty-foot"><span>01&nbsp; Upload an image</span><ChevronRight size={14} /><span>02&nbsp; Get AI results</span></div>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="history-section section-wrap" id="history">
          <div className="history-heading">
            <div><div className="eyebrow"><span className="eyebrow-line" /> YOUR WORKSPACE</div><h2>Recent analyses</h2></div>
            <span className="history-count"><Clock3 size={14} /> THIS SESSION <b>{String(history.length).padStart(2, "0")}</b></span>
          </div>
          {history.length ? (
            <div className="history-list">
              {history.map((item) => (
                <div className="history-item" key={item.id}>
                  {item.image ? <img src={item.image} alt="" /> : <Globe2 className="history-fallback" size={17} />}
                  <div className="history-country"><strong>{item.country}</strong><span>{item.time.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>
                  <span className="history-confidence">{(item.confidence * 100).toFixed(2)}%</span>
                  <Check size={15} className="history-check" />
                </div>
              ))}
            </div>
          ) : (
            <div className="history-empty"><Clock3 size={17} /><span>Your completed analyses will appear here during this session.</span><span className="history-local">SESSION ONLY</span></div>
          )}
        </section>

        <section className="how-section section-wrap" id="how-it-works">
          <div className="how-intro">
            <div className="eyebrow"><span className="eyebrow-line" /> A CLOSER LOOK</div>
            <h2>From image to insight<br /><span>in a few seconds.</span></h2>
            <p>FlagGenius uses a vision-language model to compare what it sees with descriptions of national flags around the world.</p>
            <a className="inline-link" href="#identify">Try the scanner <ArrowRight size={15} /></a>
          </div>
          <div className="steps-list">
            <article className="step-row"><span className="step-number">01</span><div className="step-icon"><Upload size={19} /></div><div className="step-copy"><h3>Upload a flag</h3><p>Choose an image, drop it in, or paste it from your clipboard.</p></div><span className="step-time">YOUR IMAGE</span></article>
            <article className="step-row"><span className="step-number">02</span><div className="step-icon step-icon-blue"><Zap size={19} /></div><div className="step-copy"><h3>Compare visual patterns</h3><p>CLIP scores the image against each country&apos;s flag description.</p></div><span className="step-time">AI ANALYSIS</span></article>
            <article className="step-row"><span className="step-number">03</span><div className="step-icon step-icon-lilac"><Globe2 size={19} /></div><div className="step-copy"><h3>Explore likely matches</h3><p>See the top five predictions with their model confidence scores.</p></div><span className="step-time">TOP 5 RESULTS</span></article>
          </div>
        </section>

        <section className="feature-strip section-wrap" id="about">
          <div className="feature-heading"><div className="eyebrow"><span className="eyebrow-line" /> MADE FOR CURIOSITY</div><h2>Small details.<br /><span>Big discoveries.</span></h2></div>
          <div className="feature-grid">
            <article className="feature-item"><div className="feature-icon"><Globe2 size={18} /></div><h3>Worldwide coverage</h3><p>Country candidates span recognized nations and useful regional alternatives.</p></article>
            <article className="feature-item"><div className="feature-icon feature-icon-cyan"><Sparkles size={18} /></div><h3>Real model scores</h3><p>Every result comes directly from the live CLIP classifier, never a demo response.</p></article>
            <article className="feature-item"><div className="feature-icon feature-icon-violet"><ShieldCheck size={18} /></div><h3>Image-first privacy</h3><p>Images are analyzed in memory and are not written to a server-side history.</p></article>
          </div>
        </section>
      </main>

      <footer className="footer section-wrap">
        <a className="brand footer-brand" href="#home"><span className="brand-mark"><Globe2 size={18} /></span><span>flag<span className="brand-light">genius</span></span></a>
        <span className="footer-note">A little more of the world, understood.</span>
        <a className="back-top" href="#home">BACK TO TOP <ArrowUpRight size={14} /></a>
        <span className="footer-copy">© 2026 FLAGGENIUS</span>
      </footer>
    </div>
  );
}

export default App;

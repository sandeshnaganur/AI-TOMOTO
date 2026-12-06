import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bug,
  Camera,
  CircleHelp,
  Clock,
  Droplets,
  ExternalLink,
  FlaskConical,
  Focus,
  Image as ImageIcon,
  Leaf,
  Lightbulb,
  RefreshCw,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Trash2,
  UploadCloud,
  Video,
  VideoOff,
} from 'lucide-react';
import api, { imageUrl } from '../api/client';
import Loader from '../components/Loader';
import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import VoiceExplanation from '../components/VoiceExplanation';
import { translateText } from '../i18n/translate';
import { diseaseDisplayName } from '../utils/diseaseDisplay';
import { formatDateTime, percent, titleCase } from '../utils/format';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png'];

/** General care advice shown with every real result, never used for classification. */
const WATER_SOIL_TIPS = [
  'Water at the base early in the morning and let the foliage dry during the day.',
  'Use mulch to reduce soil splash onto leaves and keep moisture consistent.',
  'Check drainage; tomato roots suffer in waterlogged soil. Test the soil before adding more water.',
];

const ISOLATION_TIPS = [
  'Remove badly affected leaves with clean tools and bag them; do not compost diseased material.',
  'Isolate newly affected plants where possible and tools between plants to slow spread.',
  'Confirm the diagnosis with a local agricultural expert before using any chemical treatment.',
];

const PHOTO_TIPS = [
  { Icon: Sun, text: 'Use natural, even light. Avoid harsh shadows or a dark photo.' },
  { Icon: Leaf, text: 'Photograph one leaf at a time, so there is no confusion.' },
  { Icon: Focus, text: 'Fill most of the frame with the leaf.' },
  { Icon: Camera, text: 'Hold still to avoid blur. Tap to focus before capturing.' },
];

function errorMessage(error, fallback) {
  const detail = error?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (detail?.message) return detail.message;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  return error?.response?.data?.message || error?.message || fallback;
}

function formatBytes(bytes) {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function InfoList({ items, Icon }) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return <p className="muted text-sm">No information provided.</p>;
  return (
    <ul className="info-list">
      {list.map((item, index) => (
        <li key={`${index}-${item}`}>
          <Icon size={16} aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function InfoSection({ title, items, Icon }) {
  return (
    <section className="info-section">
      <h4 className="info-section-title">
        <Icon size={17} aria-hidden="true" />
        {title}
      </h4>
      <InfoList items={items} Icon={Icon} />
    </section>
  );
}

export default function Detect() {
  // Model status -----------------------------------------------------------
  const [status, setStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState('');

  // Input ------------------------------------------------------------------
  const [mode, setMode] = useState('upload');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState('');

  // Camera -----------------------------------------------------------------
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const streamRef = useRef(null);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);

  // Analysis ---------------------------------------------------------------
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const [modelError, setModelError] = useState('');
  const [result, setResult] = useState(null);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError('');
    try {
      const { data } = await api.get('/api/detect/status');
      setStatus(data);
    } catch (err) {
      setStatusError(errorMessage(err, 'Could not check the AI model status.'));
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Preview object URLs are always revoked when replaced or unmounted.
  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
  }, []);

  // Always release the camera when leaving the page.
  useEffect(() => () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  // Attach the stream once the video element is mounted.
  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      const playPromise = videoRef.current.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setCameraError('The camera preview could not start. You can still try capturing again.');
        });
      }
    }
  }, [cameraActive]);

  const handleFile = (file) => {
    if (!file) return;
    setFileError('');
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setFileError('Please choose a JPG, JPEG or PNG image.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError('That image is larger than 10 MB. Please choose a smaller one.');
      return;
    }
    setResult(null);
    setError('');
    setModelError('');
    setSelectedFile(file);
  };

  const handleInputChange = (event) => {
    handleFile(event.target.files?.[0]);
    // Allow choosing the same file again later.
    event.target.value = '';
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    handleFile(event.dataTransfer?.files?.[0]);
  };

  const startCamera = async () => {
    setCameraError('');
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      setCameraError(
        'Camera access needs a secure connection. Open this site on localhost or over HTTPS.',
      );
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera access is not available in this browser. Please upload a photo instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch (err) {
      let message = 'Could not access the camera. Please check permissions or upload a photo instead.';
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        message = 'Camera permission was denied. Allow camera access in your browser settings, or upload a photo instead.';
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') {
        message = 'No suitable camera was found on this device. Please upload a photo instead.';
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        message = 'The camera is already in use by another app. Close it and try again, or upload a photo.';
      }
      setCameraError(message);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !video.videoWidth || !video.videoHeight) {
      setCameraError('The camera is still starting. Please wait a moment and try again.');
      return;
    }
    try {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            setCameraError('Could not capture the photo. Please try again.');
            return;
          }
          const file = new File([blob], 'leaf-capture.jpg', { type: 'image/jpeg' });
          setResult(null);
          setError('');
          setModelError('');
          setSelectedFile(file);
          setFileError('');
          stopCamera();
        },
        'image/jpeg',
        0.92,
      );
    } catch {
      setCameraError('Could not capture the photo. Please try again or upload an image.');
    }
  };

  const removeSelection = () => {
    stopCamera();
    setSelectedFile(null);
    setFileError('');
    setCameraError('');
    setResult(null);
    setError('');
    setModelError('');
  };

  const retake = () => {
    removeSelection();
    setMode('camera');
    startCamera();
  };

  const modelUnavailable = statusLoading || Boolean(statusError) || status?.model_available === false;

  const handleAnalyze = async () => {
    if (!selectedFile || modelUnavailable || analyzing) return;

    setAnalyzing(true);
    setError('');
    setModelError('');
    setResult(null);

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const { data } = await api.post('/api/detect', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      const code = detail?.code || err?.response?.data?.code;
      if (err?.response?.status === 503 && code === 'MODEL_UNAVAILABLE') {
        setModelError(
          detail?.message ||
            'AI model is not configured. Predictions are disabled until a trained model is installed.',
        );
        loadStatus();
      } else {
        setError(errorMessage(err, 'Analysis failed. Please try again with a clear leaf photo.'));
      }
    } finally {
      setAnalyzing(false);
    }
  };

  const info = result?.disease_info || null;
  const isUncertain = result?.status === 'uncertain';
  const invalidLeafMessage = /valid tomato leaf image/i.test(result?.message || '');
  const healthLabel = isUncertain
    ? 'Result uncertain — please try another photo'
    : result?.status === 'healthy'
      ? 'Leaf appears healthy'
      : result?.status === 'diseased'
        ? 'Disease detected'
        : '—';

  return (
    <div className="detect-page">
      <PageHeader
        eyebrow="Disease detection"
        title="Analyze a tomato leaf"
        description="Upload a clear photo or use your camera. The AI will only report a result when a trained model is available."
        icon={ScanSearch}
        actions={
          <Link className="btn btn-outline" to="/history">
            <Clock size={16} aria-hidden="true" />
            View history
          </Link>
        }
      />

      {/* Model status ------------------------------------------------------ */}
      {statusLoading && <Loader label="Checking AI model availability…" />}

      {statusError && (
        <div className="alert alert-error mb-4" role="alert">
          <div className="alert-row">
            <span>{statusError}</span>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadStatus}>
              <RefreshCw size={15} aria-hidden="true" />
              Retry
            </button>
          </div>
        </div>
      )}

      {status && status.model_available === false && (
        <div className="setup-banner" role="alert">
          <span className="setup-icon" aria-hidden="true">
            <AlertTriangle size={26} />
          </span>
          <div className="setup-content">
            <h2>Demonstration mode — AI model not connected</h2>
            <p>
              No trained model is loaded, so no prediction will be generated. This website never
              shows random or fake AI results.
            </p>
            <p className="setup-guidance">
              Setup guidance: place a trained CNN model file in the backend model directory
              configured by the server, then restart the backend and use the Retry button below.
              You can still browse the disease library and gallery in the meantime.
            </p>
            <button type="button" className="btn btn-outline btn-sm" onClick={loadStatus}>
              <RefreshCw size={15} aria-hidden="true" />
              Recheck model status
            </button>
          </div>
        </div>
      )}

      {modelError && (
        <div className="alert alert-error mb-4" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <div>
            <strong>Analysis unavailable.</strong> {modelError}
          </div>
        </div>
      )}

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="detect-grid">
        {/* -------------------------------------------------------------- */}
        {/* Input + tips                                                   */}
        {/* -------------------------------------------------------------- */}
        <div className="detect-main">
          <article className="card detect-input-card">
            <div className="card-header">
              <h2 className="card-title">Choose a leaf photo</h2>
              <span className="muted text-xs">JPG, JPEG or PNG · up to 10 MB</span>
            </div>
            <div className="card-body">
              <div className="mode-tabs" role="tablist" aria-label="Photo input method">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'upload'}
                  className={`mode-tab${mode === 'upload' ? ' active' : ''}`}
                  onClick={() => {
                    setMode('upload');
                    setCameraError('');
                    stopCamera();
                  }}
                >
                  <UploadCloud size={17} aria-hidden="true" />
                  Upload file
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'camera'}
                  className={`mode-tab${mode === 'camera' ? ' active' : ''}`}
                  onClick={() => {
                    setMode('camera');
                    setCameraError('');
                    if (!cameraActive) startCamera();
                  }}
                >
                  <Camera size={17} aria-hidden="true" />
                  Use camera
                </button>
              </div>

              {mode === 'upload' ? (
                <div role="tabpanel" aria-label="Upload a photo">
                  <div
                    className={`upload-zone${dragging ? ' dragging' : ''}`}
                    onDragEnter={(event) => {
                      event.preventDefault();
                      setDragging(true);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={(event) => {
                      event.preventDefault();
                      setDragging(false);
                    }}
                    onDrop={handleDrop}
                  >
                    <span className="upload-icon" aria-hidden="true">
                      <ImageIcon size={28} />
                    </span>
                    <p className="upload-title">Drag &amp; drop your leaf photo here</p>
                    <p className="upload-hint muted">or browse from your device</p>
                    <input
                      ref={fileInputRef}
                      className="file-input-hidden"
                      type="file"
                      accept="image/jpeg,image/png"
                      onChange={handleInputChange}
                      aria-label="Choose a leaf image"
                    />
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <UploadCloud size={16} aria-hidden="true" />
                      Choose image
                    </button>
                  </div>
                </div>
              ) : (
                <div role="tabpanel" aria-label="Use the camera">
                  <div className="camera-stage">
                    <video
                      ref={videoRef}
                      className="camera-video"
                      playsInline
                      muted
                      autoPlay
                      aria-label="Live camera preview"
                    />
                    {!cameraActive && (
                      <div className="camera-placeholder">
                        <VideoOff size={30} aria-hidden="true" />
                        <p className="muted">Camera is off</p>
                      </div>
                    )}
                    <canvas ref={canvasRef} className="camera-canvas" aria-hidden="true" />
                  </div>

                  {cameraError && (
                    <div className="alert alert-error alert-compact mt-3" role="alert">
                      <AlertCircle size={17} aria-hidden="true" />
                      <span>{cameraError}</span>
                    </div>
                  )}

                  <div className="camera-help">
                    <ShieldCheck size={16} aria-hidden="true" />
                    <div>
                      <p>
                        Your browser will ask for camera permission the first time. Choose{' '}
                        <strong>Allow</strong> to see the live preview.
                      </p>
                      <p className="muted text-xs">
                        If you previously blocked it, click the camera icon in the address bar and
                        allow this site. Camera access works on localhost or over HTTPS.
                      </p>
                    </div>
                  </div>

                  <div className="camera-actions">
                    {!cameraActive ? (
                      <button type="button" className="btn btn-primary" onClick={startCamera}>
                        <Video size={17} aria-hidden="true" />
                        Use Camera
                      </button>
                    ) : (
                      <>
                        <button type="button" className="btn btn-primary" onClick={capturePhoto}>
                          <Camera size={17} aria-hidden="true" />
                          Capture
                        </button>
                        <button type="button" className="btn btn-outline" onClick={stopCamera}>
                          <VideoOff size={17} aria-hidden="true" />
                          Stop Camera
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {fileError && (
                <div className="alert alert-error alert-compact mt-3" role="alert">
                  <AlertCircle size={17} aria-hidden="true" />
                  <span>{fileError}</span>
                </div>
              )}

              {selectedFile && (
                <div className="selected-card">
                  <div className="selected-thumb">
                    {previewUrl && (
                      <img src={previewUrl} alt="Selected leaf preview" />
                    )}
                  </div>
                  <div className="selected-meta">
                    <p className="selected-name">{selectedFile.name}</p>
                    <p className="muted text-xs">{formatBytes(selectedFile.size)}</p>
                  </div>
                  <div className="selected-actions">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={retake}
                      aria-label="Retake or choose a different photo"
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                      Retake
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={removeSelection}
                      aria-label="Remove selected photo"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              )}

              <div className="analyze-bar">
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={handleAnalyze}
                  disabled={!selectedFile || modelUnavailable || analyzing}
                >
                  {analyzing ? (
                    <>
                      <span className="spinner spinner-sm" aria-hidden="true" />
                      Analyzing your leaf…
                    </>
                  ) : (
                    <>
                      <ScanSearch size={18} aria-hidden="true" />
                      Analyze Leaf
                    </>
                  )}
                </button>
                <p className="muted text-xs analyze-note">
                  {modelUnavailable
                    ? 'Analysis is disabled until a trained AI model is available.'
                    : 'The result will be saved to your history.'}
                </p>
              </div>
            </div>
          </article>

          <aside className="card tips-card">
            <div className="card-header">
              <h2 className="card-title">
                <Lightbulb size={18} aria-hidden="true" />
                Tips for a good photo
              </h2>
            </div>
            <div className="card-body">
              <ul className="tips-list">
                {PHOTO_TIPS.map(({ Icon, text }) => (
                  <li className="tip" key={text}>
                    <span className="tip-icon" aria-hidden="true">
                      <Icon size={17} />
                    </span>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>

        {/* -------------------------------------------------------------- */}
        {/* Result                                                         */}
        {/* -------------------------------------------------------------- */}
        <div className="detect-side">
          {!result && !analyzing && (
            <div className="card result-placeholder">
              <span className="empty-icon" aria-hidden="true">
                <Leaf size={34} />
              </span>
              <h2>Your result will appear here</h2>
              <p className="muted">
                Choose a leaf photo and select “Analyze Leaf” to see the analysis.
              </p>
            </div>
          )}

          {analyzing && (
            <div className="card result-placeholder analyzing-card" role="status" aria-live="polite">
              <span className="spinner" aria-hidden="true" />
              <h2>Analyzing your leaf…</h2>
              <p className="muted">This usually takes just a few moments.</p>
            </div>
          )}

          {result && (
            <article className="card result-card">
              <div className="result-image-wrap">
                {result.image_url && (
                  <img
                    className="result-image"
                    src={imageUrl(result.image_url)}
                    alt="Analyzed tomato leaf"
                    onError={(event) => {
                      event.currentTarget.style.display = 'none';
                    }}
                  />
                )}
              </div>

              <div className="result-head">
                <div>
                  <p className="eyebrow">Analysis result</p>
                  <h2>
                    {isUncertain
                      ? 'Uncertain result'
                      : result.prediction
                        ? diseaseDisplayName(result.prediction)
                        : 'Result unavailable'}
                  </h2>
                </div>
                <StatusBadge status={result.status} />
              </div>

              <div className="card-body">
                <p className="result-date muted text-xs" data-i18n-skip>
                  <Clock size={13} aria-hidden="true" />
                  {translateText('Analyzed ')}{formatDateTime(result.created_at)}
                </p>

                {isUncertain ? (
                  <div className="uncertain-card" role="status">
                    <span className="uncertain-icon" aria-hidden="true">
                      <CircleHelp size={24} />
                    </span>
                    <div>
                      <h3>
                        {invalidLeafMessage
                          ? 'Please upload a valid tomato leaf image.'
                          : 'Please upload another clear leaf photograph'}
                      </h3>
                      <p>
                        {result.message ||
                          'The model could not identify this leaf with enough confidence, so no disease name is being reported.'}
                      </p>
                      <p className="muted text-sm">
                        Try a well-lit, close-up photo of a single leaf.
                      </p>
                      <p className="uncertain-confidence text-sm">
                        {/does not clearly match a tomato leaf condition|was not recognized as a tomato leaf\./i.test(result.message || '') ? (
                          'This photo was not accepted as a supported tomato leaf.'
                        ) : (
                          <>
                            Model confidence: <strong>{percent(result.confidence)}</strong> — below
                            the level needed for a reliable result.
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="confidence-block">
                      <div className="confidence-meta">
                        <span>Confidence</span>
                        <strong>{percent(result.confidence)}</strong>
                      </div>
                      <div
                        className="confidence-track"
                        role="progressbar"
                        aria-label="Prediction confidence"
                        aria-valuenow={Math.round(Number(result.confidence) * 100) || 0}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="confidence-fill"
                          style={{ width: percent(result.confidence) }}
                        />
                      </div>
                    </div>

                    <div className="result-facts">
                      <div className="fact">
                        <span className="fact-label">Plant health</span>
                        <span className="fact-value">{healthLabel}</span>
                      </div>
                      {result.severity !== null && result.severity !== undefined && (
                        <div className="fact">
                          <span className="fact-label">Severity</span>
                          <span className="fact-value">{titleCase(result.severity)}</span>
                        </div>
                      )}
                    </div>

                    {info && (
                      <div className="disease-info">
                        {info.description && (
                          <section className="info-section">
                            <h4 className="info-section-title">
                              <Leaf size={17} aria-hidden="true" />
                              About this condition
                            </h4>
                            <p>{info.description}</p>
                          </section>
                        )}
                        <InfoSection
                          title="Symptoms to look for"
                          items={info.symptoms}
                          Icon={AlertTriangle}
                        />
                        <InfoSection title="Common causes" items={info.causes} Icon={Bug} />
                        <InfoSection
                          title="Treatment"
                          items={info.treatment}
                          Icon={ShieldCheck}
                        />
                        <InfoSection
                          title="Prevention"
                          items={info.prevention}
                          Icon={Droplets}
                        />
                        <InfoSection
                          title="Water & soil management"
                          items={WATER_SOIL_TIPS}
                          Icon={Droplets}
                        />
                        <InfoSection
                          title="Isolation & expert confirmation"
                          items={ISOLATION_TIPS}
                          Icon={ShieldAlert}
                        />
                        <InfoSection
                          title="Organic treatment"
                          items={info.organic_treatment}
                          Icon={Leaf}
                        />
                        <InfoSection
                          title="Chemical treatment"
                          items={info.chemical_treatment}
                          Icon={FlaskConical}
                        />
                        {Array.isArray(info.chemical_safety) && info.chemical_safety.length > 0 && (
                          <div className="alert alert-warning safety-alert">
                            <ShieldAlert size={18} aria-hidden="true" />
                            <div>
                              <strong>Chemical safety</strong>
                              <ul className="safety-list">
                                {info.chemical_safety.map((item, index) => (
                                  <li key={`${index}-${item}`}>{item}</li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                <VoiceExplanation result={result} compact />

                <div className="result-actions">
                  {result?.id && (
                    <Link className="btn btn-primary btn-block full-result-link" to={`/results/${result.id}`}>
                      <ExternalLink size={16} aria-hidden="true" />
                      Open full result page
                    </Link>
                  )}
                  <button type="button" className="btn btn-primary btn-block" onClick={retake}>
                    <RefreshCw size={16} aria-hidden="true" />
                    Analyze Another Leaf
                  </button>
                  <div className="result-actions-row">
                    <Link className="btn btn-outline" to="/history">
                      View in History
                    </Link>
                    <Link className="btn btn-outline" to="/assistant">
                      Ask AI Assistant
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}

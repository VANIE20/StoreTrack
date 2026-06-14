// ============================================
// STORETRACK - BARCODE SCANNER COMPONENT
// src/components/barcode/BarcodeScanner.tsx
// ============================================
import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader, NotFoundException, DecodeHintType, BarcodeFormat, BinaryBitmap, HybridBinarizer, MultiFormatReader } from '@zxing/library'
import { HTMLCanvasElementLuminanceSource } from '@zxing/library/esm/browser/HTMLCanvasElementLuminanceSource'

interface BarcodeScannerProps {
  onScan: (barcode: string) => void
  onClose: () => void
}

// Validate EAN-13 / EAN-8 / UPC-A check digit. Returns true if format
// doesn't apply (e.g. CODE_128) or if the checksum is correct.
// Returns false only if the digits are all-numeric, a known fixed-length
// EAN/UPC format, and the checksum FAILS (likely a truncated read).
function isValidChecksum(text: string, format?: BarcodeFormat): boolean {
  if (!/^\d+$/.test(text)) return true // non-numeric formats, skip check

  const len = text.length
  if (![8, 12, 13].includes(len)) return true // not EAN/UPC length, skip

  if (
    format !== undefined &&
    format !== BarcodeFormat.EAN_13 &&
    format !== BarcodeFormat.EAN_8 &&
    format !== BarcodeFormat.UPC_A &&
    format !== BarcodeFormat.UPC_E
  ) {
    return true
  }

  const digits = text.split('').map(Number)
  const check = digits[len - 1]
  let sum = 0
  for (let i = 0; i < len - 1; i++) {
    // For EAN-13/UPC-A/EAN-8: odd positions (1-indexed from left) get weight 1, even get weight 3
    const weight = (i % 2 === 0) ? 1 : 3
    sum += digits[i] * weight
  }
  const calculated = (10 - (sum % 10)) % 10
  return calculated === check
}

export default function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const readerRef = useRef<BrowserMultiFormatReader | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [scanning, setScanning] = useState(true)
  const [resolution, setResolution] = useState<string>('')

  const lastResultsRef = useRef<string[]>([])
  const trackRef = useRef<MediaStreamTrack | null>(null)
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; step: number } | null>(null)
  const [zoom, setZoom] = useState<number>(1)

  const handleZoomChange = (value: number) => {
    setZoom(value)
    trackRef.current?.applyConstraints({ advanced: [{ zoom: value } as any] }).catch(() => {})
  }

  const hintsRef = useRef<Map<any, any> | null>(null)
  if (!hintsRef.current) {
    const hints = new Map()
    hints.set(DecodeHintType.TRY_HARDER, true)
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13,
      BarcodeFormat.EAN_8,
      BarcodeFormat.UPC_A,
      BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128,
      BarcodeFormat.CODE_39,
      BarcodeFormat.ITF,
      BarcodeFormat.QR_CODE,
    ])
    hintsRef.current = hints
  }

  // Manual fallback: capture current frame to canvas and decode a single still image
  const captureAndDecode = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    try {
      const luminanceSource = new HTMLCanvasElementLuminanceSource(canvas)
      const binaryBitmap = new BinaryBitmap(new HybridBinarizer(luminanceSource))
      const reader = new MultiFormatReader()
      reader.setHints(hintsRef.current!)
      const result = reader.decode(binaryBitmap)
      const text = result.getText()
      setScanning(false)
      onScan(text)
    } catch (e) {
      setError('No barcode detected in frame. Try moving closer, improving lighting, or holding steadier, then tap "Capture & Scan" again.')
      setTimeout(() => setError(null), 2500)
    }
  }

  useEffect(() => {
    let cancelled = false
    let stream: MediaStream | null = null

    const reader = new BrowserMultiFormatReader(hintsRef.current!, 150)

    const start = async () => {
      try {
        // Try high-res back camera first, fall back progressively
        const constraintAttempts: MediaStreamConstraints[] = [
          { audio: false, video: { facingMode: { exact: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 }, focusMode: 'continuous' } as any },
          { audio: false, video: { facingMode: { exact: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, focusMode: 'continuous' } as any },
          { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
          { audio: false, video: { facingMode: { ideal: 'environment' } } },
          { audio: false, video: true },
        ]

        let lastErr: any = null
        for (const constraints of constraintAttempts) {
          try {
            stream = await navigator.mediaDevices.getUserMedia(constraints)
            break
          } catch (e) {
            lastErr = e
            stream = null
          }
        }
        if (!stream) throw lastErr || new Error('Unable to access camera')

        if (cancelled || !videoRef.current) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }

        const video = videoRef.current
        video.srcObject = stream
        video.setAttribute('playsinline', 'true') // required for iOS Safari
        await video.play()

        // Report actual resolution we got, useful for debugging
        const track = stream.getVideoTracks()[0]
        trackRef.current = track
        const settings = track?.getSettings?.()
        if (settings?.width && settings?.height) {
          setResolution(`${settings.width}x${settings.height}`)
        }

        // Check if optical/digital zoom is supported via constraints
        const capabilities: any = track?.getCapabilities?.()
        if (capabilities?.zoom) {
          setZoomRange({ min: capabilities.zoom.min, max: capabilities.zoom.max, step: capabilities.zoom.step || 0.1 })
          const initialZoom = settings?.zoom ?? capabilities.zoom.min
          setZoom(initialZoom)
        }

        readerRef.current = reader

        reader.decodeFromVideoElementContinuously(video, (result: any, err: any) => {
          if (cancelled) return
          if (result) {
            const text = result.getText()
            const format = result.getBarcodeFormat?.()
            const validChecksum = isValidChecksum(text, format)

            // A read with a valid checksum is trustworthy immediately.
            if (validChecksum) {
              setScanning(false)
              onScan(text)
              return
            }

            // Otherwise require 2 consecutive identical reads before accepting,
            // to filter out one-off truncated/blurry frames.
            const buf = lastResultsRef.current
            buf.push(text)
            if (buf.length > 2) buf.shift()
            if (buf.length === 2 && buf[0] === buf[1]) {
              setScanning(false)
              onScan(text)
            }
          } else {
            lastResultsRef.current = []
          }
          if (err && !(err instanceof NotFoundException)) {
            setError(`Decode error: ${err.message || err.name}`)
          }
        })
      } catch (e: any) {
        if (!cancelled) {
          const name = e?.name || 'Error'
          const msg = e?.message || String(e)
          if (name === 'NotAllowedError') {
            setError('Camera access was denied. Check Safari Settings > Camera permissions for this site.')
          } else if (name === 'NotFoundError') {
            setError('No camera found on this device.')
          } else if (name === 'NotReadableError') {
            setError('Camera is in use by another app or tab.')
          } else if (name === 'OverconstrainedError') {
            setError('No camera matches the requested settings.')
          } else {
            setError(`Camera error (${name}): ${msg}`)
          }
        }
      }
    }

    start()

    return () => {
      cancelled = true
      reader.reset()
      readerRef.current = null
      if (stream) {
        stream.getTracks().forEach((t) => t.stop())
      }
    }
  }, [])

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex flex-col items-center justify-center p-4">
      {/* Header */}
      <div className="w-full max-w-sm flex items-center justify-between mb-4">
        <h2 className="text-white font-semibold text-lg">Scan Barcode</h2>
        <button
          onClick={onClose}
          className="text-white/70 hover:text-white transition-colors"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Camera view */}
      <div className="relative w-full max-w-sm rounded-xl overflow-hidden bg-black aspect-square">
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          muted
          playsInline
        />
        <canvas ref={canvasRef} className="hidden" />

        {resolution && scanning && !error && (
          <div className="absolute top-2 left-2 bg-black/50 text-white/70 text-xs px-2 py-0.5 rounded">
            {resolution}
          </div>
        )}

        {/* Zoom control - helps with small barcodes (e.g. single items) */}
        {zoomRange && scanning && !error && (
          <div className="absolute bottom-2 left-2 right-2 flex items-center gap-2 bg-black/50 rounded-lg px-3 py-2">
            <svg className="w-4 h-4 text-white/70 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16zM11 8v6m-3-3h6" />
            </svg>
            <input
              type="range"
              min={zoomRange.min}
              max={zoomRange.max}
              step={zoomRange.step}
              value={zoom}
              onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
              className="flex-1 accent-green-400"
            />
          </div>
        )}

        {/* Scanning overlay */}
        {scanning && !error && (
          <>
            {/* Corner brackets */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="relative w-56 h-56">
                {/* Top-left */}
                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-accent dark:border-accent rounded-tl-lg" />
                {/* Top-right */}
                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-accent dark:border-accent rounded-tr-lg" />
                {/* Bottom-left */}
                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-accent dark:border-accent rounded-bl-lg" />
                {/* Bottom-right */}
                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-accent dark:border-accent rounded-br-lg" />

                {/* Scan line animation */}
                <div className="absolute inset-x-0 h-0.5 bg-emerald-400/80 dark:bg-emerald-400/60 shadow-[0_0_8px_2px_rgba(74,222,128,0.6)] animate-scan" />
              </div>
            </div>
          </>
        )}

        {/* Success state */}
        {!scanning && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(22,163,74,0.2)' }}>
            <div className="bg-success rounded-full p-4">
              <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </div>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-4">
            <div className="text-center">
              <svg className="w-10 h-10 text-red-400 dark:text-red-300 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              <p className="text-white text-sm">{error}</p>
            </div>
          </div>
        )}
      </div>

      {/* Hint */}
      {scanning && !error && (
        <p className="text-white/60 text-sm mt-4 text-center">
          Point camera at a barcode to scan
        </p>
      )}

      {/* Manual capture fallback */}
      {scanning && !error && (
        <button
          onClick={captureAndDecode}
          className="mt-4 px-6 py-2.5 rounded-xl btn-primary-bg btn-primary-hover text-white text-sm font-semibold transition-colors"
        >
          Capture & Scan
        </button>
      )}

      {/* Cancel button */}
      <button
        onClick={onClose}
        className="mt-6 px-6 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition-colors"
      >
        Cancel
      </button>

      {/* Scan line animation style */}
      <style>{`
        @keyframes scan {
          0% { top: 0%; }
          50% { top: 100%; }
          100% { top: 0%; }
        }
        .animate-scan {
          animation: scan 2s linear infinite;
          position: absolute;
        }
      `}</style>
    </div>
  )
}
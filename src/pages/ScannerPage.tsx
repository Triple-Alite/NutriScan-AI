import React, { useEffect, useRef, useState } from 'react';
import {
  Barcode,
  Camera,
  Check,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  VideoOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type {
  BarcodeProductResult,
  DietaryPreference,
  MealSlot,
  NutritionLabelResult,
} from '../shared/types';

interface ScannerPageProps {
  initialImage?: string | null;
  initialNote?: string;
  errorMessage?: string | null;
  onClearError: () => void;
  onSubmitScan: (payload: {
    imageDataUrl: string;
    retainImage: boolean;
    dietaryPreferences: DietaryPreference[];
    mealNote?: string;
  }) => void;
}

type ScannerMode = 'meal' | 'label' | 'barcode';

const PREF_OPTIONS: { id: DietaryPreference; label: string }[] = [
  { id: 'balanced', label: 'Balanced Diet' },
  { id: 'high_protein', label: 'High Protein' },
  { id: 'low_sodium', label: 'Low Sodium' },
  { id: 'low_sugar', label: 'Low Sugar' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'gluten_free', label: 'Gluten Free' },
];

const SAMPLE_CARDS = [
  {
    label: 'Jollof Rice & Chicken',
    path: '/src/assets/images/scanner_demo_jollof_1796382185239.jpg',
    note: 'Nigerian Jollof rice with roasted chicken, fried plantain, and fresh tomato cucumber salad',
  },
  {
    label: 'Egusi & Pounded Yam',
    path: '/src/assets/images/explorer_nigerian_egusi_1796382186528.jpg',
    note: 'Egusi melon seed soup with leafy greens and pounded yam',
  },
  {
    label: 'Tropical Fruits',
    path: '/src/assets/images/explorer_tropical_fruits_1796382187246.jpg',
    note: 'Fresh sliced mango, pawpaw, watermelon, and banana',
  },
  {
    label: 'Moi Moi & Avocado',
    path: '/src/assets/images/about_wellness_bowl_1796382187011.jpg',
    note: 'Steamed moi moi bean pudding with avocado, roasted plantain, and leafy greens',
  },
];

const SAMPLE_BARCODES = [
  { code: '3017620422003', label: 'Hazelnut Spread (3017620422003)' },
  { code: '737628064502', label: 'Rice Noodles (737628064502)' },
  { code: '5449000000996', label: 'Sparkling Cola (5449000000996)' },
  { code: '0016000275287', label: 'Oat Cereal (0016000275287)' },
];

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

export function ScannerPage({
  initialImage = null,
  initialNote = '',
  errorMessage,
  onClearError,
  onSubmitScan,
}: ScannerPageProps) {
  const { user, isAuthenticated, guestPreferences, setGuestPreferences } = useAuth();
  const [mode, setMode] = useState<ScannerMode>('meal');

  const [imageDataUrl, setImageDataUrl] = useState<string | null>(initialImage);
  const [mealNote, setMealNote] = useState(initialNote);
  const [retainImage, setRetainImage] = useState<boolean>(user?.retainScanImages ?? true);
  const [selectedPrefs, setSelectedPrefs] = useState<DietaryPreference[]>(
    user?.dietaryPreferences ?? guestPreferences
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Label OCR state
  const [labelLoading, setLabelLoading] = useState(false);
  const [labelResult, setLabelResult] = useState<NutritionLabelResult | null>(null);
  const [labelLogSlot, setLabelLogSlot] = useState<MealSlot>('snack');
  const [labelLoggedMsg, setLabelLoggedMsg] = useState<string | null>(null);

  // Barcode state
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeResult, setBarcodeResult] = useState<BarcodeProductResult | null>(null);
  const [barcodeLogSlot, setBarcodeLogSlot] = useState<MealSlot>('snack');
  const [barcodeLoggedMsg, setBarcodeLoggedMsg] = useState<string | null>(null);
  const [barcodeCameraActive, setBarcodeCameraActive] = useState(false);
  const [barcodeDetectorSupported] = useState<boolean>(
    typeof window !== 'undefined' && 'BarcodeDetector' in window
  );

  // Shared camera capture state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const barcodeVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const barcodeStreamRef = useRef<MediaStream | null>(null);
  const barcodeIntervalRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialImage) {
      setImageDataUrl(initialImage);
      setMode('meal');
    }
  }, [initialImage]);

  useEffect(() => {
    if (initialNote) setMealNote(initialNote);
  }, [initialNote]);

  useEffect(() => {
    if (user) {
      setSelectedPrefs(user.dietaryPreferences);
      setRetainImage(user.retainScanImages);
    }
  }, [user]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  const stopBarcodeCamera = () => {
    if (barcodeIntervalRef.current !== null) {
      window.clearInterval(barcodeIntervalRef.current);
      barcodeIntervalRef.current = null;
    }
    if (barcodeStreamRef.current) {
      barcodeStreamRef.current.getTracks().forEach((t) => t.stop());
      barcodeStreamRef.current = null;
    }
    setBarcodeCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
      stopBarcodeCamera();
    };
  }, []);

  const handleModeSwitch = (next: ScannerMode) => {
    stopCamera();
    stopBarcodeCamera();
    setLocalError(null);
    setCameraError(null);
    onClearError();
    setMode(next);
  };

  const startCamera = async () => {
    setCameraError(null);
    setLocalError(null);
    onClearError();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Camera capture is not supported in this browser context. Please upload an image from your device.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      });
    } catch {
      setCameraError(
        'Unable to access camera. Please allow camera permissions or upload a photo from your device.'
      );
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement('canvas');
    const maxW = 1280;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setImageDataUrl(dataUrl);
    setLabelResult(null);
    setLabelLoggedMsg(null);
    stopCamera();
  };

  const processFile = (file: File) => {
    setLocalError(null);
    onClearError();
    setLabelResult(null);
    setLabelLoggedMsg(null);

    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type.toLowerCase())) {
      setLocalError('Unsupported image format. Please choose a JPEG, PNG, or WebP photograph.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setLocalError('This image exceeds the 6 MB limit. Please select a smaller photograph.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
      }
    };
    reader.onerror = () => {
      setLocalError('Unable to read the selected file.');
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSample = async (path: string, note: string) => {
    setLocalError(null);
    onClearError();
    try {
      const resp = await fetch(path);
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImageDataUrl(reader.result);
          setMealNote(note);
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      setLocalError('Could not load sample image.');
    }
  };

  const togglePref = (pref: DietaryPreference) => {
    setSelectedPrefs((prev) => {
      const next = prev.includes(pref) ? prev.filter((p) => p !== pref) : [...prev, pref];
      const finalPrefs: DietaryPreference[] = next.length > 0 ? next : ['balanced'];
      if (!isAuthenticated) setGuestPreferences(finalPrefs);
      return finalPrefs;
    });
  };

  const handleAnalyzeMeal = () => {
    if (!imageDataUrl) {
      setLocalError('Please upload, capture, or select a sample meal image first.');
      return;
    }
    setLocalError(null);
    onSubmitScan({
      imageDataUrl,
      retainImage: isAuthenticated ? retainImage : false,
      dietaryPreferences: selectedPrefs,
      mealNote: mealNote.trim() || undefined,
    });
  };

  const handleScanLabel = async () => {
    if (!imageDataUrl) {
      setLocalError('Please upload or photograph a Nutrition Facts label first.');
      return;
    }
    setLocalError(null);
    setLabelLoggedMsg(null);
    setLabelLoading(true);
    try {
      const res = await api.scanNutritionLabel(imageDataUrl);
      setLabelResult(res.label);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to read nutrition facts from this image.'
      );
    } finally {
      setLabelLoading(false);
    }
  };

  const handleLogLabelToTracker = async () => {
    if (!isAuthenticated || !labelResult) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      await api.addTrackerLog({
        logDate: today,
        mealSlot: labelLogSlot,
        foodName: labelResult.productName || 'Packaged Food (Label Scan)',
        servingAmount: 1,
        servingUnit: labelResult.servingSize || 'serving',
        cookingMethod: 'original',
        calories: labelResult.caloriesPerServing ?? 0,
        protein: labelResult.proteinGrams ?? 0,
        carbohydrates: labelResult.carbsGrams ?? 0,
        fat: labelResult.fatGrams ?? 0,
        fibre: labelResult.fibreGrams ?? 0,
        sodium: labelResult.sodiumMg ?? null,
        source: 'Nutrition Label OCR',
      });
      setLabelLoggedMsg(`Logged 1 serving to today's ${labelLogSlot}.`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to log item to Daily Tracker.');
    }
  };

  const runBarcodeLookup = async (rawCode: string) => {
    const clean = rawCode.trim().replace(/\s+/g, '');
    if (!/^\d{8,14}$/.test(clean)) {
      setLocalError('Enter a valid 8 to 14 digit numeric barcode (UPC / EAN / GTIN).');
      return;
    }
    setLocalError(null);
    setBarcodeLoggedMsg(null);
    setBarcodeLoading(true);
    setBarcodeInput(clean);
    try {
      const res = await api.lookupBarcode(clean);
      setBarcodeResult(res.product);
    } catch (err) {
      setBarcodeResult(null);
      setLocalError(err instanceof Error ? err.message : 'Unable to look up barcode.');
    } finally {
      setBarcodeLoading(false);
    }
  };

  const startBarcodeCamera = async () => {
    setCameraError(null);
    setLocalError(null);
    if (!barcodeDetectorSupported) {
      setCameraError(
        'Live camera barcode detection is not supported in this browser. Enter the barcode digits below instead.'
      );
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera capture is unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      barcodeStreamRef.current = stream;
      setBarcodeCameraActive(true);
      requestAnimationFrame(() => {
        if (barcodeVideoRef.current) {
          barcodeVideoRef.current.srcObject = stream;
        }
      });

      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector: new (opts: { formats: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;
      const detector = new DetectorCtor({
        formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'],
      });

      barcodeIntervalRef.current = window.setInterval(async () => {
        const video = barcodeVideoRef.current;
        if (!video || video.readyState < 2) return;
        try {
          const codes = await detector.detect(video);
          const found = codes.find((c) => c.rawValue && /^\d{8,14}$/.test(c.rawValue));
          if (found?.rawValue) {
            stopBarcodeCamera();
            runBarcodeLookup(found.rawValue);
          }
        } catch {
          // ignore transient detection frame errors
        }
      }, 450);
    } catch {
      setCameraError('Unable to access camera for barcode scanning. Enter the digits manually below.');
    }
  };

  const handleLogBarcodeToTracker = async () => {
    if (!isAuthenticated || !barcodeResult) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      await api.addTrackerLog({
        logDate: today,
        mealSlot: barcodeLogSlot,
        foodName: barcodeResult.brand
          ? `${barcodeResult.productName} (${barcodeResult.brand})`
          : barcodeResult.productName,
        servingAmount: 100,
        servingUnit: 'g',
        cookingMethod: 'original',
        calories: barcodeResult.per100g.calories ?? 0,
        protein: barcodeResult.per100g.protein ?? 0,
        carbohydrates: barcodeResult.per100g.carbohydrates ?? 0,
        fat: barcodeResult.per100g.fat ?? 0,
        fibre: barcodeResult.per100g.fibre ?? 0,
        sodium: barcodeResult.per100g.sodiumMg ?? null,
        source: barcodeResult.source,
      });
      setBarcodeLoggedMsg(`Logged 100 g to today's ${barcodeLogSlot}.`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to log product to Daily Tracker.');
    }
  };

  const displayError = localError || errorMessage;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-medium text-[#777B73]">
            AI Food Recognition · {isAuthenticated ? 'Signed-in History Enabled' : 'Guest Mode Active'}
          </p>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#34443A]">
            {mode === 'meal'
              ? 'Scan Any Meal, Fruit, or Nigerian Dish'
              : mode === 'label'
              ? 'Nutrition Label OCR Scanner'
              : 'Packaged Food Barcode Lookup'}
          </h1>
          <p className="text-sm sm:text-base text-[#777B73] leading-relaxed">
            {mode === 'meal'
              ? 'Upload a clear photograph or capture directly from your camera. NutriScan AI detects multiple components and matches them against West African and USDA references.'
              : mode === 'label'
              ? 'Photograph a packaged food Nutrition Facts panel to extract calories, sugars, sodium, ingredients, and allergens into structured data.'
              : 'Scan a UPC or EAN barcode with your camera or enter the digits manually to retrieve verified packaged product nutrition from Open Food Facts.'}
          </p>
        </div>

        {/* 3-Mode Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Scanner mode"
          className="inline-flex bg-[#EAE6DC] p-1 rounded-xl border border-[#34443A]/10 self-start"
        >
          {[
            { id: 'meal' as const, label: 'Meal Photo', icon: Camera },
            { id: 'label' as const, label: 'Nutrition Label', icon: FileText },
            { id: 'barcode' as const, label: 'Barcode', icon: Barcode },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleModeSwitch(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#34443A] text-[#FFFFFF]'
                    : 'text-[#777B73] hover:text-[#34443A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {displayError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-[#FFFFFF] border border-[#9E3B33]/35 text-sm text-[#7A2721] flex items-start justify-between gap-4"
        >
          <span>{displayError}</span>
          <button
            type="button"
            onClick={() => {
              setLocalError(null);
              onClearError();
            }}
            className="text-xs font-medium underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* MODE 1 & MODE 2 SHARE IMAGE CAPTURE */}
      {mode !== 'barcode' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Upload / Camera / Preview */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-5">
              {cameraOpen ? (
                <div className="space-y-4">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#34443A] relative">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={capturePhoto}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      Capture Photo
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg hover:bg-[#EAE6DC]/80 transition-colors cursor-pointer"
                    >
                      <VideoOff className="w-4 h-4" />
                      Cancel Camera
                    </button>
                  </div>
                </div>
              ) : imageDataUrl ? (
                <div className="space-y-4">
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#EAE6DC] border border-[#34443A]/10 relative">
                    <img
                      src={imageDataUrl}
                      alt={
                        mode === 'label'
                          ? 'Selected nutrition label ready for OCR extraction'
                          : 'Selected meal ready for nutritional analysis'
                      }
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/30 rounded-lg transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Replace Photo
                      </button>
                      <button
                        type="button"
                        onClick={startCamera}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/30 rounded-lg transition-colors cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        Retake with Camera
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setImageDataUrl(null);
                        setMealNote('');
                        setLabelResult(null);
                        setLabelLoggedMsg(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#777B73] hover:text-[#34443A] transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) processFile(file);
                  }}
                  className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors ${
                    dragActive
                      ? 'border-[#34443A] bg-[#A3B18A]/15'
                      : 'border-[#34443A]/20 bg-[#F7F6F0]/60'
                  }`}
                >
                  <div className="w-12 h-12 rounded-full bg-[#EAE6DC] flex items-center justify-center mx-auto mb-4">
                    <ImagePlus className="w-5 h-5 text-[#34443A]" />
                  </div>
                  <p className="text-base font-semibold text-[#34443A]">
                    {mode === 'label'
                      ? 'Drop a Nutrition Facts label photo here'
                      : 'Drop a food photograph here'}
                  </p>
                  <p className="text-xs text-[#777B73] mt-1 max-w-sm mx-auto leading-relaxed">
                    {mode === 'label'
                      ? 'Make sure the Nutrition Facts table and ingredient list are sharp and well-lit (JPEG, PNG, WebP up to 6 MB).'
                      : 'Accepts prepared meals, fruits, vegetables, raw ingredients, and Nigerian dishes (JPEG, PNG, WebP up to 6 MB).'}
                  </p>

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] transition-colors cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      Upload from Device
                    </button>
                    <button
                      type="button"
                      onClick={startCamera}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg hover:bg-[#A3B18A]/35 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                      Use Camera
                    </button>
                  </div>
                </div>
              )}

              {cameraError && (
                <p className="text-xs text-[#7A2721] bg-[#EAE6DC]/60 p-3 rounded-lg">
                  {cameraError}
                </p>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) processFile(file);
                  e.target.value = '';
                }}
              />
            </div>

            {/* Quick sample images only for Meal mode */}
            {mode === 'meal' && (
              <div className="space-y-3">
                <p className="text-xs font-medium text-[#777B73]">
                  Or load a prepared sample photograph
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {SAMPLE_CARDS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => handleLoadSample(sample.path, sample.note)}
                      className="text-left bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 overflow-hidden hover:border-[#34443A]/35 transition-colors cursor-pointer group"
                    >
                      <div className="aspect-[4/3] bg-[#EAE6DC] overflow-hidden">
                        <img
                          src={sample.path}
                          alt={sample.label}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <p className="p-2.5 text-xs font-medium text-[#34443A] truncate">
                        {sample.label}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Meal Controls OR Nutrition Label OCR Results */}
          {mode === 'meal' ? (
            <div className="lg:col-span-5 bg-[#EAE6DC]/65 rounded-2xl border border-[#34443A]/10 p-6 space-y-6">
              <div className="space-y-2">
                <label htmlFor="meal-note" className="block text-sm font-semibold text-[#34443A]">
                  Optional Context Note
                </label>
                <p className="text-xs text-[#777B73]">
                  Mention preparation methods or hidden ingredients (e.g., “cooked with palm oil”,
                  “unsweetened”, “half plate”).
                </p>
                <textarea
                  id="meal-note"
                  rows={2}
                  maxLength={200}
                  value={mealNote}
                  onChange={(e) => setMealNote(e.target.value)}
                  placeholder="Optional preparation details..."
                  className="w-full rounded-lg bg-[#FFFFFF] border border-[#34443A]/15 px-3.5 py-2.5 text-sm text-[#34443A] placeholder:text-[#777B73]/70"
                />
              </div>

              <div className="space-y-2.5">
                <p className="text-sm font-semibold text-[#34443A]">Dietary Context</p>
                <div className="flex flex-wrap gap-2">
                  {PREF_OPTIONS.map((opt) => {
                    const active = selectedPrefs.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => togglePref(opt.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#34443A] text-[#FFFFFF]'
                            : 'bg-[#FFFFFF] text-[#777B73] border border-[#34443A]/10 hover:text-[#34443A]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isAuthenticated ? (
                <label className="flex items-start gap-3 pt-2 border-t border-[#34443A]/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={retainImage}
                    onChange={(e) => setRetainImage(e.target.checked)}
                    className="mt-0.5 rounded border-[#34443A]/30 accent-[#34443A]"
                  />
                  <span className="text-xs text-[#777B73] leading-relaxed">
                    Retain meal photograph in my private scan history. Uncheck to store only the
                    nutritional breakdown.
                  </span>
                </label>
              ) : (
                <p className="text-xs text-[#777B73] pt-2 border-t border-[#34443A]/10 leading-relaxed">
                  Scanning as guest: your photo is analyzed on the server and not stored after your
                  report is returned. Sign in anytime to save scans to your history.
                </p>
              )}

              <button
                type="button"
                onClick={handleAnalyzeMeal}
                disabled={!imageDataUrl}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Analyze Nutritional Composition
              </button>
            </div>
          ) : (
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#EAE6DC]/65 rounded-2xl border border-[#34443A]/10 p-6 space-y-4">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-[#34443A]">
                    Extract Label Information (OCR)
                  </h2>
                  <p className="text-xs text-[#777B73] leading-relaxed">
                    Reads printed serving size, energy, sugars, saturated/trans fat, sodium,
                    ingredients, and allergens without inventing unreadable values.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleScanLabel}
                  disabled={!imageDataUrl || labelLoading}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {labelLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Extracting Nutrition Facts...
                    </>
                  ) : (
                    <>
                      <FileText className="w-4 h-4" />
                      Read Nutrition Label
                    </>
                  )}
                </button>
              </div>

              {labelResult && (
                <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-5">
                  <div className="border-b border-[#34443A]/10 pb-4 space-y-1">
                    <p className="text-xs text-[#777B73]">
                      {labelResult.brand || 'Packaged Food Label'}
                      {labelResult.servingSize ? ` · Serving: ${labelResult.servingSize}` : ''}
                      {labelResult.servingsPerContainer
                        ? ` (${labelResult.servingsPerContainer} per container)`
                        : ''}
                    </p>
                    <h3 className="font-editorial text-2xl font-medium text-[#34443A]">
                      {labelResult.productName || 'Extracted Nutrition Facts'}
                    </h3>
                  </div>

                  <table className="w-full text-sm border-collapse">
                    <tbody className="divide-y divide-[#34443A]/10">
                      {[
                        { label: 'Calories / Serving', val: labelResult.caloriesPerServing, unit: 'kcal' },
                        { label: 'Protein', val: labelResult.proteinGrams, unit: 'g' },
                        { label: 'Carbohydrates', val: labelResult.carbsGrams, unit: 'g' },
                        { label: 'Total Sugars', val: labelResult.sugarGrams, unit: 'g' },
                        { label: 'Added Sugars', val: labelResult.addedSugarGrams, unit: 'g' },
                        { label: 'Total Fat', val: labelResult.fatGrams, unit: 'g' },
                        { label: 'Saturated Fat', val: labelResult.saturatedFatGrams, unit: 'g' },
                        { label: 'Trans Fat', val: labelResult.transFatGrams, unit: 'g' },
                        { label: 'Dietary Fibre', val: labelResult.fibreGrams, unit: 'g' },
                        { label: 'Sodium', val: labelResult.sodiumMg, unit: 'mg' },
                      ].map((row) => (
                        <tr key={row.label}>
                          <td className="py-2 text-[#34443A] font-medium">{row.label}</td>
                          <td className="py-2 text-right font-mono tabular-nums text-[#34443A]">
                            {row.val !== null && row.val !== undefined
                              ? `${row.val} ${row.unit}`
                              : 'Not legible'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {labelResult.ingredientsText && (
                    <div className="space-y-1 pt-2 border-t border-[#34443A]/10">
                      <p className="text-xs font-semibold text-[#34443A]">Ingredients</p>
                      <p className="text-xs text-[#777B73] leading-relaxed">
                        {labelResult.ingredientsText}
                      </p>
                    </div>
                  )}

                  {labelResult.allergens.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#34443A]">Declared Allergens</p>
                      <p className="text-xs text-[#7A2721]">
                        {labelResult.allergens.join(' · ')}
                      </p>
                    </div>
                  )}

                  {labelResult.observations.length > 0 && (
                    <div className="space-y-1 pt-2 border-t border-[#34443A]/10">
                      <p className="text-xs font-semibold text-[#34443A]">Nutritional Notes</p>
                      <ul className="space-y-1 text-xs text-[#777B73]">
                        {labelResult.observations.map((o, i) => (
                          <li key={i}>· {o}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {labelResult.uncertainties.length > 0 && (
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-[#34443A]">Uncertainties</p>
                      <ul className="space-y-1 text-xs text-[#777B73]">
                        {labelResult.uncertainties.map((u, i) => (
                          <li key={i}>· {u}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {isAuthenticated && (
                    <div className="pt-3 border-t border-[#34443A]/10 space-y-2">
                      <div className="flex items-center gap-2">
                        <select
                          aria-label="Meal slot for label entry"
                          value={labelLogSlot}
                          onChange={(e) => setLabelLogSlot(e.target.value as MealSlot)}
                          className="rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-2.5 py-2 text-xs text-[#34443A]"
                        >
                          <option value="breakfast">Breakfast</option>
                          <option value="lunch">Lunch</option>
                          <option value="dinner">Dinner</option>
                          <option value="snack">Snack</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleLogLabelToTracker}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Log Serving to Daily Tracker
                        </button>
                      </div>
                      {labelLoggedMsg && (
                        <p className="text-xs text-[#34443A] inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          {labelLoggedMsg}
                        </p>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] text-[#777B73] leading-relaxed">
                    {labelResult.disclaimer}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* MODE 3: BARCODE SCANNER */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-6">
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-[#34443A]">Enter or Scan Barcode</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runBarcodeLookup(barcodeInput);
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  placeholder="e.g. 3017620422003"
                  className="flex-1 rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3.5 py-2.5 text-sm font-mono tabular-nums text-[#34443A]"
                />
                <button
                  type="submit"
                  disabled={barcodeLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] disabled:opacity-50 cursor-pointer"
                >
                  {barcodeLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4" />
                  )}
                  Lookup
                </button>
              </form>
            </div>

            <div className="pt-4 border-t border-[#34443A]/10 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#34443A]">Live Camera Scanner</span>
                {barcodeCameraActive ? (
                  <button
                    type="button"
                    onClick={stopBarcodeCamera}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg cursor-pointer"
                  >
                    <VideoOff className="w-3.5 h-3.5" />
                    Stop Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startBarcodeCamera}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Scan with Camera
                  </button>
                )}
              </div>

              {barcodeCameraActive && (
                <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#34443A]">
                  <video
                    ref={barcodeVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {!barcodeDetectorSupported && (
                <p className="text-xs text-[#777B73] leading-relaxed">
                  Browser BarcodeDetector API is unavailable in this environment. Enter any 8–14
                  digit barcode above or try a sample product below.
                </p>
              )}

              {cameraError && (
                <p className="text-xs text-[#7A2721] bg-[#EAE6DC]/60 p-3 rounded-lg">
                  {cameraError}
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-[#34443A]/10 space-y-2.5">
              <p className="text-xs font-medium text-[#777B73]">Try verified Open Food Facts codes</p>
              <div className="flex flex-wrap gap-2">
                {SAMPLE_BARCODES.map((b) => (
                  <button
                    key={b.code}
                    type="button"
                    onClick={() => runBarcodeLookup(b.code)}
                    className="px-3 py-1.5 text-xs text-[#34443A] bg-[#EAE6DC]/70 hover:bg-[#A3B18A]/30 rounded-lg transition-colors cursor-pointer"
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            {barcodeLoading ? (
              <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-12 text-center space-y-3">
                <Loader2 className="w-6 h-6 animate-spin text-[#34443A] mx-auto" />
                <p className="text-sm text-[#777B73]">
                  Querying Open Food Facts product database...
                </p>
              </div>
            ) : barcodeResult ? (
              <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row gap-5 items-start pb-5 border-b border-[#34443A]/10">
                  {barcodeResult.imageUrl && (
                    <img
                      src={barcodeResult.imageUrl}
                      alt={barcodeResult.productName}
                      className="w-24 h-24 object-contain rounded-xl bg-[#F7F6F0] border border-[#34443A]/10 p-2 shrink-0"
                    />
                  )}
                  <div className="space-y-1 flex-1">
                    <p className="text-xs text-[#777B73] font-mono tabular-nums">
                      Barcode {barcodeResult.barcode}
                      {barcodeResult.brand ? ` · ${barcodeResult.brand}` : ''}
                      {barcodeResult.quantity ? ` · ${barcodeResult.quantity}` : ''}
                    </p>
                    <h3 className="font-editorial text-2xl font-medium text-[#34443A]">
                      {barcodeResult.productName}
                    </h3>
                    <p className="text-xs text-[#777B73]">
                      {barcodeResult.servingSize
                        ? `Listed serving: ${barcodeResult.servingSize}`
                        : 'Values normalized per 100 g'}
                      {barcodeResult.nutriScore ? ` · Nutri-Score ${barcodeResult.nutriScore}` : ''}
                      {barcodeResult.novaGroup ? ` · NOVA Group ${barcodeResult.novaGroup}` : ''}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#34443A] mb-3">
                    Nutritional Composition (per 100 g)
                  </p>
                  <table className="w-full text-sm border-collapse">
                    <tbody className="divide-y divide-[#34443A]/10">
                      {[
                        { label: 'Energy', val: barcodeResult.per100g.calories, unit: 'kcal' },
                        { label: 'Protein', val: barcodeResult.per100g.protein, unit: 'g' },
                        { label: 'Carbohydrates', val: barcodeResult.per100g.carbohydrates, unit: 'g' },
                        { label: 'Sugars', val: barcodeResult.per100g.sugar, unit: 'g' },
                        { label: 'Total Fat', val: barcodeResult.per100g.fat, unit: 'g' },
                        { label: 'Saturated Fat', val: barcodeResult.per100g.saturatedFat, unit: 'g' },
                        { label: 'Dietary Fibre', val: barcodeResult.per100g.fibre, unit: 'g' },
                        { label: 'Sodium', val: barcodeResult.per100g.sodiumMg, unit: 'mg' },
                      ].map((row) => (
                        <tr key={row.label}>
                          <td className="py-2.5 text-[#34443A] font-medium">{row.label}</td>
                          <td className="py-2.5 text-right font-mono tabular-nums text-[#34443A]">
                            {row.val !== null && row.val !== undefined
                              ? `${row.val} ${row.unit}`
                              : 'Unavailable'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {barcodeResult.ingredientsText && (
                  <div className="space-y-1 pt-2 border-t border-[#34443A]/10">
                    <p className="text-xs font-semibold text-[#34443A]">Ingredients</p>
                    <p className="text-xs text-[#777B73] leading-relaxed">
                      {barcodeResult.ingredientsText}
                    </p>
                  </div>
                )}

                {isAuthenticated && (
                  <div className="pt-3 border-t border-[#34443A]/10 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Meal slot for barcode item"
                        value={barcodeLogSlot}
                        onChange={(e) => setBarcodeLogSlot(e.target.value as MealSlot)}
                        className="rounded-lg border border-[#34443A]/15 bg-[#F7F6F0] px-3 py-2 text-xs text-[#34443A]"
                      >
                        <option value="breakfast">Breakfast</option>
                        <option value="lunch">Lunch</option>
                        <option value="dinner">Dinner</option>
                        <option value="snack">Snack</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleLogBarcodeToTracker}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg hover:bg-[#29362E] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Log 100 g to Daily Tracker
                      </button>
                    </div>
                    {barcodeLoggedMsg && (
                      <p className="text-xs text-[#34443A] inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        {barcodeLoggedMsg}
                      </p>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-[#777B73] leading-relaxed">
                  Source: {barcodeResult.source}. {barcodeResult.disclaimer}
                </p>
              </div>
            ) : (
              <div className="bg-[#EAE6DC]/55 rounded-2xl border border-[#34443A]/10 p-10 text-center space-y-2">
                <p className="text-sm font-medium text-[#34443A]">No product selected yet</p>
                <p className="text-xs text-[#777B73] max-w-md mx-auto leading-relaxed">
                  Enter an 8 to 14 digit packaged food barcode or pick one of the sample products
                  on the left to view its composition per 100 g.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

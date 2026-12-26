import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Download, FileText, Loader2, X } from 'lucide-react';
import { formatBytes } from '../lib/chatLogic';
import {
  getSharedDocumentPreviewKind,
  inferMimeTypeFromFileName,
  type DocumentVersion,
  type SharedDocument,
} from '../lib/enterpriseLogic';

export interface DocumentPreviewModalProps {
  document: SharedDocument;
  version: DocumentVersion | null;
  dataUrl: string | null;
  loading: boolean;
  error: string | null;
  onDownload: () => void;
  onClose: () => void;
}

export function dataUrlToBlob(dataUrl: string, fallbackMime = 'application/octet-stream'): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (!dataUrl.startsWith('data:') || commaIdx < 0) return null;
    const header = dataUrl.slice(5, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    const isBase64 = header.includes(';base64');
    const mimeMatch = header.split(';')[0]?.trim();
    const mimeType = mimeMatch || fallbackMime;

    if (isBase64) {
      const binary = window.atob(body);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new Blob([bytes], { type: mimeType });
    }
    const decoded = decodeURIComponent(body);
    return new Blob([decoded], { type: mimeType });
  } catch {
    return null;
  }
}

export function triggerDataUrlDownload(dataUrl: string, fileName: string, mimeType?: string): boolean {
  const blob = dataUrlToBlob(dataUrl, mimeType || 'application/octet-stream');
  if (!blob) return false;
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = fileName || 'document';
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  return true;
}

export function DocumentPreviewModal({
  document: sharedDoc,
  version,
  dataUrl,
  loading,
  error,
  onDownload,
  onClose,
}: DocumentPreviewModalProps) {
  const fileName = version?.fileName || sharedDoc.fileName || `${sharedDoc.title}`;
  const mimeType = inferMimeTypeFromFileName(fileName, version?.mimeType || sharedDoc.mimeType);
  const previewKind = getSharedDocumentPreviewKind(mimeType, fileName);
  const versionNumber = version?.version ?? sharedDoc.currentVersion;
  const sizeBytes = version?.sizeBytes ?? 0;

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [textContent, setTextContent] = useState<string | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    setBlobUrl(null);
    setTextContent(null);
    setDecodeError(null);
    if (!dataUrl) return;

    const blob = dataUrlToBlob(dataUrl, mimeType);
    if (!blob) {
      setDecodeError('Could not read the stored file data for preview.');
      return;
    }

    const nextUrl = URL.createObjectURL(blob);
    setBlobUrl(nextUrl);

    let cancelled = false;
    if (previewKind === 'text') {
      void blob
        .text()
        .then((txt) => {
          if (!cancelled) {
            setTextContent(
              txt.length > 250_000
                ? `${txt.slice(0, 250_000)}\n\n… (Preview truncated. Download the file to view all content.)`
                : txt,
            );
          }
        })
        .catch(() => {
          if (!cancelled) setDecodeError('Could not decode text content for preview.');
        });
    }

    return () => {
      cancelled = true;
      URL.revokeObjectURL(nextUrl);
    };
  }, [dataUrl, mimeType, previewKind]);

  const subtitle = useMemo(() => {
    const parts = [fileName, `v${versionNumber}`];
    if (sizeBytes > 0) parts.push(formatBytes(sizeBytes));
    if (version?.uploadedByName) parts.push(`by ${version.uploadedByName}`);
    return parts.join(' · ');
  }, [fileName, versionNumber, sizeBytes, version?.uploadedByName]);

  const effectiveError = error || decodeError;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${sharedDoc.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-white shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">{sharedDoc.title}</h2>
              <p className="text-xs text-slate-500 truncate tabular-nums">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onDownload}
              disabled={loading || !dataUrl}
              className="min-h-[36px] px-3 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="w-9 h-9 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-[260px] overflow-auto bg-[#F5F8FC] p-4 sm:p-5 flex flex-col">
          {loading ? (
            <div className="flex-1 flex flex-col items-center justify-center gap-2 text-slate-600 py-14">
              <Loader2 className="w-6 h-6 animate-spin text-[#0E4DA4]" />
              <p className="text-sm font-medium">Loading file from workspace…</p>
            </div>
          ) : effectiveError ? (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-start gap-2.5 text-rose-800 max-w-lg mx-auto my-10">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="text-xs leading-relaxed">{effectiveError}</p>
            </div>
          ) : !dataUrl ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-14 px-4">
              <FileText className="w-10 h-10 text-slate-300 mb-3" />
              <p className="text-sm font-semibold text-slate-800">
                No file attached to this version
              </p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                This version was recorded without uploading a file (for example, a metadata-only bump or a legacy entry).
              </p>
            </div>
          ) : previewKind === 'image' && blobUrl ? (
            <div className="flex-1 flex items-center justify-center">
              <img
                src={blobUrl}
                alt={fileName}
                className="max-w-full max-h-[68vh] object-contain rounded-xl border border-slate-200 bg-white shadow-sm"
              />
            </div>
          ) : previewKind === 'pdf' && blobUrl ? (
            <iframe
              src={blobUrl}
              title={`PDF preview of ${fileName}`}
              className="w-full flex-1 min-h-[65vh] rounded-xl border border-slate-200 bg-white"
            />
          ) : previewKind === 'text' ? (
            <pre className="w-full flex-1 overflow-auto rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-slate-800 font-mono whitespace-pre-wrap break-words">
              {textContent ?? 'Preparing text preview…'}
            </pre>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-14 px-4">
              <div className="w-12 h-12 rounded-2xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center mb-3">
                <FileText className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900">{fileName}</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                In-app preview isn&apos;t available for this file type ({mimeType}). Download the file to open it on your device.
              </p>
              <button
                type="button"
                onClick={onDownload}
                className="mt-4 min-h-[40px] px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download {fileName}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

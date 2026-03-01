import React, { useRef, useState } from "react";
import { t, Language } from "../lib/i18n";
import { useStore } from "../lib/useStore";

interface FileUploaderProps {
  onFileProcessed: (text: string, name: string) => void;
}

export const FileUploader: React.FC<FileUploaderProps> = ({ onFileProcessed }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const language = useStore((s) => s.language);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    setError("");
    setLoading(true);

    const form = new FormData();
    form.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: form,
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || `Upload failed with status ${res.status}`);
      }
      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Upload processing failed");
      onFileProcessed(data.textContent, data.fileName);
    } catch (err: any) {
      setError(err.message || "Failed to upload file");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center p-8 border border-stone-700 rounded-2xl bg-stone-900">
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <button
        onClick={() => inputRef.current?.click()}
        disabled={loading}
        className="px-4 py-2 bg-amber-500 text-stone-900 rounded-xl"
      >
        {loading ? t(language, "uploading") : t(language, "uploadFile")}
      </button>
      {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
      <p className="text-xs text-stone-500 mt-1">{t(language, "supportedFormats")}</p>
    </div>
  );  
}; 
  

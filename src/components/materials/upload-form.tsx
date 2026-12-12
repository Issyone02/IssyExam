"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { fileTypeOf, formatSize, safeFileName } from "@/lib/files";

type Course = { id: string; name: string };

type Item = {
  id: string;
  fileName: string;
  size: number;
  state: "queued" | "uploading" | "processing" | "done" | "error" | "cancelled";
  progress: number;
  message?: string;
  documentId?: string;
};

async function sha256(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Uploads to Supabase Storage with a progress bar and a way to cancel.
function uploadWithProgress(
  url: string,
  token: string,
  apiKey: string,
  file: File,
  onProgress: (percent: number) => void,
  register: (xhr: XMLHttpRequest) => void
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    register(xhr);
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", apiKey);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("upload_failed"));
    xhr.onerror = () => reject(new Error("network"));
    xhr.onabort = () => reject(new Error("aborted"));

    const body = new FormData();
    body.append("cacheControl", "3600");
    body.append("", file);
    xhr.send(body);
  });
}

export function UploadForm({
  courses,
  userId,
  maxMb,
}: {
  courses: Course[];
  userId: string;
  maxMb: number;
}) {
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelled = useRef(new Set<string>());
  const requests = useRef(new Map<string, XMLHttpRequest>());

  const busy = items.some((i) => ["queued", "uploading", "processing"].includes(i.state));

  const hasFinished = items.some((i) => ["done", "error", "cancelled"].includes(i.state));

  function clearFinished() {
    setItems((prev) => prev.filter((i) => ["queued", "uploading", "processing"].includes(i.state)));
  }

  //When you come back to this page, forgetfinished uplods so deletedfiles are notshown again.
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setItems((prev) => prev.filter((i) => ["queued", "uploading", "processing"].includes(i.state)))
  );
  return () => cancelAnimationFrame(frame);
}, []);

  function patch(id: string, changes: Partial<Item>) {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...changes } : i)));
  }

  async function processFile(id: string, file: File, course: string) {
    const supabase = createClient();
    const type = fileTypeOf(file.name);
    if (!type) return;

    try {
      patch(id, { state: "uploading", progress: 0, message: "Checking file…" });
      const hash = await sha256(file);
      if (cancelled.current.has(id)) {
        patch(id, { state: "cancelled", message: "Cancelled" });
        return;
      }

      const { data: existing } = await supabase
        .from("documents")
        .select("id")
        .eq("course_id", course)
        .eq("content_hash", hash)
        .maybeSingle();
      if (existing) {
        patch(id, { state: "error", message: "You already uploaded this file to this course." });
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        patch(id, { state: "error", message: "Your session expired. Please log in again." });
        return;
      }

      const documentId = crypto.randomUUID();
      const path = `${userId}/${documentId}/${safeFileName(file.name)}`;

      patch(id, { message: "Uploading…" });
      await uploadWithProgress(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/documents/${path}`,
        session.access_token,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        file,
        (percent) => patch(id, { progress: percent }),
        (xhr) => requests.current.set(id, xhr)
      );
      requests.current.delete(id);

      const { error: insertError } = await supabase.from("documents").insert({
        id: documentId,
        user_id: userId,
        course_id: course,
        name: file.name.replace(/\.[^.]+$/, ""),
        original_filename: file.name,
        file_type: type,
        file_size: file.size,
        storage_path: path,
        content_hash: hash,
      });
      if (insertError) {
        await supabase.storage.from("documents").remove([path]);
        patch(id, { state: "error", message: "Could not save this file. Please try again." });
        return;
      }

      patch(id, { state: "processing", progress: 100, message: "Reading the document…", documentId });
      const response = await fetch(`/api/documents/${documentId}/process`, { method: "POST" });
      const result = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null;

      if (response.ok && result?.ok) {
        patch(id, { state: "done", message: "Ready", documentId });
      } else {
        patch(id, { state: "error", message: result?.error ?? "Processing failed.", documentId });
      }
    } catch (err) {
      requests.current.delete(id);
      if (err instanceof Error && err.message === "aborted") {
        patch(id, { state: "cancelled", message: "Cancelled" });
      } else {
        patch(id, { state: "error", message: "Upload failed. Check your connection and try again." });
      }
    }
  }

  function addFiles(list: FileList | File[]) {
    const accepted: { id: string; file: File }[] = [];
    const created: Item[] = [];

    for (const file of Array.from(list)) {
      const id = crypto.randomUUID();
      let error: string | undefined;
      if (!fileTypeOf(file.name)) {
        error = /\.(doc|ppt)$/i.test(file.name)
          ? "Old .doc and .ppt files are not supported. Save the file as .docx or .pptx."
          : "Only PDF, Word (.docx) and PowerPoint (.pptx) files are supported.";
      } else if (file.size === 0) {
        error = "This file is empty.";
      } else if (file.size > maxMb * 1024 * 1024) {
        error = `This file is larger than ${maxMb} MB.`;
      }

      created.push({
        id,
        fileName: file.name,
        size: file.size,
        state: error ? "error" : "queued",
        progress: 0,
        message: error ?? "Waiting…",
      });
      if (!error) accepted.push({ id, file });
    }

    setItems((prev) => [...prev, ...created]);

    // Upload one at a time so the connection is not overloaded.
    void (async () => {
      for (const { id, file } of accepted) {
        if (cancelled.current.has(id)) continue;
        await processFile(id, file, courseId);
      }
    })();
  }

  function cancel(id: string) {
    cancelled.current.add(id);
    requests.current.get(id)?.abort();
    setItems((prev) =>
      prev.map((i) => (i.id === id && i.state === "queued" ? { ...i, state: "cancelled", message: "Cancelled" } : i))
    );
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    if (courseId && e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
  }

  function handleSelect(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) addFiles(e.target.files);
    e.target.value = "";
  }

  if (courses.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
        <p>You need a course before you can upload material.</p>
        <Link href="/courses" className="mt-3 inline-block font-medium text-indigo-600 hover:underline">
          Add your first course
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="course">Upload into course</Label>
        <select
          id="course"
          value={courseId}
          disabled={busy}
          onChange={(e) => setCourseId(e.target.value)}
          className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm sm:max-w-sm"
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <label
        htmlFor="file-input"
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
          dragging ? "border-indigo-500 bg-indigo-50" : "border-slate-300 bg-white hover:border-indigo-400"
        }`}
      >
        <p className="font-semibold text-[#0B1F4B]">Drag files here, or tap to browse</p>
        <p className="text-sm text-slate-500">PDF, Word (.docx) or PowerPoint (.pptx), up to {maxMb} MB each</p>
        <input
          id="file-input"
          ref={inputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.pptx"
          onChange={handleSelect}
          className="sr-only"
        />
      </label>

      {hasFinished && (
        <button type="button" onClick={clearFinished} className="text-sm text-slate-600 underline">
          Clear finished
          </button>
      )}
      {items.length > 0 && (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#0B1F4B]">{item.fileName}</p>
                  <p
                    className={`text-xs ${
                      item.state === "error"
                        ? "text-red-600"
                        : item.state === "done"
                          ? "text-emerald-700"
                          : "text-slate-500"
                    }`}
                  >
                    {formatSize(item.size)} · {item.message}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {(item.state === "queued" || item.state === "uploading") && (
                    <Button type="button" variant="outline" size="sm" onClick={() => cancel(item.id)}>
                      Cancel
                    </Button>
                  )}
                  {item.documentId && (item.state === "done" || item.state === "error") && (
                    <Link
                      href={`/materials/${item.documentId}`}
                      className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Open
                    </Link>
                  )}
                </div>
              </div>
              {(item.state === "uploading" || item.state === "processing") && (
                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full bg-indigo-600 transition-all ${
                      item.state === "processing" ? "animate-pulse" : ""
                    }`}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <Link href="/materials" className="inline-block text-sm font-medium text-indigo-600 hover:underline">
        Go to my materials
      </Link>
    </div>
  );
}

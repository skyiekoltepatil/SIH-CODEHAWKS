/**
 * Robust Document & Avatar Upload Utility
 * Tier 1: Docker PostgreSQL BYTEA Vault via /api/citizen/avatar & /api/citizen/documents
 * Tier 2: Compressed Data URL fallback when offline / unauthenticated
 */

import { auth } from "../firebase.js";
import { getBackendBaseUrl, getFirebaseBearerToken } from "../services/dockerApi.js";

/**
 * Compresses an image file via Canvas to keep payload size lightweight (<200KB)
 * for seamless cloud database storage.
 */
export const compressImage = (file, maxDimension = 1200, quality = 0.8) => {
  return new Promise((resolve) => {
    if (!file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        resolve(dataUrl);
      };
      img.onerror = () => resolve(e.target.result);
      img.src = e.target.result;
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
};

/**
 * Converts any file to Data URL with automatic image compression
 */
export const fileToDataUrl = async (file) => {
  if (file.type.startsWith("image/")) {
    return await compressImage(file);
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

const SAFE_DATA_URL_PREFIXES = [
  "data:image/png;",
  "data:image/jpeg;",
  "data:image/jpg;",
  "data:image/webp;",
  "data:application/pdf;",
];

/**
 * Converts a Base64 data URL to a Blob URL for safe opening in new browser tabs.
 * Rejects unsafe schemes (http:, javascript:, data:text/html, data:image/svg+xml).
 */
export const openDocumentUrl = (url, filename = "document") => {
  if (!url || typeof url !== "string") return;
  const trimmed = url.trim();

  if (trimmed.startsWith("https://")) {
    window.open(trimmed, "_blank", "noopener,noreferrer");
    return;
  }

  const lower = trimmed.toLowerCase();
  if (lower.startsWith("data:")) {
    const isSafeMime = SAFE_DATA_URL_PREFIXES.some((prefix) =>
      lower.startsWith(prefix),
    );
    if (!isSafeMime) {
      console.warn("Blocked unsafe data URL MIME type");
      return;
    }
    try {
      const parts = trimmed.split(",");
      const mimeMatch = parts[0].match(/:(.*?);/);
      const mime = mimeMatch ? mimeMatch[1] : "application/octet-stream";
      const bstr = atob(parts[1]);
      let n = bstr.length;
      const u8arr = new Uint8Array(n);
      while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
      }
      const blob = new Blob([u8arr], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      window.open(blobUrl, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (e) {
      console.error("Failed to open data URL as blob, downloading instead:", e);
      const a = document.createElement("a");
      a.href = trimmed;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  }
};

function dataUrlToBlob(dataUrl, fallbackMime = "image/jpeg") {
  const parts = String(dataUrl || "").split(",");
  if (parts.length < 2) return null;
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const bin = atob(parts[1]);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    arr[i] = bin.charCodeAt(i);
  }
  return new Blob([arr], { type: mime });
}

/**
 * Uploads a document to Docker PostgreSQL BYTEA Vault when authenticated,
 * with Base64 data URL fallback for offline / pre-auth sessions.
 */
export const uploadDocument = async (file, docType = "Document") => {
  const dataUrl = await fileToDataUrl(file);
  if (!dataUrl) {
    throw new Error("Could not read selected file.");
  }

  const baseUrl = getBackendBaseUrl();
  if (baseUrl && auth?.currentUser) {
    try {
      const token = await getFirebaseBearerToken();
      const uploadBlob =
        file.type.startsWith("image/") && dataUrl.startsWith("data:image/")
          ? dataUrlToBlob(dataUrl, "image/jpeg") || file
          : file;
      const formData = new FormData();
      formData.append("file", uploadBlob, file.name || "document");
      formData.append("label", docType);
      formData.append("docType", docType);
      formData.append("name", file.name || "document");

      const res = await fetch(`${baseUrl}/api/citizen/documents`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (res.ok) {
        const body = await res.json();
        if (body?.document?.url) {
          return {
            ...body.document,
            name: body.document.name || file.name,
            size: body.document.size || file.size,
            storage: "docker-postgres",
          };
        }
      }
    } catch {
      // fallback cleanly to compressed data URL below
    }
  }

  return {
    name: file.name,
    url: dataUrl,
    size: file.size,
    storage: "local-fallback",
  };
};

/**
 * Compresses and uploads a profile photo to Docker PostgreSQL (/api/citizen/avatar),
 * falling back cleanly to /api/citizen/documents + /api/auth/me or a compact avatar thumbnail.
 */
export const uploadProfilePhoto = async (file) => {
  if (!file) throw new Error("No photo selected.");
  if (file.type && !file.type.startsWith("image/")) {
    throw new Error("Please select an image file (JPG, PNG, or WebP).");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("File too large — max 5 MB.");
  }

  const compressedDataUrl = await compressImage(file, 512, 0.85);
  if (!compressedDataUrl) {
    throw new Error("Could not process image file.");
  }

  const baseUrl = getBackendBaseUrl();
  if (baseUrl && auth?.currentUser) {
    try {
      let token = await getFirebaseBearerToken();
      const blob = dataUrlToBlob(compressedDataUrl, "image/jpeg") || file;
      const buildFormData = () => {
        const formData = new FormData();
        formData.append("file", blob, file.name || "avatar.jpg");
        formData.append("name", file.name || "avatar.jpg");
        return formData;
      };

      let avatarRes = await fetch(`${baseUrl}/api/citizen/avatar`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: buildFormData(),
      });

      if (avatarRes.status === 401) {
        token = await getFirebaseBearerToken(true);
        if (token) {
          avatarRes = await fetch(`${baseUrl}/api/citizen/avatar`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
            body: buildFormData(),
          });
        }
      }

      if (avatarRes.ok) {
        const body = await avatarRes.json().catch(() => null);
        if (body?.url) {
          return {
            name: file.name,
            url: body.url,
            size: blob.size,
            storage: "docker-postgres",
          };
        }
      } else if (avatarRes.status === 404) {
        // Fallback for servers that only expose /api/citizen/documents + /api/auth/me
        const uploadedDoc = await uploadDocument(file, "Profile Photo");
        if (uploadedDoc?.url) {
          await fetch(`${baseUrl}/api/auth/me`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              photoURL: uploadedDoc.url,
              documents: { photo: { url: uploadedDoc.url, name: file.name } },
            }),
          }).catch(() => {});
          return uploadedDoc;
        }
      }
    } catch {
      // Fall back cleanly to compressed data URL below when backend is unreachable
    }
  }

  return {
    name: file.name,
    url: compressedDataUrl,
    size: file.size,
    storage: "local-fallback",
  };
};

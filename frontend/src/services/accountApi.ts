import type { LibraryActivity, MediaCategory, RecommendationPage, SavedMedia, SavedMediaUpdate } from "../types/media";
import { apiBaseUrl } from "./apiBaseUrl";

export interface Account {
  id: string;
  email: string;
}

export class AccountApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AccountApiError";
    this.status = status;
  }
}

export interface AuthResponse {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  account: Account;
}

async function request<T>(path: string, options: RequestInit = {}, baseUrl = apiBaseUrl): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { detail?: string }
      | null;
    throw new AccountApiError(body?.detail ?? `Request failed (${response.status}).`, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function authorized(token: string, method = "GET"): RequestInit {
  return {
    method,
    cache: "no-store",
    headers: { Authorization: `Bearer ${token}` },
  };
}

// Send these rate-limited requests through Render's public ingress directly
// so it sees the browser's address instead of the Vercel rewrite's address.
const credentialApiBaseUrl = import.meta.env.PROD && window.location.hostname === "soumadip-tastera.vercel.app"
  ? "https://tastera.onrender.com/api/v1"
  : apiBaseUrl;

export function registerAccount(email: string, password: string) {
  return request<AuthResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  }, credentialApiBaseUrl);
}

export function signIn(email: string, password: string) {
  return request<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  }, credentialApiBaseUrl);
}

export function getCurrentAccount(token: string) {
  return request<Account>("/auth/me", authorized(token));
}

export function exportAccountData(token: string) {
  return request<Record<string, unknown>>("/auth/me/export", authorized(token));
}

export function deleteAccount(token: string) {
  return request<void>("/auth/me", authorized(token, "DELETE"));
}

export async function getSavedMedia(token: string) {
  const response = await request<{ items: SavedMedia[] }>(
    "/me/saved",
    authorized(token),
  );
  return response.items;
}

export async function getLibraryActivity(token: string, limit = 20) {
  const response = await request<{ items: LibraryActivity[] }>(
    `/me/saved/activity?limit=${limit}`,
    authorized(token),
  );
  return response.items;
}

export function getRecommendations(
  token: string,
  signal?: AbortSignal,
  offset = 0,
  excludeIds: string[] = [],
  category?: MediaCategory,
  strategy: "auto" | "genre" | "item_item" = "auto",
  limit = 20,
) {
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset), strategy });
  if (category) query.set("category", category);
  excludeIds.forEach((id) => query.append("exclude_ids", id));
  return request<RecommendationPage>(`/me/recommendations?${query.toString()}`, {
    ...authorized(token),
    signal,
  });
}

export function setRecommendationFeedback(
  token: string,
  mediaId: string,
  feedback: "more" | "less",
) {
  return request<{ media_id: string; feedback: "more" | "less" }>(
    `/me/recommendations/feedback/${encodeURIComponent(mediaId)}`,
    {
      ...authorized(token, "PUT"),
      body: JSON.stringify({ feedback }),
    },
  );
}

export function clearRecommendationFeedback(token: string, mediaId: string) {
  return request<void>(
    `/me/recommendations/feedback/${encodeURIComponent(mediaId)}`,
    authorized(token, "DELETE"),
  );
}

export function saveMedia(token: string, mediaId: string) {
  return request<SavedMedia>(`/me/saved/${encodeURIComponent(mediaId)}`, {
    ...authorized(token, "PUT"),
  });
}

export function updateSavedMedia(token: string, mediaId: string, update: SavedMediaUpdate) {
  return request<SavedMedia>(`/me/saved/${encodeURIComponent(mediaId)}`, {
    ...authorized(token, "PATCH"),
    body: JSON.stringify(update),
  });
}

export function removeSavedMedia(token: string, mediaId: string) {
  return request<void>(`/me/saved/${encodeURIComponent(mediaId)}`, {
    ...authorized(token, "DELETE"),
  });
}

export interface ServerCollection {
  id: string;
  name: string;
  description: string;
  visibility: "private" | "unlisted" | "public";
  share_slug: string;
  items: import("../types/media").Media[];
}

export function getCollections(token: string) {
  return request<ServerCollection[]>("/me/collections", authorized(token));
}

export function saveCollection(token: string, collection: Omit<ServerCollection, "share_slug" | "id"> & { id?: string }) {
  const payload = { name: collection.name, description: collection.description, visibility: collection.visibility, media_ids: collection.items.map((item) => item.id) };
  return request<ServerCollection>(`/me/collections${collection.id ? `/${encodeURIComponent(collection.id)}` : ""}`, {
    ...authorized(token, collection.id ? "PUT" : "POST"),
    body: JSON.stringify(payload),
  });
}

export function removeCollection(token: string, id: string) {
  return request<void>(`/me/collections/${encodeURIComponent(id)}`, authorized(token, "DELETE"));
}

export function getSharedCollection(slug: string) {
  return request<ServerCollection>(`/share/collections/${encodeURIComponent(slug)}`);
}

export type PublicPerson = { id: string; display_name: string; followers: number; following: boolean };
export function getCommunityProfile(token: string) {
  return request<{ display_name: string; public_profile: boolean }>("/me/community/profile", authorized(token));
}
export function getPublicPeople(token: string) {
  return request<PublicPerson[]>("/community/people", authorized(token));
}
export function followPerson(token: string, id: string) {
  return request<void>(`/community/follows/${encodeURIComponent(id)}`, authorized(token, "PUT"));
}
export function unfollowPerson(token: string, id: string) {
  return request<void>(`/community/follows/${encodeURIComponent(id)}`, authorized(token, "DELETE"));
}
export function updateCommunityProfile(token: string, displayName: string, publicProfile: boolean) {
  return request<{ display_name: string; public_profile: boolean }>("/me/community/profile", {
    ...authorized(token, "PUT"),
    body: JSON.stringify({ display_name: displayName, public_profile: publicProfile }),
  });
}

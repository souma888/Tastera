import { useMemo, useState } from "react";
import type { ToastKind } from "../components/Toast";
import {
  AccountApiError, getCurrentAccount, getLibraryActivity, getSavedMedia, removeSavedMedia,
  saveMedia, updateSavedMedia, type Account,
} from "../services/accountApi";
import type { LibraryActivity, SavedMedia, SavedMediaUpdate } from "../types/media";

export function readCachedLibrary(accountId: string | undefined): SavedMedia[] {
  if (!accountId) return [];
  try {
    const value = JSON.parse(sessionStorage.getItem(`tastera_cached_library_${accountId}`) ?? "[]") as unknown;
    return Array.isArray(value) ? value as SavedMedia[] : [];
  } catch {
    return [];
  }
}


export function useLibrary({
  account, authToken, setAccount, addToast, onRequireSignIn,
}: {
  account: Account | null;
  authToken: string | null;
  setAccount: (account: Account) => void;
  addToast: (message: string, kind?: ToastKind) => void;
  onRequireSignIn: (message: string) => void;
}) {
  const [savedItems, setSavedItems] = useState<SavedMedia[]>(() => sessionStorage.getItem("tastera_access_token") ? readCachedLibrary(account?.id) : []);
  const [libraryActivity, setLibraryActivity] = useState<LibraryActivity[]>([]);
  const [libraryUpdateBusyIds, setLibraryUpdateBusyIds] = useState<string[]>([]);
  const [libraryUpdateErrors, setLibraryUpdateErrors] = useState<Record<string, string>>({});
  const saved = useMemo(() => savedItems.map((item) => item.id), [savedItems]);
  const [savedActionError, setSavedActionError] = useState<string | null>(null);
  const [libraryLoadError, setLibraryLoadError] = useState<string | null>(null);
  const [isLibraryRefreshing, setIsLibraryRefreshing] = useState(false);
  const [savingIds, setSavingIds] = useState<string[]>([]);
  async function refreshLibrary() {
    if (!authToken) {
      onRequireSignIn("Sign in to load your saved items.");
      return;
    }
    setIsLibraryRefreshing(true);
    setLibraryLoadError(null);
    try {
      const currentAccount = await getCurrentAccount(authToken);
      setAccount(currentAccount);
      const items = await getSavedMedia(authToken);
      setSavedItems(items);
      setLibraryLoadError(null);
      setSavedActionError(null);
    } catch (error) {
      if (error instanceof AccountApiError && error.status === 401) {
        onRequireSignIn("Your session expired. Sign in again to see and update your saved items.");
      } else {
        setLibraryLoadError(`Your saved items could not be refreshed. They are still on your account. ${error instanceof Error ? error.message : "Try again in a moment."}`);
      }
    } finally {
      setIsLibraryRefreshing(false);
    }
  }

  async function toggleSaved(id: string) {
    if (!authToken) {
      onRequireSignIn("Sign in or create an account to save items to your Library.");
      return;
    }
    if (savingIds.includes(id)) return;

    setSavedActionError(null);
    setSavingIds((current) => [...current, id]);
    try {
      if (saved.includes(id)) {
        await removeSavedMedia(authToken, id);
        setSavedItems((current) => current.filter((item) => item.id !== id));
        addToast("Removed from Library", "info");
      } else {
        const item = await saveMedia(authToken, id);
        setSavedItems((current) =>
          current.some((savedItem) => savedItem.id === id)
            ? current
            : [item, ...current],
        );
        addToast("Saved to Library ✓", "success");
      }
      setLibraryActivity(await getLibraryActivity(authToken));
      setLibraryLoadError(null);
    } catch (error) {
      if (error instanceof AccountApiError && error.status === 401) {
        onRequireSignIn("Your session expired. Sign in again to save or remove items.");
        return;
      }
      setSavedActionError(
        error instanceof Error ? error.message : "Could not update your Library.",
      );
    } finally {
      setSavingIds((current) => current.filter((savingId) => savingId !== id));
    }
  }

  async function updateLibraryItem(id: string, update: SavedMediaUpdate) {
    if (!authToken || libraryUpdateBusyIds.includes(id)) return;
    setLibraryUpdateBusyIds((current) => [...current, id]);
    setLibraryUpdateErrors((current) => ({ ...current, [id]: "" }));
    try {
      const updated = await updateSavedMedia(authToken, id, update);
      setSavedItems((current) => current.map((item) => item.id === id ? updated : item));
      setLibraryActivity(await getLibraryActivity(authToken));
    } catch (error) {
      setLibraryUpdateErrors((current) => ({
        ...current,
        [id]: error instanceof Error ? error.message : "Could not update this Library item.",
      }));
    } finally {
      setLibraryUpdateBusyIds((current) => current.filter((itemId) => itemId !== id));
    }
  }

  return {
    savedItems, setSavedItems, saved, libraryActivity, setLibraryActivity, libraryUpdateBusyIds,
    libraryUpdateErrors, savedActionError, setSavedActionError, libraryLoadError, setLibraryLoadError,
    isLibraryRefreshing, savingIds, refreshLibrary, toggleSaved, updateLibraryItem,
  };
}

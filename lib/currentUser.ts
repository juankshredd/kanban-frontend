// Reads the user id from the stored JWT without verifying it. Only for
// deciding what to show; the backend is what enforces permissions.
export function getCurrentUserId(): string | null {
  const payload = localStorage.getItem("token")?.split(".")[1];
  if (!payload) return null;

  try {
    const { id } = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof id === "string" ? id : null;
  } catch {
    return null;
  }
}

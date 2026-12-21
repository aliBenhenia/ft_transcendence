/** Address of a live connection on this same site. */
export const socketUrl = (path: "connection" | "pingpong", params: Record<string, string>) => {
  const own = `${window.location.protocol === "https:" ? "wss" : "ws"}://${window.location.host}/ws`;
  const base = (process.env.NEXT_PUBLIC_WS_URL || own).replace(/\/$/, "");
  return `${base}/${path}/?${new URLSearchParams(params)}`;
};

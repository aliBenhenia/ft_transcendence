export interface Features {
  email: boolean;
  oauth42: string | null;
}

let loaded: Promise<Features> | null = null;

/** What the server is set up for: buttons that could not work are not shown. */
export const getFeatures = () => {
  loaded ??= fetch("/api/features/")
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .catch(() => {
      loaded = null;
      return { email: false, oauth42: null };
    });
  return loaded!;
};

/** "Sign in with 42", protected with a one-time value checked on return. */
export const goTo42 = (url: string) => {
  const state = crypto.randomUUID();
  sessionStorage.setItem("oauthState", state);
  window.location.href = `${url}&state=${state}`;
};

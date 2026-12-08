// ===================== EDIT THIS FILE =====================
// After deploying the server, paste the two values it gives you below.
window.JAM_CONFIG = {
  // Your Worker URL from `npx wrangler deploy` (no trailing slash)
  API_URL: "https://gj-4e53cq6r.gds-x7k2p9.workers.dev",

  // From server/public-key.txt (created by `npm run setup`)
  SERVER_PUBLIC_KEY: "BOIzkurwWuujJrqb6Oo0ESizrywFRTsDBSPAaYXoWWm12cAj7ukHdKAzR92ZYst6ed4LW4SMZxUag3fam+Ir5nE=",

  // Optional: Cloudflare Turnstile site key (free "are you human" check). Leave "" to turn off.
  TURNSTILE_SITEKEY: "",

  // Event details shown on the site
  EVENT: {
    society: "Game Development Society",
    title: "Christmas Game Jam",
    prompt: "KEY",
    deadline: "2027-01-11T23:59:00Z",       // keep in sync with DEADLINE in wrangler.toml
    deadlineLabel: "Now – Mon 11 Jan 2027",
    maxTeam: 5,
    meetings: "Monday 12:50",
    room: "Room 217",
    email: "sinhav@stpaulsschool.org.uk",
    prize: "Undisclosed monetary prize",
  },
};

const markdownThemDemo = "https://the-long-ride.github.io/markdown-them/";

export function getProjectDemo(value?: string | null) {
  if (!value) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password) return null;

  const host = url.hostname;
  const youtubeHosts = [
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "www.youtube-nocookie.com",
  ];
  const segments = url.pathname.split("/");
  const videoId =
    host === "youtu.be"
      ? segments[1]
      : youtubeHosts.includes(host)
        ? url.pathname === "/watch"
          ? url.searchParams.get("v")
          : ["embed", "shorts", "live"].includes(segments[1] ?? "")
            ? segments[2]
            : null
        : null;

  if (videoId && /^[\w-]{11}$/.test(videoId)) {
    return {
      href: url.href,
      embed: `https://www.youtube-nocookie.com/embed/${videoId}`,
      sandbox: "allow-scripts allow-same-origin allow-presentation",
    };
  }
  return {
    href: url.href,
    embed: url.href,
    // The first-party converter uses localStorage. Other project websites get an isolated origin.
    sandbox:
      url.href === markdownThemDemo
        ? "allow-scripts allow-forms allow-same-origin"
        : "allow-scripts allow-forms",
  };
}

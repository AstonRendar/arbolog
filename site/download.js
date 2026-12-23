fetch("https://api.github.com/repos/AstonRendar/arbolog/releases/latest")
  .then((response) => (response.ok ? response.json() : null))
  .then((release) => {
    if (!release) return;
    document.getElementById("release-version").textContent =
      ` (${release.tag_name})`;
    for (const link of document.querySelectorAll("a[data-asset]")) {
      const asset = release.assets.find((candidate) =>
        candidate.name.endsWith(link.dataset.asset),
      );
      if (asset) link.href = asset.browser_download_url;
    }
  })
  .catch(() => {});

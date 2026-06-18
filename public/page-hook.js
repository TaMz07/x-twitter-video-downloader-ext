(function () {
  const PREFIX = "x-twitter-video-downloader";

  function extractTweetMediaPairs(json) {
    const results = [];

    function walk(node) {
      if (!node || typeof node !== "object") return;

      if (node.rest_id && node.legacy?.extended_entities?.media) {
        const tweetId = node.rest_id;
        const mediaList = node.legacy.extended_entities.media;

        const urls = mediaList
          .flatMap((m) => m.video_info?.variants ?? [])
          .filter((v) => v.content_type === "video/mp4")
          .sort((a, b) => (b.bitrate ?? 0) - (a.bitrate ?? 0))
          .map((v) => v.url);

        if (urls.length) {
          results.push({ tweetId, urls });
        }
      }

      for (const key in node) {
        walk(node[key]);
      }
    }

    walk(json);
    return results;
  }

  const originalFetch = window.fetch;

  window.fetch = async (...args) => {
    const response = await originalFetch(...args);

    try {
      const url = args[0]?.toString?.() || "";

      if (url.includes("/graphql/")) {
        const cloned = response.clone();

        cloned
          .json()
          .then((json) => {
            const pairs = extractTweetMediaPairs(json);
            if (pairs.length) {
              window.postMessage(
                {
                  source: PREFIX,
                  type: "GRAPHQL_RESPONSE",
                  payload: { pairs },
                },
                "*",
              );
            }
          })
          .catch(() => {});
      }
    } catch (error) {}

    return response;
  };

  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this._url = url;
    return originalXHROpen.apply(this, [method, url, ...rest]);
  };

  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener("load", function () {
      if (!this._url?.includes("/graphql/")) return;

      try {
        const json = JSON.parse(this.responseText);
        const pairs = extractTweetMediaPairs(json);

        if (pairs.length) {
          window.postMessage(
            {
              source: PREFIX,
              type: "GRAPHQL_RESPONSE",
              payload: { pairs },
            },
            "*",
          );
        }
      } catch (e) {}
    });

    return originalXHRSend.apply(this, args);
  };
})();

const mediaCache = new Map();

chrome.webRequest.onCompleted.addListener(
  (details) => {
    const url = details.url;

    if (!url.includes("video.twimg.com")) {
      return;
    }

    const match = url.match(/ext_tw_video\/(\d+)/);

    if (!match) {
      return;
    }

    const mediaId = match[1];

    if (!mediaCache.has(mediaId)) {
      mediaCache.set(mediaId, new Set());
    }

    mediaCache.get(mediaId).add(url);
  },
  {
    urls: ["*://video.twimg.com/*"],
  },
);

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "DOWNLOAD_VIDEOS") {
    request.urls.forEach((url, index) => {
      chrome.downloads.download({
        url,
        filename:
          request.urls.length === 1
            ? `${request.filename}.mp4`
            : `${request.filename}_${index + 1}.mp4`,
      });
    });

    sendResponse({
      success: true,
    });

    return true;
  }
});

const PREFIX = "x-twitter-video-downloader";

const processedTweets = new WeakSet();

/**
 * tweetId -> [videoUrl]
 */
const tweetMediaMap = new Map();

/**
 * --------------------------------------------------------
 * Inject page hook
 * --------------------------------------------------------
 */

function injectPageHook() {
  const script = document.createElement("script");
  script.src = chrome.runtime.getURL("page-hook.js");
  console.log("[CONTENT] script.src =", script.src);

  script.onload = () => {
    console.log("[CONTENT] page-hook loaded");
  };

  script.onerror = (e) => {
    console.error("[CONTENT] page-hook failed", e, script.src);
  };

  document.documentElement.appendChild(script);
}

/**
 * --------------------------------------------------------
 * Receive GraphQL data from page
 * --------------------------------------------------------
 */
window.addEventListener("message", (event) => {
  if (event.source !== window) return;
  if (event.data?.source !== PREFIX) return;
  if (event.data?.type !== "GRAPHQL_RESPONSE") return;

  const { pairs } = event.data.payload;

  pairs.forEach(({ tweetId, urls }) => {
    tweetMediaMap.set(tweetId, urls);
  });
});

/**
 * --------------------------------------------------------
 * Utilities
 * --------------------------------------------------------
 */
function getTweetId(article) {
  const link = article.querySelector('a[href*="/status/"]');

  if (!link) {
    return null;
  }

  return link.href.match(/status\/(\d+)/)?.[1] ?? null;
}

function sanitizeFilename(name) {
  return name
    .replace(/[<>:"/\\|?*]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function getTweetTitle(article) {
  const text = article.querySelector('[data-testid="tweetText"]')?.innerText;

  if (text) {
    return sanitizeFilename(text);
  }

  const user = article.querySelector('[data-testid="User-Name"]')?.innerText;

  return sanitizeFilename(user || "twitter-video");
}

/**
 * --------------------------------------------------------
 * Download
 * --------------------------------------------------------
 */
async function handleDownload(article) {
  const tweetId = getTweetId(article);

  if (!tweetId) {
    alert("Unable to determine tweet id");
    return;
  }

  const urls = tweetMediaMap.get(tweetId);

  if (!urls?.length) {
    alert("Video metadata not loaded yet.\nTry scrolling a bit and try again.");
    return;
  }

  const filename = getTweetTitle(article);

  const _urls = urls?.reduce((group, url) => {
    const match = url.match(/ext_tw_video\/(\d+)/);

    if (!match) {
      return group;
    }

    const mediaId = match[1];
    if (mediaId in group) {
      group[mediaId].push(url);
    } else {
      group[mediaId] = [url];
    }
    return group;
  }, {});

  const distinctUrls = Object.values(_urls).map((items) => items[0]);

  chrome.runtime.sendMessage({
    action: "DOWNLOAD_VIDEOS",
    tweetId,
    urls: distinctUrls,
    filename,
  });
}

/**
 * --------------------------------------------------------
 * Button injection
 * --------------------------------------------------------
 */
function injectButton(article) {
  if (processedTweets.has(article)) {
    return;
  }

  const hasVideo = article.querySelector('[data-testid="videoComponent"]');

  if (!hasVideo) {
    return;
  }

  const actionGroup = article.querySelector('[role="group"]');

  if (!actionGroup) {
    return;
  }

  if (actionGroup.querySelector(`.${PREFIX}-btn`)) {
    return;
  }

  const button = document.createElement("button");

  button.className = `${PREFIX}-btn`;

  button.innerText = "💾";

  button.style.marginLeft = "8px";

  button.style.cursor = "pointer";

  button.style.background = "transparent";

  button.style.border = "none";

  button.style.fontSize = "18px";

  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();

    handleDownload(article);
  });

  actionGroup.appendChild(button);

  processedTweets.add(article);
}

/**
 * --------------------------------------------------------
 * Scan tweets
 * --------------------------------------------------------
 */
function scanTweets() {
  document
    .querySelectorAll('article[data-testid="tweet"]')
    .forEach((article) => {
      injectButton(article);
    });
}

/**
 * --------------------------------------------------------
 * Observer
 * --------------------------------------------------------
 */
function initObserver() {
  scanTweets();

  const observer = new MutationObserver(() => {
    scanTweets();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });
}

/**
 * --------------------------------------------------------
 * Start
 * --------------------------------------------------------
 */
injectPageHook();
initObserver();

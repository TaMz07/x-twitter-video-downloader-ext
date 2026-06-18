function App({ article }) {
  const [videoUrl, setVideoUrl] = React.useState(null);

  React.useEffect(() => {
    const video = article.querySelector("video");

    if (video) {
      setVideoUrl(video.src);
    }
  }, [article]);

  const download = () => {
    chrome.runtime.sendMessage({
      action: "DOWNLOAD_VIDEO",
      url: videoUrl,
    });
  };

  if (!videoUrl) return null;

  return <button onClick={download}>💾</button>;
}

export default App;

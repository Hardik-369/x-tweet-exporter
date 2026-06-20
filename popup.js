const exportBtn = document.getElementById("exportBtn");
const tweetCount = document.getElementById("tweetCount");
const formatSelect = document.getElementById("format");
const statusDiv = document.getElementById("status");

function setStatus(msg, type) {
  statusDiv.textContent = msg;
  statusDiv.className = type || "";
}

exportBtn.addEventListener("click", async () => {
  const count = parseInt(tweetCount.value, 10);
  if (!count || count < 1) {
    setStatus("Enter a valid number", "error");
    return;
  }
  if (count > 500) {
    setStatus("Max 500 tweets", "error");
    return;
  }

  exportBtn.disabled = true;
  setStatus("Starting...", "");

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.url || !tab.url.includes("x.com")) {
      setStatus("Navigate to a profile on x.com", "error");
      exportBtn.disabled = false;
      return;
    }

    chrome.runtime.onMessage.addListener(function listener(msg) {
      if (msg.action === "progress") {
        setStatus(`Collecting... ${msg.current}/${msg.total}`, "");
      } else if (msg.action === "complete") {
        setStatus(`Done! ${msg.count} tweets exported.`, "success");
        exportBtn.disabled = false;
        chrome.runtime.onMessage.removeListener(listener);
      }
    });

    await chrome.tabs.sendMessage(tab.id, {
      action: "startExport",
      maxTweets: count,
      format: formatSelect.value
    });
  } catch (err) {
    setStatus("Error: refresh the page and try again", "error");
    exportBtn.disabled = false;
    console.error(err);
  }
});

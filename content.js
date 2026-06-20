(function () {
  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function extractTweets(tweets, maxTweets) {
    const tweetElements = document.querySelectorAll('[data-testid="tweet"]');

    tweetElements.forEach((tweet) => {
      try {
        const textEl = tweet.querySelector('[data-testid="tweetText"]');
        if (!textEl) return;

        const text = textEl.innerText?.trim();
        if (!text) return;

        const timeElement = tweet.querySelector("time");
        const timestamp = timeElement ? timeElement.getAttribute("datetime") : "";
        const tweetLink = timeElement ? timeElement.closest("a")?.href || "" : "";
        const key = tweetLink || text;

        if (!tweets.has(key)) {
          tweets.set(key, {
            text: text.replace(/\n/g, " "),
            timestamp,
            url: tweetLink
          });
        }
      } catch (error) {
        console.error("Tweet parse error:", error);
      }
    });
  }

  function generateCSV(tweets, maxTweets) {
    const data = Array.from(tweets.values()).slice(0, maxTweets);
    const headers = ["text", "timestamp", "url"];
    const csvRows = [
      headers.join(","),
      ...data.map(row =>
        headers
          .map(field => `"${String(row[field] || "").replace(/"/g, '""')}"`)
          .join(",")
      )
    ];
    return csvRows.join("\n");
  }

  function generateTXT(tweets, maxTweets) {
    const data = Array.from(tweets.values()).slice(0, maxTweets);
    return data
      .map((t, i) => {
        const lines = [`Tweet ${i + 1}`];
        lines.push(`Text: ${t.text}`);
        if (t.timestamp) lines.push(`Time: ${t.timestamp}`);
        if (t.url) lines.push(`URL: ${t.url}`);
        return lines.join("\n");
      })
      .join("\n\n---\n\n");
  }

  function download(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "startExport") {
      const maxTweets = request.maxTweets || 100;
      const format = request.format || "csv";
      const scrollDelay = 1500;

      (async () => {
        const tweets = new Map();
        let previousCount = 0;
        let stagnantRounds = 0;

        while (tweets.size < maxTweets) {
          extractTweets(tweets, maxTweets);

          chrome.runtime.sendMessage({
            action: "progress",
            current: tweets.size,
            total: maxTweets
          });

          if (tweets.size === previousCount) {
            stagnantRounds++;
          } else {
            stagnantRounds = 0;
          }

          if (stagnantRounds >= 5) {
            break;
          }

          previousCount = tweets.size;
          window.scrollTo(0, document.body.scrollHeight);
          await sleep(scrollDelay);
        }

        let content, filename, mimeType;

        if (format === "csv") {
          content = generateCSV(tweets, maxTweets);
          filename = `tweets_export_${Date.now()}.csv`;
          mimeType = "text/csv;charset=utf-8;";
        } else {
          content = generateTXT(tweets, maxTweets);
          filename = `tweets_export_${Date.now()}.txt`;
          mimeType = "text/plain;charset=utf-8;";
        }

        download(content, filename, mimeType);

        chrome.runtime.sendMessage({
          action: "complete",
          count: Math.min(tweets.size, maxTweets)
        });
      })();

      sendResponse({ status: "started" });
      return true;
    }
  });
})();

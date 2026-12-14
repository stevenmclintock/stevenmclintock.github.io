"use strict";

// Classic deferred scripts keep the game playable directly from index.html.

showWorldChest();

const welcome = document.querySelector("#welcome");

welcome.addEventListener("cancel", event => event.preventDefault());
document.querySelector("#start").onclick = () => {
  startGameAudio();
  welcome.close();
  startAssistance();
};
welcome.showModal();

drawBoard();
if (location.protocol !== "file:" && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.warn);

"use strict";

// Classic deferred scripts keep the game playable directly from index.html.

showTrayPart(trayKinds[0]);

const welcome = document.querySelector("#welcome");

welcome.addEventListener("cancel", event => event.preventDefault());
document.querySelector("#start").onclick = () => {
  startMusic();
  prepareAudio();
  welcome.close();
  showTutorial();
};
welcome.showModal();

drawBoard();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.warn);

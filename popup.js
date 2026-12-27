const status = document.querySelector("#status");
const toggle = document.querySelector("#toggle");
let enabled = true;

function render() {
  status.textContent = enabled ? "Quiet mode is on." : "Quiet mode is off.";
  toggle.textContent = enabled ? "Turn off" : "Turn on";
  toggle.disabled = false;
}

chrome.storage.local.get({ enabled: true }, (settings) => {
  enabled = settings.enabled !== false;
  render();
});

toggle.addEventListener("click", () => {
  toggle.disabled = true;
  chrome.storage.local.set({ enabled: !enabled }, () => {
    if (chrome.runtime.lastError) {
      status.textContent = `Could not change setting: ${chrome.runtime.lastError.message}`;
      toggle.disabled = false;
      return;
    }
    enabled = !enabled;
    render();
  });
});

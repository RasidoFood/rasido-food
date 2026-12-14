/* Shared auto-scale for iPhone 13 frame on laptop/desktop screens */
function updatePhoneFrameScale() {
  if (window.innerWidth < 500) {
    document.documentElement.style.setProperty('--frame-scale', '1');
    return;
  }
  const frameTotalHeight = 872; // 844px screen + 28px bezel
  const available = window.innerHeight - 28;
  const scale = Math.min(1, Math.max(0.55, available / frameTotalHeight));
  document.documentElement.style.setProperty('--frame-scale', scale.toFixed(4));
}

window.addEventListener('resize', updatePhoneFrameScale);
document.addEventListener('DOMContentLoaded', updatePhoneFrameScale);
updatePhoneFrameScale();

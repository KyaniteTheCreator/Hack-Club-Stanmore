const updateEventName = "hack-club-home-content-updated";
const channelName = "hack-club-home-content";

export function announceHomeContentUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(updateEventName));
  if (typeof BroadcastChannel === "undefined") return;
  const channel = new BroadcastChannel(channelName);
  channel.postMessage("published");
  channel.close();
}

export function subscribeToHomeContentUpdates(onUpdate: () => void) {
  window.addEventListener(updateEventName, onUpdate);
  if (typeof BroadcastChannel === "undefined") {
    return () => window.removeEventListener(updateEventName, onUpdate);
  }

  const channel = new BroadcastChannel(channelName);
  channel.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (event.data === "published") onUpdate();
  });
  return () => {
    window.removeEventListener(updateEventName, onUpdate);
    channel.close();
  };
}

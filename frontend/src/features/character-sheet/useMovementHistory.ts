import { onMounted, onUnmounted, ref, watch } from "vue";

interface Entry {
  detail?: string;
  top: number;
}

// The browser stores only an opaque position. Personal destinations live
// exactly as long as this authorised sheet, including a temporary cover.
export function useMovementHistory(
  initial: string | undefined,
  show: (detail?: string, returningFrom?: string) => void,
  onTraversal: (event: PopStateEvent) => void,
) {
  const scope = crypto.randomUUID();
  const entries: Entry[] = [{ top: 0 }];
  const detail = ref<string>();
  let index = 0;
  let fromControl = false;
  function back() {
    // Clicks on sheet controls already count as deliberate session activity.
    fromControl = true;
    history.back();
  }
  const restoration = history.scrollRestoration;
  function open(destination: string, event?: MouseEvent) {
    if (event) {
      if (
        event.ctrlKey ||
        event.shiftKey ||
        event.metaKey ||
        event.altKey ||
        event.button
      )
        return;
      event.preventDefault();
    }
    if (destination === detail.value) return;
    if (index && entries[index - 1]?.detail === destination) {
      back();
      return;
    }
    if (index === 0) {
      history.scrollRestoration = "manual";
      history.replaceState({ scope, index }, "");
    }
    entries[index] = { detail: detail.value, top: scrollY };
    entries.splice(++index, Infinity, { detail: destination, top: 0 });
    history.pushState({ scope, index }, "");
    detail.value = destination;
  }
  function restore(event: PopStateEvent) {
    const state = event.state;
    if (state?.scope !== scope) return;
    const entry = entries[state.index];
    if (!entry) return;
    index = state.index;
    detail.value = entry.detail;
    if (!fromControl) onTraversal(event);
    fromControl = false;
  }
  watch(
    detail,
    (current, previous) => {
      show(current, previous);
      const top = entries[index]?.top ?? 0;
      if (scrollY !== top) scrollTo(0, top);
      // A fresh link has no original trigger position. A resize may also
      // have moved the focused link out of the restored viewport.
      const focused = document.activeElement;
      if (focused instanceof HTMLAnchorElement) {
        const bounds = focused.getBoundingClientRect();
        if (bounds.top < 0 || bounds.bottom > innerHeight)
          focused.scrollIntoView({ block: "nearest" });
      }
    },
    { flush: "post" },
  );
  onMounted(() => {
    addEventListener("popstate", restore);
    if (initial) open(initial);
  });
  onUnmounted(() => {
    removeEventListener("popstate", restore);
    history.scrollRestoration = restoration;
  });
  return { detail, open, back };
}

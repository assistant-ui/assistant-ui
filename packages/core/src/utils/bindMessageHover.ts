export const bindMessageHover = (
  element: HTMLElement,
  setIsHovering: (hovering: boolean) => void,
) => {
  let active = true;
  const enter = () => setIsHovering(true);
  const leave = () => setIsHovering(false);
  element.addEventListener("mouseenter", enter);
  element.addEventListener("mouseleave", leave);

  if (element.matches(":hover")) {
    queueMicrotask(() => {
      if (active) enter();
    });
  }

  return () => {
    active = false;
    element.removeEventListener("mouseenter", enter);
    element.removeEventListener("mouseleave", leave);
    leave();
  };
};

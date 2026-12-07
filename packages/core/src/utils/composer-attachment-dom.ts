type AddAttachment = (file: File) => Promise<void>;

const addFiles = async (files: FileList, addAttachment: AddAttachment) => {
  await Promise.allSettled(
    Array.from(files, async (file) => addAttachment(file)),
  );
};

export const openComposerFilePicker = ({
  accept,
  multiple,
  getScopeGeneration,
  addAttachment,
}: {
  accept: string;
  multiple: boolean;
  getScopeGeneration: () => number;
  addAttachment: AddAttachment;
}) => {
  const generation = getScopeGeneration();
  const input = document.createElement("input");
  input.type = "file";
  input.multiple = multiple;
  input.hidden = true;
  if (accept !== "*") input.accept = accept;

  input.onchange = () => {
    const files = input.files;
    input.remove();
    if (!files) return;
    return addFiles(files, async (file) => {
      if (generation === getScopeGeneration()) await addAttachment(file);
    });
  };
  input.oncancel = () => input.remove();
  document.body.appendChild(input);
  input.click();
};

type FileDragEvent = Pick<
  DragEvent,
  "dataTransfer" | "preventDefault" | "relatedTarget" | "currentTarget"
>;

const fileTransfer = (event: FileDragEvent) => {
  const transfer = event.dataTransfer;
  return transfer?.types.includes("Files") ? transfer : null;
};

export const createComposerFileDragSession = ({
  canAttach,
  setDragging,
  addAttachment,
  endOnNonFileDrag = false,
}: {
  canAttach: () => boolean;
  setDragging: (dragging: boolean) => void;
  addAttachment: AddAttachment;
  endOnNonFileDrag?: boolean;
}) => ({
  over(event: FileDragEvent) {
    const transfer = fileTransfer(event);
    if (!transfer) return;
    event.preventDefault();
    if (canAttach()) setDragging(true);
    else transfer.dropEffect = "none";
  },
  leave(event: FileDragEvent) {
    if (!endOnNonFileDrag && !fileTransfer(event)) return;
    const related = event.relatedTarget as Node | null;
    if (related && (event.currentTarget as Node).contains(related)) return;
    setDragging(false);
  },
  drop(event: FileDragEvent) {
    const transfer = fileTransfer(event);
    if (transfer || endOnNonFileDrag) setDragging(false);
    if (!transfer) return;
    event.preventDefault();
    if (!canAttach()) return;
    return addFiles(transfer.files, addAttachment);
  },
});
